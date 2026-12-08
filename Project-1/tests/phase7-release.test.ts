import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { validateServerEnv, getEnvDiagnostics } from "../server/env";
import { validateCsrfOrigin } from "../server/auth/csrf";
import { BookmarkRepository } from "../server/db/repository";
import { downloadAndConvertIcon } from "../server/scraper/icons";
import { safeFetchHtml } from "../server/scraper/fetcher";
import { hashSharePassword } from "../server/auth/share-password";
import { sqlite } from "../server/db/client";

let mockUser: {
  id: string;
  email?: string;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
} | null = null;

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: vi.fn(async () => {
        if (!mockUser) {
          return { data: { user: null }, error: new Error("No session") };
        }
        return { data: { user: mockUser }, error: null };
      }),
      signOut: vi.fn(async () => ({ error: null })),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      upsert: vi.fn(async () => ({ data: null, error: null })),
    })),
  })),
}));

vi.mock("@/server/scraper/ssrf", async () => {
  const actual = await vi.importActual<typeof import("../server/scraper/ssrf")>("../server/scraper/ssrf");
  return {
    ...actual,
    validateHostForSSRF: vi.fn(async (hostname: string) => {
      if (hostname === "public-example.test") return ["93.184.216.34"];
      return actual.validateHostForSSRF(hostname);
    }),
  };
});

describe("Phase 7 Release Readiness Verification Suite", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockUser = null;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  describe("1. Environment Validation (server/env.ts)", () => {
    it("accepts valid development/test environment without secrets", () => {
      const env = validateServerEnv(true);
      expect(env.NODE_ENV).toBeDefined();
      const diag = getEnvDiagnostics();
      expect(diag.valid).toBe(true);
    });

    it("rejects malformed URLs, PG_POOL_MAX, or ADMIN_EMAIL cleanly", () => {
      (process.env as Record<string, string | undefined>).PG_POOL_MAX = "not-a-number";
      expect(() => validateServerEnv(true)).toThrow(/PG_POOL_MAX/);

      (process.env as Record<string, string | undefined>).PG_POOL_MAX = "10";
      (process.env as Record<string, string | undefined>).ADMIN_EMAIL = "not-an-email";
      expect(() => validateServerEnv(true)).toThrow(/ADMIN_EMAIL/);

      (process.env as Record<string, string | undefined>).ADMIN_EMAIL = "admin@example.com";
      (process.env as Record<string, string | undefined>).DATABASE_URL = "mysql://invalid:3306/db";
      expect(() => validateServerEnv(true)).toThrow(/postgres:\/\//);
    });

    it("requires DATABASE_URL and Supabase config in production runtime unless explicit SQLite override", () => {
      const envMap = process.env as Record<string, string | undefined>;
      envMap.NODE_ENV = "production";
      envMap.NEXT_PHASE = "";
      envMap.MARKLY_ALLOW_SQLITE_IN_PROD = "0";
      delete envMap.DATABASE_URL;

      expect(() => validateServerEnv(true)).toThrow(/DATABASE_URL/);
    });
  });

  describe("2. Health Endpoint & Observability (/api/health)", () => {
    it("returns 200 ok, no-store cache, request ID header, and zero secrets", async () => {
      const { GET } = await import("../app/api/health/route");
      const req = new Request("http://localhost:3000/api/health", {
        headers: { "x-request-id": "req-phase7-trace-001" },
      });
      const res = await GET(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-request-id")).toBe("req-phase7-trace-001");

      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.status).toBe("ok");
      expect(body.database).toBe("ok");
      expect(body.requestId).toBe("req-phase7-trace-001");
      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain("postgresql://");
      expect(serialized).not.toContain("SERVICE_ROLE");
    });
  });

  describe("3. Backup Restore Drill (Export -> Import) & Account Lifecycle", () => {
    it("exports JSON backup and restores folders, bookmarks, tags, and favorites via POST /api/import", async () => {
      const ts = Date.now();
      const userA = `usr_p7_export_${ts}`;
      const userB = `usr_p7_restore_${ts}`;
      BookmarkRepository.ensureUser(userA, `${userA}@example.com`);
      BookmarkRepository.ensureUser(userB, `${userB}@example.com`);

      const folder = BookmarkRepository.createFolder({
        name: "Backup Drill Folder",
        userId: userA,
      });
      BookmarkRepository.createBookmark({
        url: `https://restore-drill-${ts}.example.com/guide`,
        canonicalUrl: `https://restore-drill-${ts}.example.com/guide`,
        title: "Restore Drill Guide",
        description: "Preserved backup description",
        domain: `restore-drill-${ts}.example.com`,
        folderId: folder.id,
        isFavorite: true,
        tagNames: ["backup", "drill"],
        userId: userA,
      });

      const { GET: exportGET } = await import("../app/api/export/route");
      mockUser = { id: userA, email: `${userA}@example.com` };
      const exportRes = await exportGET(new Request("http://localhost:3000/api/export?format=json"));
      expect(exportRes.status).toBe(200);
      const exportText = await exportRes.text();

      const { POST: importPOST } = await import("../app/api/import/route");
      mockUser = { id: userB, email: `${userB}@example.com` };
      const formData = new FormData();
      formData.append(
        "file",
        new File([exportText], "markly-backup.json", { type: "application/json" })
      );
      const importRes = await importPOST(
        new Request("http://localhost:3000/api/import", {
          method: "POST",
          body: formData,
        })
      );
      expect(importRes.status).toBe(200);
      const importJson = await importRes.json();
      expect(importJson.importedCount).toBe(1);
      expect(importJson.createdFoldersCount).toBe(1);

      const restoredFolders = BookmarkRepository.getAllFolders(userB);
      const restoredTargetFolder = restoredFolders.find((f) => f.name === "Backup Drill Folder");
      expect(restoredTargetFolder).toBeDefined();

      const restoredBookmarks = BookmarkRepository.getBookmarks({ userId: userB, view: "all" });
      expect(restoredBookmarks.length).toBe(1);
      expect(restoredBookmarks[0].folderId).toBe(restoredTargetFolder!.id);
      expect(restoredBookmarks[0].isFavorite).toBe(true);
      expect(restoredBookmarks[0].tags.map((t) => t.name).sort()).toEqual(["backup", "drill"]);

      BookmarkRepository.deleteUserAccount(userA);
      BookmarkRepository.deleteUserAccount(userB);
    });

    it("exports account archive without secrets and deletes all user data on DELETE /api/user/profile", async () => {
      const ts = Date.now();
      const targetUser = `usr_p7_lifecycle_${ts}`;
      const bystanderUser = `usr_p7_bystander_${ts}`;
      BookmarkRepository.ensureUser(targetUser, `${targetUser}@example.com`);
      BookmarkRepository.ensureUser(bystanderUser, `${bystanderUser}@example.com`);

      const folder = BookmarkRepository.createFolder({ name: "My Secret Folder", userId: targetUser });
      const bm = BookmarkRepository.createBookmark({
        url: `https://lifecycle-${ts}.example.com`,
        canonicalUrl: `https://lifecycle-${ts}.example.com`,
        title: "Lifecycle Link",
        domain: `lifecycle-${ts}.example.com`,
        folderId: folder.id,
        userId: targetUser,
      });
      const hashed = await hashSharePassword("my-share-secret");
      BookmarkRepository.createOrUpdateShare(targetUser, folder.id, { passwordHash: hashed });
      BookmarkRepository.createSmartCollection(targetUser, {
        name: "Smart Test",
        rulesJson: JSON.stringify([{ field: "domain", operator: "contains", value: "example" }]),
      });
      BookmarkRepository.deleteBookmark(bm.id, targetUser);
      BookmarkRepository.createFeedback({
        userId: targetUser,
        userEmail: `${targetUser}@example.com`,
        title: "Feedback",
        message: "Account lifecycle feedback",
        category: "general",
      });

      const bystanderFolder = BookmarkRepository.createFolder({
        name: "Bystander Folder",
        userId: bystanderUser,
      });

      const { GET: exportGET } = await import("../app/api/export/route");
      mockUser = { id: targetUser, email: `${targetUser}@example.com` };
      const accountRes = await exportGET(new Request("http://localhost:3000/api/export?format=account"));
      expect(accountRes.status).toBe(200);
      const accountPayload = await accountRes.json();
      expect(accountPayload.exportFormat).toBe("markly-account");
      expect(accountPayload.folders.length).toBeGreaterThanOrEqual(1);
      expect(accountPayload.shares.length).toBe(1);
      expect(accountPayload.shares[0].passwordHash).toBeUndefined();
      expect(JSON.stringify(accountPayload)).not.toContain(hashed);

      const { DELETE: deleteProfileDELETE } = await import("../app/api/user/profile/route");
      mockUser = null;
      const unauthRes = await deleteProfileDELETE(
        new Request("http://localhost:3000/api/user/profile", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmDelete: "DELETE" }),
        })
      );
      expect(unauthRes.status).toBe(401);

      mockUser = { id: targetUser, email: `${targetUser}@example.com` };
      const badConfirmRes = await deleteProfileDELETE(
        new Request("http://localhost:3000/api/user/profile", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmDelete: "NOPE" }),
        })
      );
      expect(badConfirmRes.status).toBe(400);

      const delRes = await deleteProfileDELETE(
        new Request("http://localhost:3000/api/user/profile", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmDelete: "DELETE" }),
        })
      );
      expect(delRes.status).toBe(200);

      expect(BookmarkRepository.getUserById(targetUser)).toBeNull();
      expect(BookmarkRepository.getUserShares(targetUser)).toHaveLength(0);
      expect(await BookmarkRepository.getRecycleBinItems(targetUser)).toHaveLength(0);
      expect(BookmarkRepository.getSmartCollections(targetUser)).toHaveLength(0);
      for (const table of ["folders", "bookmarks", "tags", "shares", "smart_collections", "recycle_bin", "feedbacks"]) {
        const row = sqlite
          .prepare(`SELECT COUNT(*) as c FROM ${table} WHERE user_id = ?`)
          .get(targetUser) as { c: number };
        expect(row.c).toBe(0);
      }

      // Bystander data remains intact
      expect(BookmarkRepository.getFolderById(bystanderFolder.id, bystanderUser)).not.toBeNull();
      BookmarkRepository.deleteUserAccount(bystanderUser);
    });
  });

  describe("4. Scraper & Favicon SSRF, Redirect Hop, MIME & Size Guards", () => {
    it("blocks SSRF redirect to 169.254.169.254 during icon download", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "http://169.254.169.254/latest/meta-data" },
        })
      );

      await expect(
        downloadAndConvertIcon("https://public-example.test/favicon.png", "public-example.test")
      ).rejects.toThrow(/SSRF/i);
    });

    it("rejects non-image MIME types and >1MB icon payloads", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("<html>not an image</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        })
      );

      await expect(
        downloadAndConvertIcon("https://public-example.test/fake.png", "public-example.test")
      ).rejects.toThrow(/non-image content-type/i);

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(new Uint8Array(1024 * 1024 + 32), {
          status: 200,
          headers: { "content-type": "image/png" },
        })
      );

      await expect(
        downloadAndConvertIcon("https://public-example.test/huge.png", "public-example.test")
      ).rejects.toThrow(/exceeded 1048576 byte limit/i);
    });

    it("rejects binary non-HTML content-type and internal redirects in safeFetchHtml", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("binary-content", {
          status: 200,
          headers: { "content-type": "application/pdf" },
        })
      );

      await expect(safeFetchHtml("https://public-example.test/doc.pdf")).rejects.toThrow(
        /Unsupported content-type/i
      );

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { location: "http://127.0.0.1:8080/admin" },
        })
      );

      await expect(safeFetchHtml("https://public-example.test/redirect")).rejects.toThrow(
        /SSRF/i
      );
    });
  });

  describe("5. Two-User Resource Isolation & Extension CSRF", () => {
    it("prevents user B from reading or modifying user A's folders, bookmarks, shares, smart collections, or feedback", async () => {
      const ts = Date.now();
      const userA = `usr_p7_iso_a_${ts}`;
      const userB = `usr_p7_iso_b_${ts}`;
      BookmarkRepository.ensureUser(userA, `${userA}@example.com`);
      BookmarkRepository.ensureUser(userB, `${userB}@example.com`);

      const folderA = BookmarkRepository.createFolder({ name: "Private A", userId: userA });
      const bmA = BookmarkRepository.createBookmark({
        url: `https://private-a-${ts}.example.com`,
        canonicalUrl: `https://private-a-${ts}.example.com`,
        title: "Private Bookmark A",
        domain: `private-a-${ts}.example.com`,
        folderId: folderA.id,
        userId: userA,
      });
      const shareA = BookmarkRepository.createOrUpdateShare(userA, folderA.id, {});
      const smartA = BookmarkRepository.createSmartCollection(userA, {
        name: "Smart A",
        rulesJson: JSON.stringify([]),
      });
      BookmarkRepository.createFeedback({
        userId: userA,
        userEmail: `${userA}@example.com`,
        title: "Private Ticket",
        message: "Only user A",
        category: "bug",
      });

      mockUser = { id: userB, email: `${userB}@example.com` };

      const { GET: foldersGET } = await import("../app/api/folders/route");
      const foldersRes = await foldersGET(new Request("http://localhost:3000/api/folders"));
      const foldersJson = await foldersRes.json();
      expect(JSON.stringify(foldersJson)).not.toContain(folderA.id);

      const { PATCH: bmPATCH, DELETE: bmDELETE } = await import("../app/api/bookmarks/[id]/route");
      const patchRes = await bmPATCH(
        new Request(`http://localhost:3000/api/bookmarks/${bmA.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Hijacked" }),
        }),
        { params: Promise.resolve({ id: bmA.id }) }
      );
      expect([403, 404]).toContain(patchRes.status);

      const delBmRes = await bmDELETE(
        new Request(`http://localhost:3000/api/bookmarks/${bmA.id}`, { method: "DELETE" }),
        { params: Promise.resolve({ id: bmA.id }) }
      );
      expect([403, 404]).toContain(delBmRes.status);

      const { DELETE: shareDELETE } = await import("../app/api/shares/route");
      const revokeRes = await shareDELETE(
        new Request(`http://localhost:3000/api/shares?token=${shareA.shareToken}`, {
          method: "DELETE",
        })
      );
      expect(revokeRes.status).toBe(200);
      expect((await revokeRes.json()).revoked).toBe(false);
      expect(BookmarkRepository.getShareByToken(shareA.shareToken)).not.toBeNull();

      const { DELETE: scDELETE } = await import("../app/api/smart-collections/route");
      const delScRes = await scDELETE(
        new Request(`http://localhost:3000/api/smart-collections?id=${smartA.id}`, {
          method: "DELETE",
        })
      );
      expect([403, 404]).toContain(delScRes.status);
      expect(BookmarkRepository.getSmartCollections(userA).some((s) => s.id === smartA.id)).toBe(true);

      const { GET: fbGET } = await import("../app/api/feedback/route");
      const fbRes = await fbGET(new Request("http://localhost:3000/api/feedback"));
      const fbJson = await fbRes.json();
      expect(JSON.stringify(fbJson)).not.toContain("Private Ticket");

      BookmarkRepository.deleteUserAccount(userA);
      BookmarkRepository.deleteUserAccount(userB);
    });

    it("enforces Phase 1 CSRF rules on Chrome extension origins", () => {
      const extOrigin = "chrome-extension://abcdefghijklmnop";

      // Unallowlisted extension without Bearer token + X-Markly-Extension fails
      expect(
        validateCsrfOrigin(
          new Request("http://localhost:3000/api/bookmarks", {
            method: "POST",
            headers: {
              origin: extOrigin,
              cookie: "sb-access-token=abc",
            },
          })
        )
      ).toBe(false);

      // Extension sending X-Markly-Extension: 1 + Authorization: Bearer passes CSRF
      expect(
        validateCsrfOrigin(
          new Request("http://localhost:3000/api/bookmarks", {
            method: "POST",
            headers: {
              origin: extOrigin,
              authorization: "Bearer test-extension-token",
              "x-markly-extension": "1",
            },
          })
        )
      ).toBe(true);
    });
  });
});
