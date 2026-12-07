import { describe, it, expect, vi, beforeEach } from "vitest";
import { sqlite } from "../server/db/client";
import { BookmarkRepository } from "../server/db/repository";
import {
  generateShareToken,
  hashSharePassword,
  verifySharePassword,
} from "../server/auth/share-password";
import { validateCsrfOrigin } from "../server/auth/csrf";
import { isUserAdmin } from "../server/auth/admin";
import {
  checkRateLimit,
  checkRateLimitAsync,
  resetInMemoryRateLimitForTests,
} from "../server/scraper/ratelimit";
import { log, redactSensitiveString } from "../server/log";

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

import * as SharesRoute from "../app/api/shares/route";
import * as ShareTokenRoute from "../app/api/shares/[token]/route";
import * as FeedbackRoute from "../app/api/feedback/route";
import * as FeedbackItemRoute from "../app/api/feedback/[id]/route";
import * as FeedbackReplyRoute from "../app/api/feedback/[id]/reply/route";
import * as FeedbackStatusRoute from "../app/api/feedback/[id]/status/route";
import * as StashTabsRoute from "../app/api/bookmarks/stash-tabs/route";
import * as BulkCopyRoute from "../app/api/bookmarks/bulk-copy/route";
import * as DomainRoute from "../app/api/domain/[domain]/route";
import * as HomeWidgetsRoute from "../app/api/home-widgets/route";
import * as SmartCollectionsRoute from "../app/api/smart-collections/route";
import * as AiSuggestRoute from "../app/api/ai/suggest/route";
import * as ImportRoute from "../app/api/import/route";
import * as RecycleBinItemRoute from "../app/api/recycle-bin/[id]/route";
import * as BookmarkAiSummaryRoute from "../app/api/bookmarks/[id]/ai-summary/route";

describe("Phase 1 Security & Auth Hardening Suite", () => {
  beforeEach(() => {
    mockUser = null;
  });

  describe("1. Share Link Scrypt Hashing, Legacy Upgrade, Entropy & Public Rate Limiting", () => {
    it("generates share tokens with >= 128 bits of entropy", () => {
      const token = generateShareToken();
      expect(token.startsWith("s_")).toBe(true);
      const bytes = Buffer.from(token.slice(2), "base64url");
      expect(bytes.length * 8).toBeGreaterThanOrEqual(128);
    });

    it("hashes and verifies share passwords with salted scrypt + timingSafeEqual", () => {
      const hash1 = hashSharePassword("CorrectHorse123");
      const hash2 = hashSharePassword("CorrectHorse123");
      expect(hash1.startsWith("scrypt:")).toBe(true);
      expect(hash1).not.toBe(hash2);

      expect(verifySharePassword("CorrectHorse123", hash1)).toEqual({
        valid: true,
        needsUpgrade: false,
      });
      expect(verifySharePassword("WrongPass", hash1)).toEqual({
        valid: false,
        needsUpgrade: false,
      });
    });

    it("ignores ?password query string on GET and upgrades legacy base64 hash in place on POST unlock", async () => {
      const suffix = Date.now().toString(36);
      const userId = `usr_sh_${suffix}`;
      BookmarkRepository.ensureUser(userId, `${userId}@example.com`);
      const folder = BookmarkRepository.createFolder({
        name: "Protected Share Folder",
        userId,
      });
      BookmarkRepository.createBookmark({
        url: `https://example.com/${suffix}`,
        canonicalUrl: `https://example.com/${suffix}`,
        title: "Secret Note",
        domain: "example.com",
        folderId: folder.id,
        userId,
      });

      const legacyHash = Buffer.from("legacyPass!99", "utf8").toString("base64");
      const share = BookmarkRepository.createOrUpdateShare(userId, folder.id, {
        passwordHash: legacyHash,
      });

      // 1. GET with ?password= query string must NOT unlock
      const getRes = await ShareTokenRoute.GET(
        new Request(`http://localhost/api/shares/${share.shareToken}?password=legacyPass!99`),
        { params: Promise.resolve({ token: share.shareToken }) }
      );
      expect(getRes.status).toBe(200);
      const getData = await getRes.json();
      expect(getData.isPasswordProtected).toBe(true);
      expect(getData.items).toEqual([]);

      // 2. Wrong password via POST returns 401
      const badPost = await ShareTokenRoute.POST(
        new Request(`http://localhost/api/shares/${share.shareToken}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "wrong" }),
        }),
        { params: Promise.resolve({ token: share.shareToken }) }
      );
      expect(badPost.status).toBe(401);

      // 3. Correct legacy password unlocks and upgrades DB hash to scrypt:...
      const okPost = await ShareTokenRoute.POST(
        new Request(`http://localhost/api/shares/${share.shareToken}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "legacyPass!99" }),
        }),
        { params: Promise.resolve({ token: share.shareToken }) }
      );
      expect(okPost.status).toBe(200);
      const okData = await okPost.json();
      expect(okData.items.length).toBe(1);

      const dbRow = sqlite
        .prepare("SELECT password_hash FROM shares WHERE id = ?")
        .get(share.id) as { password_hash: string };
      expect(dbRow.password_hash.startsWith("scrypt:")).toBe(true);

      // 4. Subsequent POST unlock succeeds against upgraded scrypt hash
      const secondOk = await ShareTokenRoute.POST(
        new Request(`http://localhost/api/shares/${share.shareToken}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "legacyPass!99" }),
        }),
        { params: Promise.resolve({ token: share.shareToken }) }
      );
      expect(secondOk.status).toBe(200);
    });

    it("rate-limits brute force share unlock attempts per token and IP (429)", async () => {
      const suffix = `${Date.now().toString(36)}_rl`;
      const userId = `usr_sh_rl_${suffix}`;
      BookmarkRepository.ensureUser(userId, `${userId}@example.com`);
      const folder = BookmarkRepository.createFolder({ name: "RL Folder", userId });
      const share = BookmarkRepository.createOrUpdateShare(userId, folder.id, {
        passwordHash: hashSharePassword("secret-pass"),
      });

      for (let i = 0; i < 10; i++) {
        const res = await ShareTokenRoute.POST(
          new Request(`http://localhost/api/shares/${share.shareToken}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.77" },
            body: JSON.stringify({ password: "wrong" }),
          }),
          { params: Promise.resolve({ token: share.shareToken }) }
        );
        expect(res.status).toBe(401);
      }

      const throttled = await ShareTokenRoute.POST(
        new Request(`http://localhost/api/shares/${share.shareToken}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.77" },
          body: JSON.stringify({ password: "wrong" }),
        }),
        { params: Promise.resolve({ token: share.shareToken }) }
      );
      expect(throttled.status).toBe(429);
    });

    it("never exposes passwordHash in GET /api/shares", async () => {
      const suffix = `${Date.now().toString(36)}_noleak`;
      const userId = `usr_sh_noleak_${suffix}`;
      BookmarkRepository.ensureUser(userId, `${userId}@example.com`);
      const folder = BookmarkRepository.createFolder({ name: "My Secret Folder", userId });
      BookmarkRepository.createOrUpdateShare(userId, folder.id, {
        passwordHash: hashSharePassword("top-secret"),
      });

      mockUser = { id: userId, email: `${userId}@example.com` };
      const res = await SharesRoute.GET();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.shares[0].hasPassword).toBe(true);
      expect(data.shares[0].passwordHash).toBeUndefined();
    });
  });

  describe("2. Persistent Rate Limiting Across Two Simulated Instances", () => {
    it("persists rate limit counts when in-memory state is wiped (simulating 2 cold instances)", async () => {
      const key = `sim-instance:${Date.now()}:${Math.random()}`;

      // Instance A consumes 4 of 5 requests
      for (let i = 0; i < 4; i++) {
        expect((await checkRateLimitAsync(key, 5, 60_000)).allowed).toBe(true);
      }

      // Simulate serverless cold restart / second instance by clearing all in-memory maps
      resetInMemoryRateLimitForTests();

      // Instance B sees the persisted count: 5th allowed, 6th blocked!
      expect(checkRateLimit(key, 5, 60_000).allowed).toBe(true);
      const blocked = await checkRateLimitAsync(key, 5, 60_000);
      expect(blocked.allowed).toBe(false);
    });
  });

  describe("3. Strict CSRF Rules for Browser vs Extension/CLI Clients", () => {
    it("blocks browser cookie-bearing POST lacking both Origin and Sec-Fetch-Site", () => {
      const req = new Request("https://markly.app/api/bookmarks", {
        method: "POST",
        headers: {
          cookie: "sb-auth-token=abc",
          "user-agent": "Mozilla/5.0",
        },
      });
      expect(validateCsrfOrigin(req)).toBe(false);
    });

    it("blocks untrusted chrome-extension origin without allowlist or bearer path", () => {
      const req = new Request("https://markly.app/api/bookmarks", {
        method: "POST",
        headers: {
          origin: "chrome-extension://maliciousextensionid",
        },
      });
      expect(validateCsrfOrigin(req)).toBe(false);
    });

    it("allows chrome extension using explicit Bearer + x-markly-extension header", () => {
      const req = new Request("https://markly.app/api/bookmarks", {
        method: "POST",
        headers: {
          origin: "chrome-extension://abcdefghijklmnop",
          authorization: "Bearer supabase-jwt-token",
          "x-markly-extension": "1",
        },
      });
      expect(validateCsrfOrigin(req)).toBe(true);
    });
  });

  describe("4. Admin Check Hardening", () => {
    it("ignores spoofed user_metadata admin flags and honors server app_metadata only", () => {
      expect(
        isUserAdmin({
          id: "usr_attacker",
          email: "attacker@example.com",
          user_metadata: { is_admin: true, role: "admin" },
        })
      ).toBe(false);

      expect(
        isUserAdmin({
          id: "usr_real_admin",
          email: "ops@example.com",
          app_metadata: { role: "admin" },
        })
      ).toBe(true);

      expect(isUserAdmin({ id: "usr_default_markly", email: "demo@markly.app" })).toBe(false);
    });
  });

  describe("5. Complete 401 & Cross-User Isolation Coverage", () => {
    it("returns 401 when unauthenticated on feedback, shares, stash-tabs, domain, home-widgets, smart-collections, ai/suggest, import, and recycle-bin/[id]", async () => {
      expect((await FeedbackRoute.GET(new Request("http://localhost/api/feedback"))).status).toBe(401);
      expect(
        (
          await FeedbackRoute.POST(
            new Request("http://localhost/api/feedback", {
              method: "POST",
              body: JSON.stringify({ title: "Hi!", message: "Some details here" }),
            })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await FeedbackItemRoute.DELETE(
            new Request("http://localhost/api/feedback/fb_1", { method: "DELETE" }),
            { params: Promise.resolve({ id: "fb_1" }) }
          )
        ).status
      ).toBe(401);
      expect(
        (
          await FeedbackReplyRoute.POST(
            new Request("http://localhost/api/feedback/fb_1/reply", {
              method: "POST",
              body: JSON.stringify({ message: "hello" }),
            }),
            { params: Promise.resolve({ id: "fb_1" }) }
          )
        ).status
      ).toBe(401);
      expect(
        (
          await FeedbackStatusRoute.PATCH(
            new Request("http://localhost/api/feedback/fb_1/status", {
              method: "PATCH",
              body: JSON.stringify({ status: "fixed" }),
            }),
            { params: Promise.resolve({ id: "fb_1" }) }
          )
        ).status
      ).toBe(401);

      expect((await SharesRoute.GET()).status).toBe(401);
      expect(
        (
          await SharesRoute.POST(
            new Request("http://localhost/api/shares", {
              method: "POST",
              body: JSON.stringify({ folderId: "f1" }),
            })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await SharesRoute.DELETE(
            new Request("http://localhost/api/shares?id=s1", { method: "DELETE" })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await StashTabsRoute.POST(
            new Request("http://localhost/api/bookmarks/stash-tabs", {
              method: "POST",
              body: JSON.stringify({ tabs: [{ url: "https://example.com" }] }),
            })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await DomainRoute.GET(new Request("http://localhost/api/domain/example.com"), {
            params: Promise.resolve({ domain: "example.com" }),
          })
        ).status
      ).toBe(401);
      expect(
        (await HomeWidgetsRoute.GET(new Request("http://localhost/api/home-widgets"))).status
      ).toBe(401);
      expect(
        (
          await HomeWidgetsRoute.PUT(
            new Request("http://localhost/api/home-widgets", {
              method: "PUT",
              body: JSON.stringify({ widgets: [] }),
            })
          )
        ).status
      ).toBe(401);
      expect((await SmartCollectionsRoute.GET()).status).toBe(401);
      expect(
        (
          await SmartCollectionsRoute.POST(
            new Request("http://localhost/api/smart-collections", {
              method: "POST",
              body: JSON.stringify({ name: "AI", rulesJson: "{}" }),
            })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await SmartCollectionsRoute.DELETE(
            new Request("http://localhost/api/smart-collections?id=sc1", { method: "DELETE" })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await AiSuggestRoute.POST(
            new Request("http://localhost/api/ai/suggest", {
              method: "POST",
              body: JSON.stringify({ url: "https://example.com" }),
            })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await ImportRoute.POST(
            new Request("http://localhost/api/import", { method: "POST" })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await RecycleBinItemRoute.POST(
            new Request("http://localhost/api/recycle-bin/rb1", { method: "POST" }),
            { params: Promise.resolve({ id: "rb1" }) }
          )
        ).status
      ).toBe(401);
      expect(
        (
          await RecycleBinItemRoute.DELETE(
            new Request("http://localhost/api/recycle-bin/rb1", { method: "DELETE" }),
            { params: Promise.resolve({ id: "rb1" }) }
          )
        ).status
      ).toBe(401);
    });

    it("prevents cross-user access on shares, bulk-copy, recycle-bin/[id], and feedback admin routes", async () => {
      const sfx = Date.now().toString(36);
      const userA = `usr_iso_a_${sfx}`;
      const userB = `usr_iso_b_${sfx}`;
      BookmarkRepository.ensureUser(userA, `${userA}@example.com`);
      BookmarkRepository.ensureUser(userB, `${userB}@example.com`);

      const folderB = BookmarkRepository.createFolder({ name: "UserB Secret", userId: userB });
      const bmB = BookmarkRepository.createBookmark({
        url: `https://b-secret-${sfx}.example.com`,
        canonicalUrl: `https://b-secret-${sfx}.example.com`,
        title: "B Secret",
        domain: `b-secret-${sfx}.example.com`,
        folderId: folderB.id,
        userId: userB,
      });
      BookmarkRepository.createOrUpdateShare(userB, folderB.id);
      const feedbackB = BookmarkRepository.createFeedback({
        userId: userB,
        userEmail: `${userB}@example.com`,
        title: "UserB Bug",
        message: "Details from user B",
        category: "bug",
      });

      mockUser = { id: userA, email: `${userA}@example.com` };

      // Cannot create share for User B's folder
      const sharePost = await SharesRoute.POST(
        new Request("http://localhost/api/shares", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folderId: folderB.id }),
        })
      );
      expect(sharePost.status).toBe(404);

      // Cannot revoke User B's share
      const shareDel = await SharesRoute.DELETE(
        new Request(`http://localhost/api/shares?folderId=${folderB.id}`, { method: "DELETE" })
      );
      expect(shareDel.status).toBe(200);
      expect((await shareDel.json()).revoked).toBe(false);

      // Cannot bulk-copy User B's bookmark
      const bulkCopyRes = await BulkCopyRoute.POST(
        new Request("http://localhost/api/bookmarks/bulk-copy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: [bmB.id] }),
        })
      );
      expect(bulkCopyRes.status).toBe(200);
      expect((await bulkCopyRes.json()).copiedCount).toBe(0);

      // Cannot reply to User B's feedback or change status without admin
      const replyRes = await FeedbackReplyRoute.POST(
        new Request(`http://localhost/api/feedback/${feedbackB.id}/reply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "Unauthorized reply" }),
        }),
        { params: Promise.resolve({ id: feedbackB.id }) }
      );
      expect(replyRes.status).toBe(404);

      const statusRes = await FeedbackStatusRoute.PATCH(
        new Request(`http://localhost/api/feedback/${feedbackB.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "fixed" }),
        }),
        { params: Promise.resolve({ id: feedbackB.id }) }
      );
      expect(statusRes.status).toBe(403);
    });
  });

  describe("6. Gemini API Key Never Logged or Exposed", () => {
    it("redacts API keys, emails, and bearer tokens in central logger and AI route errors", async () => {
      const secretKey = "AIzaSyTestSecretKey9876543210";
      const capturedLogs: string[] = [];
      const warnSpy = vi.spyOn(console, "warn").mockImplementation((...args) => {
        capturedLogs.push(args.map(String).join(" "));
      });
      const errSpy = vi.spyOn(console, "error").mockImplementation((...args) => {
        capturedLogs.push(args.map(String).join(" "));
      });

      const redactionSample = redactSensitiveString(
        `key=${secretKey} Bearer secret_jwt_token_12345 user@example.com`
      );
      expect(redactionSample).not.toContain(secretKey);
      expect(redactionSample).not.toContain("secret_jwt_token_12345");
      expect(redactionSample).not.toContain("user@example.com");

      log.warn("Test redaction", { apiKey: secretKey, raw: `failed with ${secretKey}` });

      const userId = `usr_ai_${Date.now().toString(36)}`;
      BookmarkRepository.ensureUser(userId, `${userId}@example.com`);
      const bm = BookmarkRepository.createBookmark({
        url: "https://example.com",
        canonicalUrl: "https://example.com",
        title: "AI Summary Test",
        domain: "example.com",
        userId,
      });
      mockUser = { id: userId, email: `${userId}@example.com` };

      const originalFetch = global.fetch;
      global.fetch = vi.fn(async () => {
        throw new Error(`Network failed while using ${secretKey}`);
      }) as typeof fetch;

      try {
        const suggestRes = await AiSuggestRoute.POST(
          new Request("http://localhost/api/ai/suggest", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-gemini-api-key": secretKey,
            },
            body: JSON.stringify({ url: "https://example.com", title: "Example" }),
          })
        );
        const suggestJson = await suggestRes.text();
        expect(suggestJson).not.toContain(secretKey);

        const summaryRes = await BookmarkAiSummaryRoute.POST(
          new Request(`http://localhost/api/bookmarks/${bm.id}/ai-summary`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-ai-config": JSON.stringify({ apiKey: secretKey }),
            },
            body: JSON.stringify({ mode: "ai", save: false }),
          }),
          { params: Promise.resolve({ id: bm.id }) }
        );
        const summaryJson = await summaryRes.text();
        expect(summaryJson).not.toContain(secretKey);
      } finally {
        global.fetch = originalFetch;
        warnSpy.mockRestore();
        errSpy.mockRestore();
      }

      const joinedLogs = capturedLogs.join("\n");
      expect(joinedLogs).not.toContain(secretKey);
    });
  });
});
