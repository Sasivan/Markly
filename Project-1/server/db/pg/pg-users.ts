import { and, eq, sql } from "drizzle-orm";
import { pgBookmarks, pgFolders, pgUsers } from "../pg-schema";
import type { User } from "../schema";
import {
  createBookmarkWithExec,
  createFolderWithExec,
  DEFAULT_USER_ID,
  type PgDb,
} from "./pg-helpers";

export async function pgEnsureDefaultUser(db: PgDb) {
  const existing = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.id, DEFAULT_USER_ID))
    .limit(1);
  if (!existing[0]) {
    await db
      .insert(pgUsers)
      .values({
        id: DEFAULT_USER_ID,
        email: "demo@markly.app",
        displayName: "Markly Explorer",
        avatarUrl: "https://api.dicebear.com/7.x/bottts/svg?seed=Markly",
        createdAt: Date.now(),
      })
      .onConflictDoNothing();
  }
  await pgEnsureUserStarterData(db, DEFAULT_USER_ID);
}

export async function pgEnsureUser(
  db: PgDb,
  userId: string,
  email?: string,
  displayName?: string,
  avatarUrl?: string,
  username?: string
) {
  const now = Date.now();
  const existing = await db.select().from(pgUsers).where(eq(pgUsers.id, userId)).limit(1);

  if (!existing[0]) {
    await db
      .insert(pgUsers)
      .values({
        id: userId,
        email: email || `${userId}@markly.internal`,
        username: username ? username.trim().toLowerCase() : null,
        displayName: displayName || "Markly User",
        avatarUrl: avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${userId}`,
        lastLoginAt: now,
        createdAt: now,
      })
      .onConflictDoNothing();
  } else if (username && !existing[0].username) {
    await db
      .update(pgUsers)
      .set({ username: username.trim().toLowerCase() })
      .where(eq(pgUsers.id, userId));
  }
}

export async function pgGetUserByUsername(db: PgDb, username: string): Promise<User | null> {
  const rows = await db
    .select()
    .from(pgUsers)
    .where(sql`lower(${pgUsers.username}) = lower(${username.trim()})`)
    .limit(1);
  return rows[0] ?? null;
}

export async function pgGetUserById(db: PgDb, id: string): Promise<User | null> {
  const rows = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.id, id.trim()))
    .limit(1);
  return rows[0] ?? null;
}

export async function pgRecordUserLogin(db: PgDb, userId: string) {
  await db.update(pgUsers).set({ lastLoginAt: Date.now() }).where(eq(pgUsers.id, userId));
}

export async function pgIsUsernameTaken(db: PgDb, username: string, excludeUserId?: string) {
  const clean = username.trim().toLowerCase();
  const rows = await db
    .select({ id: pgUsers.id })
    .from(pgUsers)
    .where(sql`lower(${pgUsers.username}) = ${clean}`)
    .limit(1);
  if (!rows[0]) return false;
  return !excludeUserId || rows[0].id !== excludeUserId;
}

export async function pgUpdateUserProfile(
  db: PgDb,
  userId: string,
  updates: { username?: string; email?: string; displayName?: string; avatarUrl?: string }
) {
  const patch: Partial<typeof pgUsers.$inferInsert> = {};
  if (updates.username !== undefined) patch.username = updates.username.trim().toLowerCase();
  if (updates.email !== undefined) patch.email = updates.email.trim().toLowerCase();
  if (updates.displayName !== undefined) patch.displayName = updates.displayName.trim();
  if (updates.avatarUrl !== undefined) patch.avatarUrl = updates.avatarUrl.trim();
  if (Object.keys(patch).length > 0) {
    await db.update(pgUsers).set(patch).where(eq(pgUsers.id, userId));
  }
}

export async function pgGetUserCounts(db: PgDb, userId: string) {
  const [fRow, bRow] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(pgFolders).where(eq(pgFolders.userId, userId)),
    db.select({ count: sql<number>`count(*)::int` }).from(pgBookmarks).where(eq(pgBookmarks.userId, userId)),
  ]);
  return {
    foldersCount: Number(fRow[0]?.count ?? 0),
    bookmarksCount: Number(bRow[0]?.count ?? 0),
  };
}

export async function pgEnsureUserStarterData(db: PgDb, userId: string) {
  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: pgFolders.id })
      .from(pgFolders)
      .where(eq(pgFolders.userId, userId))
      .limit(1);
    if (existing.length > 0) return;

    const root = await createFolderWithExec(tx, {
      name: "Folder",
      icon: "📁",
      color: "#3b82f6",
      userId,
    });
    const dev = await createFolderWithExec(tx, {
      name: "Development",
      parentId: root.id,
      icon: "💻",
      color: "#6366f1",
      userId,
    });
    const res = await createFolderWithExec(tx, {
      name: "Resources",
      parentId: root.id,
      icon: "🎨",
      color: "#10b981",
      userId,
    });

    const starter = [
      {
        folderId: dev.id,
        url: "https://github.com",
        title: "GitHub",
        domain: "github.com",
        description: "Where the world builds software",
        tags: ["git", "code", "dev"],
      },
      {
        folderId: dev.id,
        url: "https://nextjs.org",
        title: "Next.js by Vercel",
        domain: "nextjs.org",
        description: "The React Framework for the Web",
        tags: ["react", "framework", "web"],
      },
      {
        folderId: dev.id,
        url: "https://developer.mozilla.org",
        title: "MDN Web Docs",
        domain: "developer.mozilla.org",
        description: "Resources for developers, by developers",
        tags: ["docs", "web", "javascript"],
      },
      {
        folderId: res.id,
        url: "https://tailwindcss.com",
        title: "Tailwind CSS",
        domain: "tailwindcss.com",
        description: "Rapidly build modern websites without leaving HTML",
        tags: ["css", "design", "ui"],
      },
      {
        folderId: res.id,
        url: "https://lucide.dev",
        title: "Lucide Icons",
        domain: "lucide.dev",
        description: "Beautiful and consistent icon toolkit",
        tags: ["icons", "svg", "ui"],
      },
      {
        folderId: res.id,
        url: "https://vercel.com",
        title: "Vercel",
        domain: "vercel.com",
        description: "Frontend Cloud for deploying modern web apps",
        tags: ["hosting", "cloud", "deploy"],
      },
    ];

    for (const item of starter) {
      await createBookmarkWithExec(tx, {
        userId,
        folderId: item.folderId,
        url: item.url,
        canonicalUrl: item.url,
        title: item.title,
        description: item.description,
        domain: item.domain,
        iconUrl: `https://www.google.com/s2/favicons?domain=${item.domain}&sz=64`,
        isFavorite: true,
        tagNames: item.tags,
      });
    }
  });
}

export async function pgEnsureAdminStarterData(db: PgDb, userId: string) {
  const existingHub = await db
    .select({ id: pgFolders.id })
    .from(pgFolders)
    .where(and(eq(pgFolders.userId, userId), eq(pgFolders.name, "Core Engineering Hub")))
    .limit(1);
  if (existingHub.length === 0) {
    await pgEnsureUserStarterData(db, userId);
  }
}
