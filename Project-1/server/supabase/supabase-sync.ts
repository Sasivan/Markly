import type { SupabaseClient } from "@supabase/supabase-js";
import { sqlite } from "@/server/db/client";
import { log } from "@/server/log";
import type {
  BookmarkSyncPayload,
  BookmarkTagSyncPayload,
  FolderSyncPayload,
  SqliteBookmarkRow,
  SqliteBookmarkTagRow,
  SqliteFolderRow,
  SqliteTagRow,
} from "./supabase-sync-types";

export type { BookmarkSyncPayload, BookmarkTagSyncPayload, FolderSyncPayload };

export async function provisionSupabaseSchema(client: SupabaseClient): Promise<{ success: boolean; error?: string }> {
  const ddl = `
    CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'usr_default',
      parent_id TEXT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '📁',
      color TEXT NOT NULL DEFAULT 'gray',
      position INTEGER NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'usr_default',
      folder_id TEXT,
      url TEXT NOT NULL,
      canonical_url TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      icon_url TEXT,
      image_url TEXT,
      domain TEXT NOT NULL,
      is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
      is_archived BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'alive',
      visit_count INTEGER NOT NULL DEFAULT 0,
      last_visited_at BIGINT,
      last_clicked_at BIGINT,
      created_at BIGINT NOT NULL,
      search_text TEXT
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'usr_default',
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#3b82f6',
      created_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookmark_tags (
      bookmark_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      PRIMARY KEY (bookmark_id, tag_id)
    );

    CREATE INDEX IF NOT EXISTS idx_folders_parent ON folders(parent_id);
    CREATE INDEX IF NOT EXISTS idx_bookmarks_folder ON bookmarks(folder_id);
    CREATE INDEX IF NOT EXISTS idx_bookmarks_domain ON bookmarks(domain);
  `;

  try {
    const { error: rpcErr } = await client.rpc("exec_sql", { sql: ddl });
    if (!rpcErr) return { success: true };

    const { error: fErr } = await client.from("folders").select("id").limit(1);
    if (!fErr) return { success: true };

    return {
      success: false,
      error: "Tables do not exist yet. Please run the SQL schema script in your Supabase SQL Editor, or enable the exec_sql function.",
    };
  } catch (e: unknown) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to provision schema" };
  }
}

export async function syncAllLocalToSupabase(client: SupabaseClient | null): Promise<{
  success: boolean;
  syncedFolders: number;
  syncedBookmarks: number;
  syncedTags: number;
  error?: string;
}> {
  if (!client) {
    return { success: false, syncedFolders: 0, syncedBookmarks: 0, syncedTags: 0, error: "Not connected to Supabase" };
  }

  try {
    const { error: probeErr } = await client.from("folders").select("id").limit(1);
    if (probeErr && (probeErr.code === "PGRST205" || probeErr.message?.includes("schema cache"))) {
      return {
        success: false,
        syncedFolders: 0,
        syncedBookmarks: 0,
        syncedTags: 0,
        error: "Tables do not exist in Supabase yet. Please execute the provided SQL script in your Supabase SQL Editor first, then click Sync.",
      };
    }

    const folders = sqlite.prepare(`SELECT * FROM folders WHERE id NOT IN (SELECT id FROM deleted_folders)`).all() as SqliteFolderRow[];
    const bookmarks = sqlite.prepare(`SELECT * FROM bookmarks WHERE id NOT IN (SELECT id FROM deleted_bookmarks)`).all() as SqliteBookmarkRow[];
    const tags = sqlite.prepare(`SELECT * FROM tags`).all() as SqliteTagRow[];
    const bookmarkTags = sqlite.prepare(`SELECT * FROM bookmark_tags`).all() as SqliteBookmarkTagRow[];

    try {
      const tombstonedBms = sqlite.prepare(`SELECT id FROM deleted_bookmarks`).all() as { id: string }[];
      if (tombstonedBms.length > 0) {
        await client.from("bookmarks").delete().in("id", tombstonedBms.map((t) => t.id));
      }
      const tombstonedFlds = sqlite.prepare(`SELECT id FROM deleted_folders`).all() as { id: string }[];
      if (tombstonedFlds.length > 0) {
        await client.from("folders").delete().in("id", tombstonedFlds.map((t) => t.id));
      }
    } catch (e) {
      log.warn("Supabase tombstone purge warning", { error: e });
    }

    if (folders.length > 0) {
      const { error: fErr } = await client.from("folders").upsert(folders, { onConflict: "id" });
      if (fErr) {
        return {
          success: false,
          syncedFolders: 0,
          syncedBookmarks: 0,
          syncedTags: 0,
          error: `Folder sync warning: ${fErr.message}`,
        };
      }
    }

    if (bookmarks.length > 0) {
      const bookmarkRows = bookmarks.map((b) => ({
        ...b,
        is_favorite: Boolean(b.is_favorite),
        is_archived: Boolean(b.is_archived),
      }));
      const { error: bErr } = await client.from("bookmarks").upsert(bookmarkRows, { onConflict: "id" });
      if (bErr) {
        return {
          success: false,
          syncedFolders: folders.length,
          syncedBookmarks: 0,
          syncedTags: 0,
          error: `Bookmark sync warning: ${bErr.message}`,
        };
      }
    }

    if (tags.length > 0) {
      await client.from("tags").upsert(tags, { onConflict: "id" });
    }
    if (bookmarkTags.length > 0) {
      await client.from("bookmark_tags").upsert(bookmarkTags, { onConflict: "bookmark_id,tag_id" });
    }

    return {
      success: true,
      syncedFolders: folders.length,
      syncedBookmarks: bookmarks.length,
      syncedTags: tags.length,
    };
  } catch (err: unknown) {
    return {
      success: false,
      syncedFolders: 0,
      syncedBookmarks: 0,
      syncedTags: 0,
      error: err instanceof Error ? err.message : "Sync failed",
    };
  }
}

export async function syncSingleFolder(
  client: SupabaseClient | null,
  folder: FolderSyncPayload,
  operation: "upsert" | "delete",
  options?: { mode?: "move_up" | "delete_all"; newParentId?: string | null }
) {
  if (!client) return;

  try {
    if (operation === "delete") {
      const mode = options?.mode || "move_up";
      const newParentId = options?.newParentId || null;

      if (mode === "move_up") {
        try {
          await client.from("folders").update({ parent_id: newParentId }).eq("parent_id", folder.id);
          await client.from("bookmarks").update({ folder_id: newParentId }).eq("folder_id", folder.id);
        } catch (fkErr) {
          log.warn("Supabase reparent before folder delete warning", { error: fkErr });
        }
      } else {
        try {
          await client.from("bookmarks").delete().eq("folder_id", folder.id);
          await client.from("folders").delete().eq("parent_id", folder.id);
        } catch (cascadeErr) {
          log.warn("Supabase cascade delete before folder delete warning", { error: cascadeErr });
        }
      }

      const res = await client.from("folders").delete().eq("id", folder.id);
      if (res.error) {
        log.warn("Supabase syncFolder delete notice", { message: res.error.message });
      }
    } else {
      await client.from("folders").upsert({
        id: folder.id,
        user_id: folder.userId || folder.user_id || "usr_default",
        parent_id: folder.parentId || folder.parent_id || null,
        name: folder.name,
        icon: folder.icon || "📁",
        color: folder.color || "gray",
        position: folder.position || 0,
        created_at: folder.createdAt || folder.created_at || Date.now(),
        updated_at: Date.now(),
      });
    }
  } catch (e) {
    log.error("Supabase syncFolder error", { error: e });
  }
}

export async function syncSingleBookmark(
  client: SupabaseClient | null,
  bookmark: BookmarkSyncPayload,
  operation: "upsert" | "delete"
) {
  if (!client) return;

  try {
    if (operation === "delete") {
      await client.from("bookmarks").delete().eq("id", bookmark.id);
    } else {
      await client.from("bookmarks").upsert({
        id: bookmark.id,
        user_id: bookmark.userId || bookmark.user_id || "usr_default",
        folder_id: bookmark.folderId || bookmark.folder_id || null,
        url: bookmark.url,
        canonical_url: bookmark.canonicalUrl || bookmark.canonical_url || bookmark.url,
        title: bookmark.title,
        description: bookmark.description || null,
        icon_url: bookmark.iconUrl || bookmark.icon_url || null,
        image_url: bookmark.imageUrl || bookmark.image_url || null,
        domain: bookmark.domain,
        is_favorite: Boolean(bookmark.isFavorite ?? bookmark.is_favorite),
        is_archived: Boolean(bookmark.isArchived ?? bookmark.is_archived),
        status: bookmark.status || "alive",
        visit_count: bookmark.visitCount ?? bookmark.visit_count ?? 0,
        last_visited_at: bookmark.lastVisitedAt || bookmark.last_visited_at || null,
        last_clicked_at: bookmark.lastClickedAt || bookmark.last_clicked_at || null,
        created_at: bookmark.createdAt || bookmark.created_at || Date.now(),
        search_text: bookmark.searchText || bookmark.search_text || null,
      });

      if (Array.isArray(bookmark.tags) && bookmark.tags.length > 0) {
        const uId = bookmark.userId || bookmark.user_id || "usr_default";
        for (const t of bookmark.tags) {
          try {
            await client.from("tags").upsert({
              id: t.id,
              user_id: uId,
              name: t.name,
              color: t.color || "#3b82f6",
              created_at: t.createdAt || t.created_at || Date.now(),
            });
            await client.from("bookmark_tags").upsert({
              bookmark_id: bookmark.id,
              tag_id: t.id,
            });
          } catch {}
        }
      }
    }
  } catch (e) {
    log.error("Supabase syncBookmark error", { error: e });
  }
}

export async function syncRemoteUserDownToLocal(
  client: SupabaseClient | null,
  userId: string
): Promise<{ success: boolean; foldersCount: number; bookmarksCount: number; error?: string }> {
  if (!userId || userId === "usr_default_markly") {
    return { success: true, foldersCount: 0, bookmarksCount: 0 };
  }
  if (!client) {
    return { success: false, foldersCount: 0, bookmarksCount: 0, error: "No Supabase client" };
  }

  try {
    try {
      sqlite
        .prepare(`
          INSERT INTO users (id, email, display_name, avatar_url, created_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING
        `)
        .run(
          userId,
          `${userId}@markly.app`,
          "Markly User",
          `https://api.dicebear.com/7.x/bottts/svg?seed=${userId}`,
          Date.now()
        );
    } catch {}

    const tombstonedFolders = sqlite.prepare(`SELECT id FROM deleted_folders`).all() as { id: string }[];
    const tombstoneFolderSet = new Set(tombstonedFolders.map((t) => t.id));
    const tombstonedBookmarks = sqlite.prepare(`SELECT id FROM deleted_bookmarks`).all() as { id: string }[];
    const tombstoneBmSet = new Set(tombstonedBookmarks.map((t) => t.id));

    const [foldersRes, bookmarksRes, tagsRes, bookmarkTagsRes] = await Promise.all([
      client.from("folders").select("*").eq("user_id", userId),
      client.from("bookmarks").select("*").eq("user_id", userId),
      client.from("tags").select("*").eq("user_id", userId),
      client.from("bookmark_tags").select("*"),
    ]);

    const remoteFolders = (foldersRes.data || []) as SqliteFolderRow[];
    const remoteBookmarks = (bookmarksRes.data || []) as SqliteBookmarkRow[];
    const remoteTags = (tagsRes.data || []) as SqliteTagRow[];
    const remoteBookmarkTags = (bookmarkTagsRes?.data || []) as SqliteBookmarkTagRow[];

    let foldersCount = 0;
    let bookmarksCount = 0;

    const runTransaction = sqlite.transaction(() => {
      try {
        sqlite.pragma("foreign_keys = OFF");
      } catch {}

      const validFolderIds = new Set<string>();

      if (remoteFolders.length > 0) {
        const upsertFolder = sqlite.prepare(`
          INSERT INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            parent_id = excluded.parent_id,
            icon = excluded.icon,
            color = excluded.color,
            position = excluded.position,
            updated_at = excluded.updated_at
        `);

        const upsertFolderToRecycleBin = sqlite.prepare(`
          INSERT OR REPLACE INTO recycle_bin (id, user_id, item_type, item_id, title, original_folder_id, icon, color, item_data, deleted_at, retention_days)
          VALUES (?, ?, 'folder', ?, ?, ?, ?, ?, ?, ?, 30)
        `);

        for (const f of remoteFolders) {
          const isTrashFolder = f.parent_id === "__TRASH__" || f.name.startsWith("__TRASH__:");
          if (isTrashFolder) {
            const cleanTitle = f.name.replace(/^__TRASH__:\s*/, "");
            upsertFolderToRecycleBin.run(
              `rb_fld_${f.id}`,
              userId,
              f.id,
              cleanTitle,
              null,
              f.icon || "📁",
              f.color || "gray",
              JSON.stringify({ ...f, name: cleanTitle }),
              f.updated_at || Date.now()
            );
            sqlite.prepare(`DELETE FROM folders WHERE id = ?`).run(f.id);
            continue;
          }

          if (tombstoneFolderSet.has(f.id)) {
            client.from("folders").delete().eq("id", f.id).then(() => {});
            continue;
          }

          validFolderIds.add(f.id);
          foldersCount++;
          upsertFolder.run(
            f.id,
            userId,
            f.parent_id || null,
            f.name,
            f.icon || "📁",
            f.color || "gray",
            f.position || 0,
            f.created_at || Date.now(),
            f.updated_at || Date.now()
          );
        }

        const activeRemoteFolderIds = new Set(
          remoteFolders
            .filter((f) => f.parent_id !== "__TRASH__" && !f.name.startsWith("__TRASH__:") && !tombstoneFolderSet.has(f.id))
            .map((f) => f.id)
        );
        const localFolders = sqlite.prepare(`SELECT id FROM folders WHERE user_id = ?`).all(userId) as { id: string }[];
        for (const lf of localFolders) {
          if (!activeRemoteFolderIds.has(lf.id)) {
            sqlite.prepare(`DELETE FROM folders WHERE id = ?`).run(lf.id);
          }
        }
      }

      if (remoteBookmarks.length > 0) {
        const upsertBm = sqlite.prepare(`
          INSERT INTO bookmarks (id, user_id, folder_id, url, canonical_url, title, description, icon_url, image_url, domain, is_favorite, is_archived, status, visit_count, last_visited_at, last_clicked_at, created_at, search_text)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            url = excluded.url,
            folder_id = excluded.folder_id,
            canonical_url = excluded.canonical_url,
            description = excluded.description,
            icon_url = excluded.icon_url,
            image_url = excluded.image_url,
            domain = excluded.domain,
            is_favorite = excluded.is_favorite,
            is_archived = excluded.is_archived,
            status = excluded.status,
            visit_count = excluded.visit_count,
            last_visited_at = excluded.last_visited_at,
            last_clicked_at = excluded.last_clicked_at
        `);

        const upsertBmToRecycleBin = sqlite.prepare(`
          INSERT OR REPLACE INTO recycle_bin (id, user_id, item_type, item_id, title, original_folder_id, icon, color, item_data, deleted_at, retention_days)
          VALUES (?, ?, 'bookmark', ?, ?, ?, ?, ?, ?, ?, 30)
        `);

        for (const b of remoteBookmarks) {
          if (b.status === "trash") {
            upsertBmToRecycleBin.run(
              `rb_bm_${b.id}`,
              userId,
              b.id,
              b.title || "Untitled",
              b.folder_id,
              b.icon_url,
              null,
              JSON.stringify(b),
              b.last_clicked_at || b.created_at || Date.now()
            );
            sqlite.prepare(`DELETE FROM bookmarks WHERE id = ?`).run(b.id);
            continue;
          }

          if (tombstoneBmSet.has(b.id)) {
            client.from("bookmarks").delete().eq("id", b.id).then(() => {});
            continue;
          }

          const folderId = b.folder_id && validFolderIds.has(b.folder_id) ? b.folder_id : null;
          bookmarksCount++;
          upsertBm.run(
            b.id,
            userId,
            folderId,
            b.url,
            b.canonical_url || b.url,
            b.title || "Untitled",
            b.description || null,
            b.icon_url || null,
            b.image_url || null,
            b.domain || "example.com",
            b.is_favorite ? 1 : 0,
            b.is_archived ? 1 : 0,
            b.status || "alive",
            b.visit_count || 0,
            b.last_visited_at || null,
            b.last_clicked_at || null,
            b.created_at || Date.now(),
            b.search_text || null
          );
        }

        const activeRemoteBmIds = new Set(
          remoteBookmarks.filter((b) => b.status !== "trash" && !tombstoneBmSet.has(b.id)).map((b) => b.id)
        );
        const localBms = sqlite.prepare(`SELECT id FROM bookmarks WHERE user_id = ?`).all(userId) as { id: string }[];
        for (const lbm of localBms) {
          if (!activeRemoteBmIds.has(lbm.id)) {
            sqlite.prepare(`DELETE FROM bookmarks WHERE id = ?`).run(lbm.id);
          }
        }
      }

      if (remoteTags.length > 0) {
        const upsertTag = sqlite.prepare(`
          INSERT INTO tags (id, user_id, name, color, created_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET name = excluded.name, color = excluded.color
        `);
        for (const t of remoteTags) {
          try {
            upsertTag.run(t.id, userId, t.name, t.color || "#3b82f6", t.created_at || Date.now());
          } catch {}
        }
      }

      if (remoteBookmarkTags.length > 0) {
        const insertBmTag = sqlite.prepare(`INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)`);
        for (const bt of remoteBookmarkTags) {
          try {
            insertBmTag.run(bt.bookmark_id, bt.tag_id);
          } catch {}
        }
      }
    });

    runTransaction();
    return { success: true, foldersCount, bookmarksCount };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : undefined;
    log.warn("syncRemoteUserToLocal warning", { message });
    return { success: false, foldersCount: 0, bookmarksCount: 0, error: message };
  } finally {
    try {
      sqlite.pragma("foreign_keys = ON");
    } catch {}
  }
}
