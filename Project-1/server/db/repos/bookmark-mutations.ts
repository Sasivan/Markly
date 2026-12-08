import { db, sqlite } from "../client";
import { bookmarks, bookmarkTags, tags, type BookmarkWithDetails } from "../schema";
import { and, eq } from "drizzle-orm";
import { normalizeUrl } from "@/server/scraper/url";
import { log } from "@/server/log";
import { getRecycleBinRetentionDays } from "./recycle-bin";
import { createFolder, getAllFolders, getFolderById } from "./folders";
import type { ImportBatchBookmarkItem, ImportBatchResult } from "../types";
import { findDuplicate, getBookmarkById, type BookmarkSqlRow } from "./bookmark-queries";

export function attachTagsToBookmark(bookmarkId: string, tagNames: string[], userId: string): void {
  const colors = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4"];

  for (let i = 0; i < tagNames.length; i++) {
    const rawName = tagNames[i].trim().toLowerCase();
    if (!rawName) continue;

    let tag = db
      .select()
      .from(tags)
      .where(and(eq(tags.userId, userId), eq(tags.name, rawName)))
      .get();
    if (!tag) {
      const tagId = `tag_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      db.insert(tags)
        .values({
          id: tagId,
          userId,
          name: rawName,
          color: colors[i % colors.length],
          createdAt: Date.now(),
        })
        .run();
      tag = db.select().from(tags).where(eq(tags.id, tagId)).get();
    }

    if (tag) {
      sqlite
        .prepare(`INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)`)
        .run(bookmarkId, tag.id);
    }
  }
}

export function createBookmark(data: {
  url: string;
  canonicalUrl?: string;
  title: string;
  description?: string;
  iconUrl?: string | null;
  imageUrl?: string | null;
  domain: string;
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  status?: "alive" | "dead" | "pending";
  tagNames?: string[];
  notes?: string | null;
  cachedContent?: string | null;
  userId: string;
}): BookmarkWithDetails {
  const userId = data.userId;
  if (!userId) throw new Error("userId is required");
  const id = `bm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();

  let canonicalUrl = data.canonicalUrl;
  if (!canonicalUrl && data.url) {
    try {
      const u = new URL(data.url);
      canonicalUrl = `${u.origin}${u.pathname}`.replace(/\/$/, "");
    } catch {
      canonicalUrl = data.url;
    }
  }
  canonicalUrl = canonicalUrl || data.url;

  const existing = db
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.canonicalUrl, canonicalUrl)))
    .get();
  if (existing) {
    canonicalUrl = `${canonicalUrl}#copy_${Date.now().toString(36)}`;
  }

  const searchText = [
    data.title,
    data.description || "",
    data.notes || "",
    data.domain,
    data.url,
    (data.tagNames || []).join(" "),
  ]
    .join(" ")
    .toLowerCase();

  let validFolderId: string | null = null;
  if (data.folderId && typeof data.folderId === "string") {
    const cleanFid = data.folderId.trim();
    if (cleanFid !== "" && cleanFid !== "null" && cleanFid !== "undefined") {
      const found = sqlite
        .prepare(`SELECT id FROM folders WHERE id = ? AND user_id = ?`)
        .get(cleanFid, userId) as { id: string } | undefined;
      if (found) {
        validFolderId = found.id;
      }
    }
  }

  db.insert(bookmarks)
    .values({
      id,
      userId,
      folderId: validFolderId,
      url: data.url,
      canonicalUrl,
      title: data.title,
      description: data.description || null,
      iconUrl: data.iconUrl || null,
      imageUrl: data.imageUrl || null,
      domain: data.domain,
      isFavorite: Boolean(data.isFavorite),
      isArchived: Boolean(data.isArchived),
      status: data.status || "alive",
      visitCount: 0,
      lastVisitedAt: null,
      lastClickedAt: null,
      createdAt: now,
      searchText,
      notes: data.notes || null,
      cachedContent: data.cachedContent || null,
    })
    .run();

  try {
    sqlite.prepare(`DELETE FROM deleted_bookmarks WHERE id = ?`).run(id);
  } catch {}

  if (data.tagNames && data.tagNames.length > 0) {
    attachTagsToBookmark(id, data.tagNames, userId);
  }

  return getBookmarkById(id, userId)!;
}

export function updateBookmark(
  id: string,
  userId: string,
  updates: Partial<{
    title: string;
    description: string | null;
    url: string;
    domain: string;
    imageUrl: string | null;
    iconUrl: string | null;
    canonicalUrl: string;
    folderId: string | null;
    isFavorite: boolean;
    isArchived: boolean;
    status: "alive" | "dead" | "pending";
    visitCount: number;
    lastVisitedAt: number | null;
    tagNames: string[];
    notes: string | null;
    cachedContent: string | null;
  }>
): BookmarkWithDetails | null {
  const existing = sqlite
    .prepare(`SELECT id FROM bookmarks WHERE id = ? AND user_id = ?`)
    .get(id, userId);
  if (!existing) return null;

  const { tagNames, ...bmUpdates } = updates;

  if (bmUpdates.url) {
    try {
      let fullUrl = bmUpdates.url.trim();
      if (!/^https?:\/\//i.test(fullUrl)) {
        fullUrl = `https://${fullUrl}`;
      }
      bmUpdates.url = fullUrl;
      const u = new URL(fullUrl);
      bmUpdates.domain = u.hostname.replace(/^www\./, "");
      bmUpdates.canonicalUrl = `${u.origin}${u.pathname}`.replace(/\/$/, "");
    } catch {}
  }

  if (bmUpdates.folderId !== undefined) {
    if (bmUpdates.folderId && typeof bmUpdates.folderId === "string") {
      const cleanFid = bmUpdates.folderId.trim();
      if (cleanFid !== "" && cleanFid !== "null" && cleanFid !== "undefined") {
        const found = sqlite
          .prepare(`SELECT id FROM folders WHERE id = ? AND user_id = ?`)
          .get(cleanFid, userId) as { id: string } | undefined;
        bmUpdates.folderId = found ? found.id : null;
      } else {
        bmUpdates.folderId = null;
      }
    } else {
      bmUpdates.folderId = null;
    }
  }

  if (Object.keys(bmUpdates).length > 0) {
    db.update(bookmarks)
      .set(bmUpdates)
      .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)))
      .run();
  }

  if (tagNames !== undefined) {
    db.delete(bookmarkTags).where(eq(bookmarkTags.bookmarkId, id)).run();
    if (tagNames.length > 0) {
      attachTagsToBookmark(id, tagNames, userId);
    }
  }

  const updated = getBookmarkById(id, userId);
  if (updated) {
    const tagStr = (updated.tags || []).map((t) => t.name).join(" ");
    const combinedSearch = [updated.title, updated.url, updated.description || "", tagStr]
      .join(" ")
      .toLowerCase();
    try {
      sqlite.prepare(`UPDATE bookmarks SET search_text = ? WHERE id = ?`).run(combinedSearch, id);
    } catch {}
  }
  return updated || null;
}

export function copyBookmark(
  bookmarkId: string,
  targetFolderId: string | null,
  userId: string,
  customTitle?: string
): BookmarkWithDetails {
  const sourceBm = getBookmarkById(bookmarkId, userId);
  if (!sourceBm) {
    throw new Error("Bookmark not found or unauthorized");
  }

  if (targetFolderId) {
    const targetFolder = getFolderById(targetFolderId, userId);
    if (!targetFolder) {
      throw new Error("Target folder not found");
    }
  }

  return createBookmark({
    userId,
    folderId: targetFolderId,
    url: sourceBm.url,
    title: customTitle?.trim() || sourceBm.title,
    description: sourceBm.description || undefined,
    iconUrl: sourceBm.iconUrl || undefined,
    imageUrl: sourceBm.imageUrl || undefined,
    domain: sourceBm.domain,
    isFavorite: sourceBm.isFavorite,
    status: sourceBm.status,
    tagNames: sourceBm.tags.map((t) => t.name),
  });
}

export function bulkCopyBookmarks(
  bookmarkIds: string[],
  targetFolderId: string | null,
  userId: string
): { copiedCount: number } {
  if (targetFolderId) {
    const targetFolder = getFolderById(targetFolderId, userId);
    if (!targetFolder) {
      throw new Error("Target folder not found");
    }
  }

  const txn = sqlite.transaction(() => {
    let copiedCount = 0;
    for (const id of bookmarkIds) {
      const sourceBm = getBookmarkById(id, userId);
      if (!sourceBm) {
        log.warn(`Skipped copy for missing/unauthorized bookmark ${id}`);
        continue;
      }
      createBookmark({
        userId,
        folderId: targetFolderId,
        url: sourceBm.url,
        title: sourceBm.title,
        description: sourceBm.description || undefined,
        iconUrl: sourceBm.iconUrl || undefined,
        imageUrl: sourceBm.imageUrl || undefined,
        domain: sourceBm.domain,
        isFavorite: sourceBm.isFavorite,
        status: sourceBm.status,
        tagNames: sourceBm.tags.map((t) => t.name),
      });
      copiedCount++;
    }
    return { copiedCount };
  });

  return txn();
}

function archiveBookmarkToRecycleBin(id: string, userId: string): boolean {
  const b = sqlite
    .prepare(`SELECT * FROM bookmarks WHERE id = ? AND user_id = ?`)
    .get(id, userId) as BookmarkSqlRow | undefined;
  if (!b) return false;

  const retentionDays = getRecycleBinRetentionDays(userId);
  const tagRows = sqlite
    .prepare(`
      SELECT t.id, t.name, t.color
      FROM bookmark_tags bt
      JOIN tags t ON bt.tag_id = t.id
      WHERE bt.bookmark_id = ? AND t.user_id = ?
    `)
    .all(id, userId);

  sqlite
    .prepare(`
      INSERT OR REPLACE INTO recycle_bin (id, user_id, item_type, item_id, title, original_folder_id, icon, color, item_data, deleted_at, retention_days)
      VALUES (?, ?, 'bookmark', ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      `rb_bm_${id}`,
      userId,
      id,
      b.title,
      b.folder_id,
      b.icon_url,
      null,
      JSON.stringify({ ...b, tags: tagRows }),
      Date.now(),
      retentionDays
    );

  sqlite.prepare(`DELETE FROM bookmarks WHERE id = ? AND user_id = ?`).run(id, userId);
  return true;
}

export async function deleteBookmark(id: string, userId: string): Promise<boolean> {
  try {
    return sqlite.transaction(() => archiveBookmarkToRecycleBin(id, userId))();
  } catch (e) {
    log.error("deleteBookmark error:", e);
    return false;
  }
}

export async function bulkUpdate(
  ids: string[],
  updates: Partial<{
    folderId: string | null;
    isFavorite: boolean;
    isArchived: boolean;
    status: "alive" | "dead";
  }>,
  userId: string
): Promise<void> {
  if (ids.length === 0) return;
  const placeholders = ids.map(() => "?").join(",");

  const setClauses: string[] = [];
  const params: (string | number | null)[] = [];

  if (updates.folderId !== undefined) {
    setClauses.push("folder_id = ?");
    params.push(updates.folderId);
  }
  if (updates.isFavorite !== undefined) {
    setClauses.push("is_favorite = ?");
    params.push(updates.isFavorite ? 1 : 0);
  }
  if (updates.isArchived !== undefined) {
    setClauses.push("is_archived = ?");
    params.push(updates.isArchived ? 1 : 0);
  }
  if (updates.status !== undefined) {
    setClauses.push("status = ?");
    params.push(updates.status);
  }

  if (setClauses.length === 0) return;
  params.push(...ids, userId);

  const query = `
    UPDATE bookmarks
    SET ${setClauses.join(", ")}
    WHERE id IN (${placeholders}) AND user_id = ?
  `;

  sqlite.transaction(() => {
    sqlite.prepare(query).run(...params);
  })();
}

export async function bulkDelete(ids: string[], userId: string): Promise<void> {
  if (ids.length === 0) return;
  sqlite.transaction(() => {
    for (const id of ids) {
      archiveBookmarkToRecycleBin(id, userId);
    }
  })();
}

export async function recordVisit(bookmarkId: string, userId: string): Promise<boolean> {
  const existing = sqlite
    .prepare(`SELECT id, visit_count FROM bookmarks WHERE id = ? AND user_id = ?`)
    .get(bookmarkId, userId);
  if (!existing) return false;

  const now = Date.now();
  const info = sqlite
    .prepare(
      `UPDATE bookmarks SET visit_count = COALESCE(visit_count, 0) + 1, last_visited_at = ?, last_clicked_at = ? WHERE id = ? AND user_id = ?`
    )
    .run(now, now, bookmarkId, userId);

  return info.changes > 0;
}

export function stashOpenTabs(
  userId: string,
  folderName: string,
  tabs: Array<{ title?: string; url: string }>,
  options?: { color?: string; icon?: string }
) {
  if (!userId || !Array.isArray(tabs) || tabs.length === 0) return null;
  const runStash = sqlite.transaction(() => {
    const folder = createFolder({
      userId,
      name: folderName || `Stashed Tabs (${new Date().toLocaleDateString()})`,
      icon: options?.icon || "Layers",
      color: options?.color || "#3b82f6",
    });

    const created: BookmarkWithDetails[] = [];
    for (const tab of tabs) {
      if (!tab.url) continue;
      let domain = "example.com";
      try {
        domain = new URL(tab.url).hostname.replace(/^www\./, "");
      } catch {}
      const bm = createBookmark({
        userId,
        title: tab.title || domain,
        url: tab.url,
        domain,
        folderId: folder.id,
      });
      created.push(bm);
    }
    return { folder, bookmarksCount: created.length };
  });
  return runStash();
}

export function importBatch(
  userId: string,
  items: ImportBatchBookmarkItem[],
  folderNamesToEnsure: string[] = []
): ImportBatchResult {
  const runImport = sqlite.transaction(() => {
    let importedCount = 0;
    let createdFoldersCount = 0;

    const existingFolders = getAllFolders(userId);
    const folderMap = new Map<string, string>();
    const folderIdSet = new Set<string>();
    for (const f of existingFolders) {
      folderMap.set(f.name.toLowerCase(), f.id);
      folderIdSet.add(f.id);
    }

    for (const fName of folderNamesToEnsure) {
      const key = fName.trim().toLowerCase();
      if (key && !folderMap.has(key)) {
        const newFolder = createFolder({ name: fName.trim(), userId });
        folderMap.set(key, newFolder.id);
        folderIdSet.add(newFolder.id);
        createdFoldersCount++;
      }
    }

    for (const item of items) {
      const normalized = item.canonicalUrl
        ? { url: item.url, canonicalUrl: item.canonicalUrl, domain: item.domain }
        : normalizeUrl(item.url);

      const dup = findDuplicate(normalized.canonicalUrl, userId);
      if (dup) continue;

      let resolvedFolderId: string | null = null;
      if (item.folderId && folderIdSet.has(item.folderId)) {
        resolvedFolderId = item.folderId;
      } else if (item.folderName) {
        const key = item.folderName.trim().toLowerCase();
        if (key) {
          if (folderMap.has(key)) {
            resolvedFolderId = folderMap.get(key) || null;
          } else {
            const createdFolder = createFolder({ name: item.folderName.trim(), userId });
            folderMap.set(key, createdFolder.id);
            folderIdSet.add(createdFolder.id);
            resolvedFolderId = createdFolder.id;
            createdFoldersCount++;
          }
        }
      }

      createBookmark({
        url: normalized.url,
        canonicalUrl: normalized.canonicalUrl,
        title: item.title || normalized.domain,
        description: item.description,
        domain: normalized.domain,
        iconUrl: item.iconUrl ?? undefined,
        folderId: resolvedFolderId,
        isFavorite: Boolean(item.isFavorite),
        tagNames: item.tagNames || [],
        userId,
      });
      importedCount++;
    }

    return { importedCount, createdFoldersCount };
  });

  return runImport();
}
