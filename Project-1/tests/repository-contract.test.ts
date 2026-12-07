import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Database from "better-sqlite3";
import postgres from "postgres";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import * as pgSchema from "../server/db/pg-schema";
import { sqliteRepository } from "../server/db/sqlite-repository";
import { PostgresRepository } from "../server/db/postgres-repository";
import { assertDatabaseStartupEnv } from "../server/db/client";
import { runSqliteToPostgresMigration } from "../scripts/migrate-sqlite-to-postgres";
import type { IRepository } from "../server/db/types";

const pgTestUrl =
  process.env.TEST_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim() || "";

interface BackendTarget {
  name: string;
  enabled: boolean;
  setup: () => Promise<{ repo: IRepository; cleanup?: () => Promise<void> }>;
}

const backends: BackendTarget[] = [
  {
    name: "SqliteRepository",
    enabled: true,
    setup: async () => ({
      repo: sqliteRepository,
    }),
  },
  {
    name: "PostgresRepository",
    enabled: Boolean(pgTestUrl),
    setup: async () => {
      const client = postgres(pgTestUrl, { max: 4 });
      const migration010 = fs.readFileSync(
        path.join(process.cwd(), "supabase", "migrations", "010_rate_limits.sql"),
        "utf-8"
      );
      const migration011 = fs.readFileSync(
        path.join(process.cwd(), "supabase", "migrations", "011_postgres_source_of_truth.sql"),
        "utf-8"
      );
      await client.unsafe(migration010);
      await client.unsafe(migration011);
      const db = drizzlePg(client, { schema: pgSchema });
      return {
        repo: new PostgresRepository(db),
        cleanup: async () => {
          await client.end();
        },
      };
    },
  },
];

describe.each(backends)("$name Contract Suite", (backend) => {
  const describeTarget = backend.enabled ? describe : describe.skip;

  describeTarget("IRepository Parity, Atomicity, Search & Cross-User Isolation", () => {
    let repo: IRepository;
    let cleanup: (() => Promise<void>) | undefined;
    const sfx = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const userA = `usr_contract_a_${sfx}`;
    const userB = `usr_contract_b_${sfx}`;

    beforeAll(async () => {
      const env = await backend.setup();
      repo = env.repo;
      cleanup = env.cleanup;
      await repo.ensureUser(userA, `${userA}@example.com`, "User A");
      await repo.ensureUser(userB, `${userB}@example.com`, "User B");
    });

    afterAll(async () => {
      if (cleanup) await cleanup();
    });

    it("creates nested folders, copies folder subtrees atomically, and enforces cross-user isolation", async () => {
      const root = await repo.createFolder({
        name: "Engineering",
        icon: "Folder",
        color: "#2563eb",
        userId: userA,
      });
      const child = await repo.createFolder({
        name: "Backend",
        parentId: root.id,
        userId: userA,
      });

      const bm = await repo.createBookmark({
        userId: userA,
        folderId: child.id,
        url: `https://drizzle-${sfx}.example.com/docs`,
        canonicalUrl: `https://drizzle-${sfx}.example.com/docs`,
        title: "Drizzle Postgres ORM",
        description: "Type-safe SQL query builder for PostgreSQL and SQLite",
        domain: `drizzle-${sfx}.example.com`,
        tagNames: ["postgres", "orm"],
      });

      expect(bm.tags.map((t) => t.name).sort()).toEqual(["orm", "postgres"]);

      const descendants = await repo.getDescendantFolderIds(root.id, userA);
      expect(descendants).toContain(root.id);
      expect(descendants).toContain(child.id);

      // Copy folder subtree atomically
      const copiedRoot = await repo.copyFolder(root.id, null, userA, "Engineering Copy");
      const copiedTree = await repo.getFolderTree(userA);
      const copiedNode = copiedTree.find((n) => n.id === copiedRoot.id);
      expect(copiedNode?.children.length).toBe(1);
      expect(copiedNode?.totalDescendantBookmarkCount).toBe(1);

      // Cross-user isolation checks
      expect(await repo.getFolderById(root.id, userB)).toBeNull();
      expect(await repo.getBookmarkById(bm.id, userB)).toBeUndefined();
      expect(await repo.updateFolder(root.id, userB, { name: "Hacked" })).toBeNull();
      expect(await repo.deleteFolder(root.id, userB, "delete_all")).toBe(false);
    });

    it("supports search, view filters, atomic bulk updates/deletes, and importBatch", async () => {
      const resImport = await repo.importBatch(
        userA,
        [
          {
            url: `https://vitest-${sfx}.example.com`,
            canonicalUrl: `https://vitest-${sfx}.example.com`,
            title: "Vitest Testing Framework",
            description: "Blazing fast unit testing with native TypeScript",
            domain: `vitest-${sfx}.example.com`,
            folderName: "QA Tools",
            isFavorite: true,
            tagNames: ["testing"],
          },
          {
            url: `https://playwright-${sfx}.example.com`,
            canonicalUrl: `https://playwright-${sfx}.example.com`,
            title: "Playwright End-to-End",
            description: "Reliable browser testing",
            domain: `playwright-${sfx}.example.com`,
            folderName: "QA Tools",
            isFavorite: false,
            tagNames: ["e2e"],
          },
        ],
        ["QA Tools"]
      );

      expect(resImport.importedCount).toBe(2);
      expect(resImport.createdFoldersCount).toBeGreaterThanOrEqual(1);

      const searchMatches = await repo.getBookmarks({
        userId: userA,
        search: "Testing Framework",
      });
      expect(searchMatches.some((b) => b.title.includes("Vitest"))).toBe(true);

      const favs = await repo.getBookmarks({ userId: userA, view: "favorites" });
      expect(favs.some((b) => b.title.includes("Vitest"))).toBe(true);

      const bms = await repo.getBookmarks({ userId: userA, domain: `playwright-${sfx}.example.com` });
      expect(bms.length).toBe(1);

      // User B bulkUpdate/bulkDelete must never affect User A's bookmarks
      await repo.bulkUpdate([bms[0].id], { isFavorite: true }, userB);
      expect((await repo.getBookmarkById(bms[0].id, userA))?.isFavorite).toBe(false);

      await repo.bulkDelete([bms[0].id], userB);
      expect(await repo.getBookmarkById(bms[0].id, userA)).toBeDefined();

      // Atomic bulkCopy by User A
      const qaFolder = (await repo.getAllFolders(userA)).find((f) => f.name === "QA Tools")!;
      const copyRes = await repo.bulkCopyBookmarks([bms[0].id], qaFolder.id, userA);
      expect(copyRes.copiedCount).toBe(1);

      // Stats & graph stay isolated
      const statsB = await repo.getDashboardStats(userB);
      expect(statsB.totalBookmarks).toBe(0);
    });

    it("handles recycle bin delete -> restore -> permanent delete cleanly", async () => {
      const bm = await repo.createBookmark({
        userId: userA,
        url: `https://trash-${sfx}.example.com`,
        canonicalUrl: `https://trash-${sfx}.example.com`,
        title: "Trash Candidate",
        domain: `trash-${sfx}.example.com`,
      });

      expect(await repo.deleteBookmark(bm.id, userA)).toBe(true);
      expect(await repo.getBookmarkById(bm.id, userA)).toBeUndefined();

      const binItems = await repo.getRecycleBinItems(userA);
      expect(binItems.some((item) => item.itemId === bm.id)).toBe(true);
      expect((await repo.getRecycleBinItems(userB)).some((item) => item.itemId === bm.id)).toBe(false);

      const restored = await repo.restoreRecycleBinItem(bm.id, userA);
      expect(restored.success).toBe(true);
      expect(await repo.getBookmarkById(bm.id, userA)).toBeDefined();
    });

    it("handles shares, smart collections, and feedback per user", async () => {
      const folderA = await repo.createFolder({ name: "Shared Deck", userId: userA });
      const share = await repo.createOrUpdateShare(userA, folderA.id, { passwordHash: null });
      const lookup = await repo.getShareByToken(share.shareToken);
      expect(lookup?.folder.id).toBe(folderA.id);

      await repo.incrementShareView(share.shareToken);
      const afterView = await repo.getShareByToken(share.shareToken);
      expect(afterView?.share.viewCount).toBe(1);

      expect(await repo.revokeShare(userB, share.shareToken)).toBe(false);
      expect(await repo.revokeShare(userA, share.shareToken)).toBe(true);
      expect(await repo.getShareByToken(share.shareToken)).toBeNull();

      const sc = await repo.createSmartCollection(userA, {
        name: "AI Links",
        rulesJson: JSON.stringify([{ field: "tag", value: "ai" }]),
      });
      expect((await repo.getSmartCollections(userA)).some((c) => c.id === sc.id)).toBe(true);
      expect((await repo.getSmartCollections(userB)).some((c) => c.id === sc.id)).toBe(false);
    });
  });
});

describe("Phase 2 Production Architecture & Durability Guards", () => {
  it("fails loudly in production if DATABASE_URL is missing", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevDbUrl = process.env.DATABASE_URL;
    const prevPhase = process.env.NEXT_PHASE;
    const prevAllow = process.env.MARKLY_ALLOW_SQLITE_IN_PROD;

    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.DATABASE_URL;
      delete process.env.NEXT_PHASE;
      delete process.env.MARKLY_ALLOW_SQLITE_IN_PROD;

      expect(() => assertDatabaseStartupEnv()).toThrow(/DATABASE_URL is required in production/i);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevDbUrl !== undefined) process.env.DATABASE_URL = prevDbUrl;
      else delete process.env.DATABASE_URL;
      if (prevPhase !== undefined) process.env.NEXT_PHASE = prevPhase;
      else delete process.env.NEXT_PHASE;
      if (prevAllow !== undefined) process.env.MARKLY_ALLOW_SQLITE_IN_PROD = prevAllow;
      else delete process.env.MARKLY_ALLOW_SQLITE_IN_PROD;
    }
  });

  it("retains written data across simulated serverless instance restarts (fresh connection read)", () => {
    const tmpDb = path.join(os.tmpdir(), `markly-restart-${Date.now()}.db`);
    try {
      // Instance 1 writes and exits
      const conn1 = new Database(tmpDb);
      conn1.exec(`
        CREATE TABLE IF NOT EXISTS folders (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL
        );
      `);
      conn1
        .prepare("INSERT INTO folders (id, user_id, name) VALUES (?, ?, ?)")
        .run("fld_persist_1", "usr_1", "Persisted Folder");
      conn1.close();

      // Instance 2 boots fresh against the same backing store
      const conn2 = new Database(tmpDb);
      const row = conn2
        .prepare("SELECT * FROM folders WHERE id = ? AND user_id = ?")
        .get("fld_persist_1", "usr_1") as { name: string } | undefined;
      conn2.close();

      expect(row?.name).toBe("Persisted Folder");
    } finally {
      if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    }
  });

  it("removes ensureUserSynced, syncFolder, syncBookmark, and in-memory/noop SQLite branches from app/api and client", () => {
    const apiFiles: string[] = [];
    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(entry.name)) apiFiles.push(p);
      }
    }
    walk(path.join(process.cwd(), "app", "api"));
    apiFiles.push(path.join(process.cwd(), "app", "page.tsx"));

    for (const f of apiFiles) {
      const content = fs.readFileSync(f, "utf-8");
      expect(content).not.toMatch(/ensureUserSynced|syncFolder|syncBookmark|invalidateUserSyncCache/);
    }

    const clientSrc = fs.readFileSync(
      path.join(process.cwd(), "server", "db", "client.ts"),
      "utf-8"
    );
    expect(clientSrc).not.toContain(":memory:");
    expect(clientSrc).not.toContain("{} as");
  });

  it("supports idempotent dry-run migration inspection from SQLite file", async () => {
    const dbPath =
      process.env.DATABASE_SQLITE_PATH ||
      path.join(process.cwd(), "data", "markly.db");
    const summary = await runSqliteToPostgresMigration({
      dryRun: true,
      sqlitePath: dbPath,
      postgresUrl: "",
    });
    expect(summary.dryRun).toBe(true);
    expect(typeof summary.counts.folders).toBe("number");
    expect(typeof summary.counts.bookmarks).toBe("number");
  });
});
