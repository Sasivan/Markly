import { sqlite } from "../client";
import { log } from "@/server/log";
import type { Bookmark, BookmarkWithDetails, Folder, Tag } from "../schema";
import type { RecycleBinEntry } from "../types";

interface RecycleBinSqlRow {
  id: string;
  user_id: string;
  item_type: "bookmark" | "folder";
  item_id: string;
  title: string;
  original_folder_id: string | null;
  original_folder_name?: string | null;
  icon: string | null;
  color: string | null;
  item_data: string;
  deleted_at: number;
  retention_days: number | null;
}

interface FolderRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  icon: string;
  color: string;
  position: number;
  created_at: number;
  updated_at: number;
}

interface BookmarkSqlRow {
  id: string;
  user_id: string;
  folder_id: string | null;
  url: string;
  canonical_url: string;
  title: string;
  description: string | null;
  icon_url: string | null;
  image_url: string | null;
  domain: string;
  is_favorite: number;
  is_archived: number;
  status: string;
  visit_count: number;
  last_visited_at: number | null;
  last_clicked_at?: number | null;
  created_at: number;
  search_text: string | null;
  notes?: string | null;
  cached_content?: string | null;
  folder_name?: string | null;
}

export function getRecycleBinRetentionDays(userId?: string): number {
  try {
    if (userId) {
      const userRow = sqlite
        .prepare(`SELECT value FROM app_settings WHERE key = ?`)
        .get(`recycle_bin_retention_days_${userId}`) as { value: string } | undefined;
      if (userRow?.value !== undefined) {
        const parsed = parseInt(userRow.value, 10);
        if ([0, 1, 7, 15, 30].includes(parsed)) return parsed;
      }
    }
    const row = sqlite
      .prepare(`SELECT value FROM app_settings WHERE key = 'recycle_bin_retention_days'`)
      .get() as { value: string } | undefined;
    if (row?.value !== undefined) {
      const parsed = parseInt(row.value, 10);
      if ([0, 1, 7, 15, 30].includes(parsed)) return parsed;
    }
  } catch {}
  return 30;
}

export function setRecycleBinRetentionDays(days: number, userId?: string): void {
  const validDays = [0, 1, 7, 15, 30].includes(days) ? days : 30;
  try {
    sqlite
      .prepare(`
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('recycle_bin_retention_days', ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `)
      .run(String(validDays), Date.now());

    if (userId) {
      sqlite
        .prepare(`
          INSERT INTO app_settings (key, value, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        `)
        .run(`recycle_bin_retention_days_${userId}`, String(validDays), Date.now());

      sqlite.prepare(`UPDATE recycle_bin SET retention_days = ? WHERE user_id = ?`).run(validDays, userId);
    } else {
      sqlite.prepare(`UPDATE recycle_bin SET retention_days = ?`).run(validDays);
    }
  } catch (e) {
    log.warn("Failed to update recycle bin retention:", e);
  }
}

export async function getRecycleBinItems(userId: string): Promise<RecycleBinEntry[]> {
  try {
    const retentionDays = getRecycleBinRetentionDays(userId);
    if (retentionDays > 0) {
      const retentionMs = retentionDays * 24 * 60 * 60 * 1000;
      const cutoff = Date.now() - retentionMs;
      sqlite.prepare(`DELETE FROM recycle_bin WHERE user_id = ? AND deleted_at < ?`).run(userId, cutoff);
    }

    const rows = sqlite
      .prepare(`SELECT * FROM recycle_bin WHERE user_id = ? ORDER BY deleted_at DESC`)
      .all(userId) as RecycleBinSqlRow[];

    const now = Date.now();
    return rows.map((r) => {
      let expiresInDays = 9999;
      let expiresInHours = 99999;
      if (retentionDays > 0) {
        const itemRetentionMs = retentionDays * 24 * 60 * 60 * 1000;
        const expiresAt = r.deleted_at + itemRetentionMs;
        const remainingMs = Math.max(0, expiresAt - now);
        expiresInDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
        expiresInHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
      }

      return {
        id: r.id,
        userId: r.user_id,
        itemType: r.item_type,
        itemId: r.item_id,
        title: r.title,
        originalFolderId: r.original_folder_id,
        originalFolderName: r.original_folder_name ?? null,
        icon: r.icon,
        color: r.color,
        itemData: r.item_data,
        deletedAt: r.deleted_at,
        retentionDays,
        expiresInDays,
        expiresInHours,
      };
    });
  } catch (e) {
    log.error("getRecycleBinItems error:", e);
    return [];
  }
}

function getRestoredFolderById(id: string, userId: string): Folder | null {
  const r = sqlite
    .prepare(`SELECT * FROM folders WHERE id = ? AND user_id = ? AND id NOT IN (SELECT id FROM deleted_folders)`)
    .get(id, userId) as FolderRow | undefined;
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    parentId: r.parent_id ?? null,
    name: r.name,
    icon: r.icon,
    color: r.color,
    position: r.position,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function getRestoredBookmarkById(bookmarkId: string, userId: string): BookmarkWithDetails | undefined {
  const r = sqlite
    .prepare(`
      SELECT b.id, b.user_id, b.folder_id, b.url, b.canonical_url, b.title, b.description,
             b.icon_url, b.image_url, b.domain, b.is_favorite, b.is_archived, b.status,
             b.visit_count, b.last_visited_at, b.last_clicked_at, b.created_at, b.search_text,
             b.notes, b.cached_content, f.name as folder_name
      FROM bookmarks b
      LEFT JOIN folders f ON b.folder_id = f.id
      WHERE b.id = ? AND b.user_id = ?
    `)
    .get(bookmarkId, userId) as BookmarkSqlRow | undefined;
  if (!r) return undefined;

  const tagRows = sqlite
    .prepare(`
      SELECT t.id, t.user_id, t.name, t.color, t.created_at
      FROM bookmark_tags bt
      JOIN tags t ON bt.tag_id = t.id
      WHERE bt.bookmark_id = ? AND t.user_id = ?
    `)
    .all(bookmarkId, userId) as Array<{
      id: string;
      user_id: string;
      name: string;
      color: string;
      created_at: number;
    }>;

  const mappedTags: Tag[] = tagRows.map((tr) => ({
    id: tr.id,
    userId: tr.user_id,
    name: tr.name,
    color: tr.color,
    createdAt: tr.created_at,
  }));

  return {
    id: r.id,
    userId: r.user_id,
    folderId: r.folder_id,
    url: r.url,
    canonicalUrl: r.canonical_url,
    title: r.title,
    description: r.description,
    iconUrl: r.icon_url,
    imageUrl: r.image_url,
    domain: r.domain,
    isFavorite: Boolean(r.is_favorite),
    isArchived: Boolean(r.is_archived),
    status: r.status as "alive" | "dead" | "pending",
    visitCount: r.visit_count || 0,
    lastVisitedAt: r.last_visited_at,
    lastClickedAt: r.last_clicked_at ?? r.last_visited_at ?? null,
    createdAt: r.created_at,
    searchText: r.search_text,
    notes: r.notes || null,
    cachedContent: r.cached_content || null,
    folderName: r.folder_name || (r.folder_id ? "Unknown Folder" : "Unsorted"),
    tags: mappedTags,
  };
}

interface StoredFolderRestorePayload {
  id: string;
  parentId?: string | null;
  name: string;
  icon?: string;
  color?: string;
  position?: number;
  createdAt?: number;
  bookmarks?: Array<Record<string, unknown>>;
}

interface StoredBookmarkRestorePayload {
  id: string;
  folderId?: string | null;
  url: string;
  canonicalUrl?: string;
  title: string;
  description?: string | null;
  iconUrl?: string | null;
  imageUrl?: string | null;
  domain: string;
  isFavorite?: boolean;
  isArchived?: boolean;
  visitCount?: number;
  lastVisitedAt?: number | null;
  lastClickedAt?: number | null;
  createdAt?: number;
  searchText?: string | null;
  tags?: Array<{ id: string; name: string; color?: string }>;
}

export async function restoreRecycleBinItem(id: string, userId: string) {
  const runRestore = sqlite.transaction(() => {
    const item = sqlite
      .prepare(`SELECT * FROM recycle_bin WHERE (id = ? OR item_id = ?) AND user_id = ?`)
      .get(id, id, userId) as RecycleBinSqlRow | undefined;
    if (!item) return { success: false, error: "Item not found in Recycle Bin" };

    if (item.item_type === "folder") {
      const data = JSON.parse(item.item_data) as StoredFolderRestorePayload;
      let parentId = data.parentId || null;
      if (parentId) {
        const parentExists = sqlite
          .prepare(`SELECT id FROM folders WHERE id = ? AND user_id = ?`)
          .get(parentId, userId);
        if (!parentExists) parentId = null;
      }

      sqlite
        .prepare(`
          INSERT OR REPLACE INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          data.id,
          userId,
          parentId,
          data.name,
          data.icon || "folder",
          data.color || "gray",
          data.position || 0,
          data.createdAt || Date.now(),
          Date.now()
        );

      if (Array.isArray(data.bookmarks)) {
        for (const b of data.bookmarks) {
          try {
            const bId = String(b.id);
            const bUrl = String(b.url);
            sqlite
              .prepare(`
                INSERT OR REPLACE INTO bookmarks (id, user_id, folder_id, url, canonical_url, title, description, icon_url, image_url, domain, is_favorite, is_archived, status, visit_count, last_visited_at, last_clicked_at, created_at, search_text)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `)
              .run(
                bId,
                userId,
                data.id,
                bUrl,
                (b.canonical_url || b.canonicalUrl || bUrl) as string,
                String(b.title || ""),
                (b.description as string | null) || null,
                (b.icon_url || b.iconUrl || null) as string | null,
                (b.image_url || b.imageUrl || null) as string | null,
                String(b.domain || ""),
                b.is_favorite || b.isFavorite ? 1 : 0,
                b.is_archived || b.isArchived ? 1 : 0,
                "alive",
                Number(b.visit_count || b.visitCount || 0),
                (b.last_visited_at || b.lastVisitedAt || null) as number | null,
                (b.last_clicked_at || b.lastClickedAt || null) as number | null,
                Number(b.created_at || b.createdAt || Date.now()),
                (b.search_text || b.searchText || null) as string | null
              );
            sqlite.prepare(`DELETE FROM deleted_bookmarks WHERE id = ? AND user_id = ?`).run(bId, userId);
            sqlite
              .prepare(`DELETE FROM recycle_bin WHERE item_id = ? AND item_type = 'bookmark' AND user_id = ?`)
              .run(bId, userId);
          } catch (bmRestoreErr) {
            log.warn("Restore folder child bookmark error:", bmRestoreErr);
          }
        }
      }

      sqlite.prepare(`DELETE FROM deleted_folders WHERE id = ? AND user_id = ?`).run(data.id, userId);
      sqlite.prepare(`DELETE FROM recycle_bin WHERE id = ? AND user_id = ?`).run(id, userId);

      const restored = getRestoredFolderById(data.id, userId);
      return { success: true, item: restored ?? undefined, type: "folder" as const };
    }

    const data = JSON.parse(item.item_data) as StoredBookmarkRestorePayload;
    let folderId = data.folderId || null;
    if (folderId) {
      const folderExists = sqlite
        .prepare(`SELECT id FROM folders WHERE id = ? AND user_id = ?`)
        .get(folderId, userId);
      if (!folderExists) folderId = null;
    }

    sqlite
      .prepare(`
        INSERT OR REPLACE INTO bookmarks (id, user_id, folder_id, url, canonical_url, title, description, icon_url, image_url, domain, is_favorite, is_archived, status, visit_count, last_visited_at, last_clicked_at, created_at, search_text)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        data.id,
        userId,
        folderId,
        data.url,
        data.canonicalUrl || data.url,
        data.title,
        data.description || null,
        data.iconUrl || null,
        data.imageUrl || null,
        data.domain,
        data.isFavorite ? 1 : 0,
        data.isArchived ? 1 : 0,
        "alive",
        data.visitCount || 0,
        data.lastVisitedAt || null,
        data.lastClickedAt || null,
        data.createdAt || Date.now(),
        data.searchText || null
      );

    if (Array.isArray(data.tags)) {
      for (const t of data.tags) {
        sqlite
          .prepare(`INSERT OR IGNORE INTO tags (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)`)
          .run(t.id, userId, t.name, t.color || "#3b82f6", Date.now());
        sqlite
          .prepare(`INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)`)
          .run(data.id, t.id);
      }
    }

    sqlite.prepare(`DELETE FROM deleted_bookmarks WHERE id = ? AND user_id = ?`).run(data.id, userId);
    sqlite.prepare(`DELETE FROM recycle_bin WHERE id = ? AND user_id = ?`).run(id, userId);

    const restored = getRestoredBookmarkById(data.id, userId);
    return { success: true, item: restored, type: "bookmark" as const };
  });

  return runRestore();
}

export async function permanentlyDeleteRecycleBinItem(id: string, userId: string): Promise<boolean> {
  const runPermDelete = sqlite.transaction(() => {
    const item = sqlite
      .prepare(`SELECT * FROM recycle_bin WHERE (id = ? OR item_id = ?) AND user_id = ?`)
      .get(id, id, userId) as RecycleBinSqlRow | undefined;
    if (!item) return false;

    const isFolder = item.item_type === "folder";
    const rawId = item.item_id || id.replace(/^rb_(bm|fld)_/, "");

    if (isFolder) {
      sqlite
        .prepare(`INSERT OR REPLACE INTO deleted_folders (id, user_id, deleted_at) VALUES (?, ?, ?)`)
        .run(rawId, userId, Date.now());
      sqlite
        .prepare(`DELETE FROM recycle_bin WHERE (original_folder_id = ? OR id = ? OR item_id = ?) AND user_id = ?`)
        .run(rawId, id, rawId, userId);
    } else {
      sqlite
        .prepare(`INSERT OR REPLACE INTO deleted_bookmarks (id, user_id, deleted_at) VALUES (?, ?, ?)`)
        .run(rawId, userId, Date.now());
      sqlite
        .prepare(`DELETE FROM recycle_bin WHERE (id = ? OR item_id = ?) AND user_id = ?`)
        .run(id, rawId, userId);
    }

    return true;
  });

  return runPermDelete();
}

export async function emptyRecycleBin(userId: string): Promise<void> {
  const runEmpty = sqlite.transaction(() => {
    const items = sqlite
      .prepare(`SELECT item_type, item_id, user_id FROM recycle_bin WHERE user_id = ?`)
      .all(userId) as Array<{ item_type: string; item_id: string; user_id: string }>;
    for (const item of items) {
      if (item.item_type === "folder") {
        sqlite
          .prepare(`INSERT OR REPLACE INTO deleted_folders (id, user_id, deleted_at) VALUES (?, ?, ?)`)
          .run(item.item_id, item.user_id, Date.now());
      } else {
        sqlite
          .prepare(`INSERT OR REPLACE INTO deleted_bookmarks (id, user_id, deleted_at) VALUES (?, ?, ?)`)
          .run(item.item_id, item.user_id, Date.now());
      }
    }
    sqlite.prepare(`DELETE FROM recycle_bin WHERE user_id = ?`).run(userId);
  });
  runEmpty();
}
