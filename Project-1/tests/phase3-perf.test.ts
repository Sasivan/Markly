import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { NextResponse } from "next/server";
import { sqlite } from "../server/db/client";
import { sqliteRepository } from "../server/db/sqlite-repository";
import {
  encodeBookmarkCursor,
  decodeBookmarkCursor,
} from "../server/db/analytics-helpers";
import {
  jsonPrivateWithETag,
  withServerTiming,
} from "../server/timing";
import { apiRequest, ApiError } from "../lib/api/client";
import { bookmarksPageResponseSchema } from "../lib/api/schemas";
import { queryKeys } from "../lib/queries/keys";
import { generateShareToken, hashSharePassword } from "../server/auth/share-password";

let mockUser: { id: string; email?: string } | null = null;

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: vi.fn(async () => {
        if (!mockUser) {
          return { data: { user: null }, error: new Error("No session") };
        }
        return { data: { user: mockUser }, error: null };
      }),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    })),
  })),
}));

import { GET as getBookmarksRoute } from "../app/api/bookmarks/route";
import { GET as getStatsRoute } from "../app/api/stats/route";
import { GET as getDomainRoute } from "../app/api/domain/[domain]/route";
import { GET as getBootstrapRoute } from "../app/api/workspace/bootstrap/route";
import { GET as getShareRoute } from "../app/api/shares/[token]/route";

describe("Phase 3 — API Performance, Pagination, Aggregates & Query Client", () => {
  const testUserId = `u_phase3_${Date.now()}`;
  const createdBookmarkIds: string[] = [];
  const createdFolderIds: string[] = [];
  const createdShareFolderIds: string[] = [];

  beforeEach(() => {
    mockUser = { id: testUserId, email: `${testUserId}@example.com` };
  });

  afterAll(async () => {
    try {
      for (const fid of createdShareFolderIds) {
        await sqliteRepository.revokeShare(fid, testUserId);
      }
      for (const id of createdBookmarkIds) {
        sqlite.prepare("DELETE FROM bookmark_tags WHERE bookmark_id = ?").run(id);
        sqlite.prepare("DELETE FROM bookmarks WHERE id = ?").run(id);
      }
      for (const id of createdFolderIds) {
        sqlite.prepare("DELETE FROM folders WHERE id = ?").run(id);
      }
      sqlite.prepare("DELETE FROM tags WHERE user_id = ?").run(testUserId);
      sqlite.prepare("DELETE FROM users WHERE id = ?").run(testUserId);
    } catch {
      // Ignore cleanup errors
    }
  });

  it("cursor encoding/decoding round-trips and handles invalid values safely", () => {
    const encoded = encodeBookmarkCursor(1700000000000, "bm_tie_01");
    expect(decodeBookmarkCursor(encoded)).toEqual({
      c: 1700000000000,
      id: "bm_tie_01",
    });
    expect(decodeBookmarkCursor(null)).toBeNull();
    expect(decodeBookmarkCursor("not-valid-base64!!!")).toBeNull();
    expect(decodeBookmarkCursor(Buffer.from("{}").toString("base64url"))).toBeNull();
  });

  it("cursor pagination walks deterministic keyset pages across tied timestamps without duplicates or gaps", async () => {
    await sqliteRepository.ensureUser(testUserId, `${testUserId}@example.com`);
    const folder = await sqliteRepository.createFolder({
      name: "Phase 3 Paged",
      userId: testUserId,
    });
    createdFolderIds.push(folder.id);

    const tiedTs = 1750000000000;
    const totalToCreate = 65;
    for (let i = 0; i < totalToCreate; i++) {
      const bm = await sqliteRepository.createBookmark({
        url: `https://example.org/p3-item-${String(i).padStart(3, "0")}`,
        title: `Paged Item ${i}`,
        domain: "example.org",
        folderId: folder.id,
        userId: testUserId,
      });
      createdBookmarkIds.push(bm.id);
      // Force shared timestamps for batches of 15 to exercise `(createdAt, id)` keyset tiebreaker
      const groupTs = tiedTs + Math.floor(i / 15) * 1000;
      sqlite.prepare("UPDATE bookmarks SET created_at = ? WHERE id = ?").run(groupTs, bm.id);
    }

    const seenIds = new Set<string>();
    let cursor: string | null = null;
    let pages = 0;

    do {
      const page = await sqliteRepository.getBookmarksPaginated({
        userId: testUserId,
        folderId: folder.id,
        limit: 20,
        cursor,
      });
      expect(page.totalCount).toBe(totalToCreate);
      for (const b of page.bookmarks) {
        expect(seenIds.has(b.id)).toBe(false);
        seenIds.add(b.id);
      }
      cursor = page.nextCursor;
      pages++;
      if (!page.hasMore) break;
    } while (cursor && pages < 10);

    expect(pages).toBe(4);
    expect(seenIds.size).toBe(totalToCreate);
    expect(cursor).toBeNull();
  });

  it("computes domain stats via SQL aggregates and caps sample rows at 100", async () => {
    await sqliteRepository.ensureUser(testUserId, `${testUserId}@example.com`);
    const folderA = await sqliteRepository.createFolder({
      name: "Domain Folder A",
      userId: testUserId,
    });
    createdFolderIds.push(folderA.id);

    const targetDomain = `agg-${Date.now()}.test`;
    const sampleCount = 105;
    for (let i = 0; i < sampleCount; i++) {
      const bm = await sqliteRepository.createBookmark({
        url: `https://${targetDomain}/doc-${i}`,
        title: `Doc ${i}`,
        domain: targetDomain,
        folderId: i % 2 === 0 ? folderA.id : null,
        tagNames: i < 10 ? ["perf", "sql"] : [],
        userId: testUserId,
      });
      createdBookmarkIds.push(bm.id);
      sqlite
        .prepare("UPDATE bookmarks SET visit_count = ?, status = ? WHERE id = ?")
        .run(i < 5 ? 3 : 1, i % 10 === 0 ? "dead" : "alive", bm.id);
    }

    const stats = await sqliteRepository.getDomainStats(targetDomain, testUserId);
    expect(stats.totalBookmarks).toBe(sampleCount);
    expect(stats.totalVisits).toBe(5 * 3 + 100 * 1);
    expect(stats.bookmarks.length).toBeLessThanOrEqual(100);
    expect(stats.healthCounts.dead).toBe(11);
    expect(stats.healthCounts.alive).toBe(sampleCount - 11);
    expect(stats.tagDistribution.find((t) => t.name === "perf")?.count).toBe(10);
    expect(stats.folderDistribution.length).toBe(2);
  });

  it("GET /api/bookmarks enforces pagination, max limit 200, Server-Timing, ETag 304 and private Cache-Control", async () => {
    // Unauthenticated check
    mockUser = null;
    const unauthRes = await getBookmarksRoute(
      new Request("http://localhost:3000/api/bookmarks")
    );
    expect(unauthRes.status).toBe(401);

    // Authenticated paginated check
    mockUser = { id: testUserId, email: `${testUserId}@example.com` };
    const res1 = await getBookmarksRoute(
      new Request("http://localhost:3000/api/bookmarks?limit=15")
    );
    expect(res1.status).toBe(200);
    expect(res1.headers.get("Cache-Control")).toBe(
      "private, no-store, max-age=0, must-revalidate"
    );
    expect(res1.headers.get("Server-Timing")).toMatch(/^app;dur=\d+(\.\d+)?$/);
    const etag = res1.headers.get("ETag");
    expect(etag).toBeTruthy();

    const body1 = await res1.json();
    expect(body1.success).toBe(true);
    expect(body1.count).toBe(15);
    expect(body1.hasMore).toBe(true);
    expect(typeof body1.nextCursor).toBe("string");
    expect(body1.totalCount).toBeGreaterThanOrEqual(15);

    // ETag conditional request returns 304 Not Modified
    const res304 = await getBookmarksRoute(
      new Request("http://localhost:3000/api/bookmarks?limit=15", {
        headers: { "if-none-match": etag! },
      })
    );
    expect(res304.status).toBe(304);
    expect(res304.headers.get("Cache-Control")).toBe(
      "private, no-store, max-age=0, must-revalidate"
    );

    // Opt-in all=true returns all bookmarks
    const resAll = await getBookmarksRoute(
      new Request("http://localhost:3000/api/bookmarks?all=true")
    );
    const bodyAll = await resAll.json();
    expect(bodyAll.hasMore).toBe(false);
    expect(bodyAll.bookmarks.length).toBe(bodyAll.totalCount);
  });

  it("private analytics routes set Server-Timing and private no-store headers; only non-password public share uses s-maxage=30", async () => {
    mockUser = { id: testUserId, email: `${testUserId}@example.com` };

    const [statsRes, domainRes, bootstrapRes] = await Promise.all([
      getStatsRoute(new Request("http://localhost:3000/api/stats")),
      getDomainRoute(new Request("http://localhost:3000/api/domain/example.org"), {
        params: Promise.resolve({ domain: "example.org" }),
      }),
      getBootstrapRoute(new Request("http://localhost:3000/api/workspace/bootstrap")),
    ]);

    for (const r of [statsRes, domainRes, bootstrapRes]) {
      expect(r.status).toBe(200);
      expect(r.headers.get("Cache-Control")).toBe(
        "private, no-store, max-age=0, must-revalidate"
      );
      expect(r.headers.get("Server-Timing")).toMatch(/^app;dur=/);
    }

    // Create public (unprotected) and password-protected shares
    const pubFolder = await sqliteRepository.createFolder({
      name: "Cache Public Share",
      userId: testUserId,
    });
    const pwdFolder = await sqliteRepository.createFolder({
      name: "Cache Protected Share",
      userId: testUserId,
    });
    createdFolderIds.push(pubFolder.id, pwdFolder.id);
    createdShareFolderIds.push(pubFolder.id, pwdFolder.id);

    const pubShare = await sqliteRepository.createOrUpdateShare(testUserId, pubFolder.id, {
      passwordHash: null,
      expiresAt: null,
    });
    const pwdShare = await sqliteRepository.createOrUpdateShare(testUserId, pwdFolder.id, {
      passwordHash: hashSharePassword("secret123"),
      expiresAt: null,
    });

    const pubRes = await getShareRoute(
      new Request(`http://localhost:3000/api/shares/${pubShare.shareToken}`),
      { params: Promise.resolve({ token: pubShare.shareToken }) }
    );
    expect(pubRes.status).toBe(200);
    expect(pubRes.headers.get("Cache-Control")).toBe(
      "public, s-maxage=30, stale-while-revalidate=60"
    );

    const pwdRes = await getShareRoute(
      new Request(`http://localhost:3000/api/shares/${pwdShare.shareToken}`),
      { params: Promise.resolve({ token: pwdShare.shareToken }) }
    );
    expect(pwdRes.status).toBe(200);
    expect(pwdRes.headers.get("Cache-Control")).toBe(
      "private, no-store, max-age=0, must-revalidate"
    );
  });

  it("timing helpers handle ETag mismatch/match and preserve handler headers", async () => {
    const req = new Request("http://localhost:3000/api/test");
    const timed = await withServerTiming("/api/test", req, async () =>
      jsonPrivateWithETag(req, { ok: true, items: [1, 2, 3] })
    );
    expect(timed.status).toBe(200);
    expect(timed.headers.get("Server-Timing")).toContain("app;dur=");
    expect(timed.headers.get("ETag")).toBeTruthy();

    const matchedReq = new Request("http://localhost:3000/api/test", {
      headers: { "if-none-match": timed.headers.get("ETag")! },
    });
    const matchedRes = await withServerTiming("/api/test", matchedReq, async () =>
      NextResponse.json({ ok: true })
    );
    expect(matchedRes.headers.get("Server-Timing")).toContain("app;dur=");
  });

  it("typed apiRequest parses Zod payloads, forwards AbortSignal, and throws ApiError on HTTP failures", async () => {
    const origFetch = globalThis.fetch;
    try {
      let receivedSignal: AbortSignal | undefined;
      globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        receivedSignal = init?.signal ?? undefined;
        return new Response(
          JSON.stringify({
            success: true,
            count: 1,
            totalCount: 1,
            nextCursor: null,
            hasMore: false,
            bookmarks: [{ id: "bm_1" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as typeof fetch;

      const ac = new AbortController();
      const parsed = await apiRequest("/api/bookmarks?limit=1", {
        signal: ac.signal,
        schema: bookmarksPageResponseSchema,
      });
      expect(receivedSignal).toBe(ac.signal);
      expect(parsed.bookmarks).toHaveLength(1);

      // Invalid HTTP response raises typed ApiError
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ error: "Rate limited" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        })
      ) as typeof fetch;

      await expect(apiRequest("/api/bookmarks")).rejects.toBeInstanceOf(ApiError);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("React Query cache supports centralized keys and optimistic rollback on failure", () => {
    const qc = new QueryClient();
    const listKey = queryKeys.bookmarks({ folderId: "fld_1", limit: 50 });
    const snapshot = {
      success: true,
      count: 2,
      totalCount: 2,
      nextCursor: null,
      hasMore: false,
      bookmarks: [
        { id: "b1", title: "Alpha", isFavorite: false },
        { id: "b2", title: "Beta", isFavorite: false },
      ],
    };
    qc.setQueryData(listKey, snapshot);

    // Apply optimistic update
    const prev = qc.getQueryData<typeof snapshot>(listKey);
    qc.setQueryData(listKey, {
      ...snapshot,
      bookmarks: snapshot.bookmarks.map((b) =>
        b.id === "b1" ? { ...b, isFavorite: true } : b
      ),
    });
    expect(qc.getQueryData<typeof snapshot>(listKey)?.bookmarks[0].isFavorite).toBe(true);

    // Roll back on simulated error
    if (prev) qc.setQueryData(listKey, prev);
    expect(qc.getQueryData<typeof snapshot>(listKey)?.bookmarks[0].isFavorite).toBe(false);
    qc.clear();
  });

  it("preserves cross-page bookmark row selection by stable ID across cursor page loads", async () => {
    await sqliteRepository.ensureUser(testUserId, `${testUserId}@example.com`);
    const p1 = await sqliteRepository.getBookmarksPaginated({ userId: testUserId, limit: 15 });
    const p2 = await sqliteRepository.getBookmarksPaginated({
      userId: testUserId,
      limit: 15,
      cursor: p1.nextCursor,
    });
    expect(p1.bookmarks.length).toBe(15);
    expect(p2.bookmarks.length).toBe(15);

    const rowSelection: Record<string, boolean> = {
      [p1.bookmarks[0].id]: true,
      [p1.bookmarks[14].id]: true,
    };
    const combinedLoaded = [...p1.bookmarks, ...p2.bookmarks];
    rowSelection[p2.bookmarks[3].id] = true;

    const selectedIds = Object.keys(rowSelection).filter((id) => Boolean(rowSelection[id]));
    expect(selectedIds).toHaveLength(3);
    expect(combinedLoaded.some((b) => b.id === p1.bookmarks[0].id)).toBe(true);
    expect(combinedLoaded.some((b) => b.id === p2.bookmarks[3].id)).toBe(true);
  });
});
