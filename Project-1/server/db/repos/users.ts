import { db, sqlite } from "../client";
import { users, type User } from "../schema";
import { eq } from "drizzle-orm";
import { log } from "@/server/log";
import { seedRichHierarchy } from "../seed-rich-hierarchy";
import { ensureUnsortedFolder } from "./folders";

interface RawUserRow {
  id: string;
  email: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  created_at: number;
  last_login_at: number | null;
}

function mapUserRow(row: RawUserRow | undefined): User | null {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    username: row.username ?? null,
    displayName: row.display_name ?? null,
    avatarUrl: row.avatar_url ?? null,
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at,
  };
}

export const DEFAULT_USER_ID = "usr_default_markly";

export function ensureDefaultUser(): void {
  try {
    const user = db.select().from(users).where(eq(users.id, DEFAULT_USER_ID)).get();
    if (!user) {
      db.insert(users)
        .values({
          id: DEFAULT_USER_ID,
          email: "demo@markly.app",
          displayName: "Markly Explorer",
          avatarUrl: "https://api.dicebear.com/7.x/bottts/svg?seed=Markly",
          createdAt: Date.now(),
        })
        .run();
    }
    ensureUserStarterData(DEFAULT_USER_ID);
  } catch (e) {
    log.warn("ensureDefaultUser notice:", e);
  }
}

export function ensureUser(
  userId: string,
  email?: string,
  displayName?: string,
  avatarUrl?: string,
  username?: string
): void {
  try {
    if (!userId || userId === DEFAULT_USER_ID) return;
    const user = db.select().from(users).where(eq(users.id, userId)).get();
    if (!user) {
      db.insert(users)
        .values({
          id: userId,
          email: email || `${userId}@markly.app`,
          username: username || null,
          displayName: displayName || "Markly User",
          avatarUrl: avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${userId}`,
          createdAt: Date.now(),
        })
        .run();
    } else if (username && !user.username) {
      sqlite.prepare(`UPDATE users SET username = ? WHERE id = ?`).run(username, userId);
    }
  } catch (e) {
    log.warn("ensureUser notice:", e);
  }
}

export function getUserByUsername(username: string): User | null {
  try {
    if (!username) return null;
    const row = sqlite
      .prepare(`SELECT * FROM users WHERE LOWER(username) = LOWER(?)`)
      .get(username.trim()) as RawUserRow | undefined;
    return mapUserRow(row);
  } catch (e) {
    log.warn("getUserByUsername error:", e);
    return null;
  }
}

export function getUserById(id: string): User | null {
  try {
    if (!id) return null;
    const row = sqlite.prepare(`SELECT * FROM users WHERE id = ?`).get(id.trim()) as RawUserRow | undefined;
    return mapUserRow(row);
  } catch (e) {
    log.warn("getUserById error:", e);
    return null;
  }
}

export function recordUserLogin(userId: string): void {
  try {
    if (!userId) return;
    sqlite.prepare(`UPDATE users SET last_login_at = ? WHERE id = ?`).run(Date.now(), userId);
  } catch (e) {
    log.warn("recordUserLogin notice:", e);
  }
}

export function isUsernameTaken(username: string, excludeUserId?: string): boolean {
  try {
    if (!username) return false;
    const q = excludeUserId
      ? sqlite.prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?`)
      : sqlite.prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?)`);
    const row = excludeUserId ? q.get(username.trim(), excludeUserId) : q.get(username.trim());
    return Boolean(row);
  } catch {
    return false;
  }
}

export function updateUserProfile(
  userId: string,
  updates: { username?: string; email?: string; displayName?: string; avatarUrl?: string }
): void {
  try {
    const sets: string[] = [];
    const params: string[] = [];
    if (updates.username !== undefined) {
      sets.push("username = ?");
      params.push(updates.username.trim());
    }
    if (updates.email !== undefined) {
      sets.push("email = ?");
      params.push(updates.email.trim());
    }
    if (updates.displayName !== undefined) {
      sets.push("display_name = ?");
      params.push(updates.displayName.trim());
    }
    if (updates.avatarUrl !== undefined) {
      sets.push("avatar_url = ?");
      params.push(updates.avatarUrl.trim());
    }
    if (sets.length > 0) {
      params.push(userId);
      sqlite.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).run(...params);
    }
  } catch (e) {
    log.warn("updateUserProfile notice:", e);
  }
}

export function ensureUserStarterData(userId: string): void {
  try {
    if (!userId) return;

    sqlite
      .prepare(`
        INSERT OR IGNORE INTO users (id, email, display_name, avatar_url, created_at)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(
        userId,
        userId === DEFAULT_USER_ID ? "demo@markly.app" : `${userId}@markly.app`,
        userId === DEFAULT_USER_ID ? "Markly Explorer" : "Markly User",
        `https://api.dicebear.com/7.x/bottts/svg?seed=${userId}`,
        Date.now()
      );

    const existingFolders = sqlite
      .prepare(
        `SELECT id, name FROM folders WHERE user_id = ? AND (parent_id IS NULL OR parent_id != '__TRASH__') AND name NOT LIKE '__TRASH__:%' AND id NOT IN (SELECT id FROM deleted_folders)`
      )
      .all(userId) as { id: string; name: string }[];

    if (existingFolders.length > 0) {
      return;
    }

    const now = Date.now();
    const prefix = userId.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 8);
    const rootFolderId = `fld_root_${prefix}`;
    const subFolder1Id = `fld_dev_${prefix}`;
    const subFolder2Id = `fld_res_${prefix}`;
    const subFolder3Id = `fld_nested_front_${prefix}`;

    sqlite
      .prepare(`
        INSERT OR REPLACE INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
        VALUES (?, ?, NULL, 'Folder', '📁', '#3b82f6', 0, ?, ?)
      `)
      .run(rootFolderId, userId, now, now);

    sqlite
      .prepare(`
        INSERT OR REPLACE INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
        VALUES (?, ?, ?, 'Development', '💻', '#6366f1', 0, ?, ?)
      `)
      .run(subFolder1Id, userId, rootFolderId, now + 1, now + 1);

    sqlite
      .prepare(`
        INSERT OR REPLACE INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
        VALUES (?, ?, ?, 'Resources', '🎨', '#10b981', 1, ?, ?)
      `)
      .run(subFolder2Id, userId, rootFolderId, now + 2, now + 2);

    sqlite
      .prepare(`
        INSERT OR REPLACE INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
        VALUES (?, ?, ?, 'Frontend & UI', '⚛️', '#38bdf8', 0, ?, ?)
      `)
      .run(subFolder3Id, userId, subFolder1Id, now + 3, now + 3);

    ensureUnsortedFolder(userId);

    const insertBm = sqlite.prepare(`
      INSERT OR REPLACE INTO bookmarks (id, user_id, folder_id, url, canonical_url, title, description, icon_url, domain, is_favorite, is_archived, status, visit_count, created_at, search_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 'alive', 1, ?, ?)
    `);

    const starterItems = [
      {
        folderId: subFolder1Id,
        id: `bm_gh_${subFolder1Id}`,
        url: "https://github.com",
        canonicalUrl: "https://github.com",
        title: "GitHub: Let's build from here",
        domain: "github.com",
        description: "GitHub is where over 100 million developers shape the future of software.",
        iconUrl: "https://github.githubassets.com/favicons/favicon.svg",
        tags: ["developer", "tools"],
        createdAt: now,
        tagColor: "#3b82f6",
        visitCount: 1,
      },
      {
        folderId: subFolder1Id,
        id: `bm_nxt_${subFolder1Id}`,
        url: "https://nextjs.org",
        canonicalUrl: "https://nextjs.org",
        title: "Next.js by Vercel - The React Framework",
        domain: "nextjs.org",
        description: "Used by some of the world's largest companies to build full-stack React web applications.",
        iconUrl: "https://nextjs.org/favicon.ico",
        tags: ["framework", "react"],
        createdAt: now,
        tagColor: "#3b82f6",
        visitCount: 1,
      },
      {
        folderId: subFolder1Id,
        id: `bm_gg_${subFolder1Id}`,
        url: "https://www.google.com",
        canonicalUrl: "https://google.com",
        title: "Google Search",
        domain: "google.com",
        description: "Search the world's information, including webpages, images, videos and more.",
        iconUrl: "https://www.google.com/favicon.ico",
        tags: ["search", "tools"],
        createdAt: now,
        tagColor: "#3b82f6",
        visitCount: 1,
      },
      {
        folderId: subFolder2Id,
        id: `bm_mdn_${subFolder2Id}`,
        url: "https://developer.mozilla.org",
        canonicalUrl: "https://developer.mozilla.org",
        title: "MDN Web Docs",
        domain: "developer.mozilla.org",
        description: "Resources for developers, by developers. Documenting web standards.",
        iconUrl: "https://developer.mozilla.org/favicon-48x48.png",
        tags: ["docs", "web"],
        createdAt: now,
        tagColor: "#3b82f6",
        visitCount: 1,
      },
      {
        folderId: subFolder2Id,
        id: `bm_tw_${subFolder2Id}`,
        url: "https://tailwindcss.com",
        canonicalUrl: "https://tailwindcss.com",
        title: "Tailwind CSS - Rapidly build modern websites",
        domain: "tailwindcss.com",
        description: "A utility-first CSS framework packed with classes that can be composed directly in markup.",
        iconUrl: "https://tailwindcss.com/favicons/favicon-32x32.png",
        tags: ["design", "css"],
        createdAt: now,
        tagColor: "#3b82f6",
        visitCount: 1,
      },
      {
        folderId: subFolder2Id,
        id: `bm_vc_${subFolder2Id}`,
        url: "https://vercel.com",
        canonicalUrl: "https://vercel.com",
        title: "Vercel: Build and deploy the web",
        domain: "vercel.com",
        description: "Vercel provides developer tools and cloud infrastructure to build and deploy web apps.",
        iconUrl: "https://vercel.com/favicon.ico",
        tags: ["cloud", "deploy"],
        createdAt: now,
        tagColor: "#3b82f6",
        visitCount: 1,
      },
      {
        folderId: subFolder3Id,
        id: `bm_react_${subFolder3Id}`,
        url: "https://react.dev",
        canonicalUrl: "https://react.dev",
        title: "React Official Documentation",
        domain: "react.dev",
        description: "The library for web and native user interfaces.",
        iconUrl: "https://react.dev/favicon.ico",
        tags: ["react", "ui", "frontend"],
        createdAt: now + 10,
        tagColor: "#38bdf8",
        visitCount: 28,
      },
      {
        folderId: subFolder3Id,
        id: `bm_twcss_${subFolder3Id}`,
        url: "https://tailwindcss.com",
        canonicalUrl: "https://tailwindcss.com",
        title: "Tailwind CSS - Rapidly build modern websites",
        domain: "tailwindcss.com",
        description: "A utility-first CSS framework packed with classes.",
        iconUrl: "https://tailwindcss.com/favicons/favicon-32x32.png",
        tags: ["design", "css", "ui"],
        createdAt: now + 10,
        tagColor: "#38bdf8",
        visitCount: 14,
      },
      {
        folderId: subFolder3Id,
        id: `bm_supa_${subFolder3Id}`,
        url: "https://supabase.com",
        canonicalUrl: "https://supabase.com",
        title: "Supabase - The Open Source Firebase Alternative",
        domain: "supabase.com",
        description: "Build production apps with Postgres database, Authentication, instant APIs, Realtime, Storage and Vectors.",
        iconUrl: "https://supabase.com/favicon.ico",
        tags: ["backend", "database", "sql"],
        createdAt: now + 10,
        tagColor: "#38bdf8",
        visitCount: 9,
      },
    ];

    for (const b of starterItems) {
      insertBm.run(
        b.id,
        userId,
        b.folderId,
        b.url,
        b.canonicalUrl,
        b.title,
        b.description,
        b.iconUrl,
        b.domain,
        b.createdAt,
        `${b.title} ${b.description} ${b.domain}`.toLowerCase()
      );
      if (b.visitCount !== 1) {
        sqlite.prepare(`UPDATE bookmarks SET visit_count = ? WHERE id = ?`).run(b.visitCount, b.id);
      }
      for (const tName of b.tags) {
        const existingTag = sqlite
          .prepare(`SELECT id FROM tags WHERE user_id = ? AND name = ?`)
          .get(userId, tName) as { id: string } | undefined;
        const tagId = existingTag?.id || `tag_${tName}_${prefix}`;
        if (!existingTag) {
          sqlite
            .prepare(`INSERT OR IGNORE INTO tags (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)`)
            .run(tagId, userId, tName, b.tagColor, now);
        }
        sqlite.prepare(`INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)`).run(b.id, tagId);
      }
    }
  } catch (e) {
    log.warn("ensureUserStarterData notice:", e);
  }
}

export function ensureAdminStarterData(userId: string): void {
  const existingHub = sqlite
    .prepare(`SELECT id FROM folders WHERE user_id = ? AND name = 'Core Engineering Hub'`)
    .get(userId);
  if (!existingHub) {
    seedRichHierarchy(userId);
  }
}

export function getUserCounts(userId: string): { foldersCount: number; bookmarksCount: number } {
  const localFolders = sqlite
    .prepare(`SELECT COUNT(*) as c FROM folders WHERE user_id = ?`)
    .get(userId) as { c: number } | undefined;
  const localBms = sqlite
    .prepare(`SELECT COUNT(*) as c FROM bookmarks WHERE user_id = ?`)
    .get(userId) as { c: number } | undefined;
  return {
    foldersCount: localFolders?.c || 0,
    bookmarksCount: localBms?.c || 0,
  };
}

export function deleteUserAccount(userId: string): boolean {
  if (!userId || userId === DEFAULT_USER_ID) return false;
  const runDelete = sqlite.transaction(() => {
    sqlite.prepare(`DELETE FROM shares WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM smart_collections WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM recycle_bin WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM deleted_bookmarks WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM deleted_folders WHERE user_id = ?`).run(userId);
    sqlite
      .prepare(
        `DELETE FROM feedback_replies WHERE user_id = ? OR feedback_id IN (SELECT id FROM feedbacks WHERE user_id = ?)`
      )
      .run(userId, userId);
    sqlite.prepare(`DELETE FROM feedbacks WHERE user_id = ?`).run(userId);
    sqlite
      .prepare(
        `DELETE FROM bookmark_tags WHERE bookmark_id IN (SELECT id FROM bookmarks WHERE user_id = ?) OR tag_id IN (SELECT id FROM tags WHERE user_id = ?)`
      )
      .run(userId, userId);
    sqlite.prepare(`DELETE FROM tags WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM bookmarks WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM folders WHERE user_id = ?`).run(userId);
    sqlite.prepare(`DELETE FROM users WHERE id = ?`).run(userId);
    return true;
  });
  return runDelete();
}
