import { db, sqlite } from "../client";
import { bookmarks, folders, tags, type Bookmark, type BookmarkWithDetails, type Tag } from "../schema";
import { and, asc, eq } from "drizzle-orm";
import { decodeBookmarkCursor, encodeBookmarkCursor } from "../analytics-helpers";
import { log } from "@/server/log";
import { getDescendantFolderIds } from "./folders";

export interface BookmarkSqlRow {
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
  folder_name: string | null;
}

export interface BookmarksQueryOptions {
  userId: string;
  folderId?: string | null;
  includeSubfolders?: boolean;
  includeArchived?: boolean;
  view?: "all" | "favorites" | "recent" | "unsorted" | "archive" | "trash";
  domain?: string;
  status?: "alive" | "dead" | "pending";
  tag?: string;
  search?: string;
}

export function findDuplicate(
  canonicalUrl: string,
  userId: string
): (Bookmark & { folderName?: string }) | null {
  const item = db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.canonicalUrl, canonicalUrl)))
    .get();
  if (!item) return null;

  let folderName = "Unsorted";
  if (item.folderId) {
    const folder = db
      .select()
      .from(folders)
      .where(and(eq(folders.id, item.folderId), eq(folders.userId, userId)))
      .get();
    if (folder) folderName = folder.name;
  }

  return { ...item, folderName };
}

export function buildBookmarksWhereClause(options: BookmarksQueryOptions): {
  whereSql: string;
  params: (string | number)[];
} {
  const userId = options.userId;
  if (!userId) throw new Error("userId is required");

  let whereSql = `
    WHERE b.user_id = ?
      AND (b.status IS NULL OR b.status != 'trash')
      AND b.id NOT IN (SELECT id FROM deleted_bookmarks)
  `;

  const params: (string | number)[] = [userId];

  if (options.view === "favorites") {
    whereSql += ` AND b.is_favorite = 1 AND b.is_archived = 0`;
  } else if (options.view === "recent") {
    whereSql += ` AND b.is_archived = 0`;
  } else if (options.view === "unsorted") {
    whereSql += ` AND (b.folder_id IS NULL OR b.folder_id = '' OR b.folder_id = '__UNSORTED__' OR b.folder_id LIKE 'fld_unsorted_%') AND b.is_archived = 0`;
  } else if (options.view === "archive") {
    whereSql += ` AND b.is_archived = 1`;
  } else if (!options.includeArchived) {
    whereSql += ` AND b.is_archived = 0`;
  }

  if (options.folderId !== undefined && options.folderId !== null && options.folderId !== "") {
    if (options.folderId === "__UNSORTED__" || options.folderId.startsWith("fld_unsorted_")) {
      whereSql += ` AND (b.folder_id = ? OR b.folder_id = '__UNSORTED__' OR b.folder_id IS NULL OR b.folder_id = '')`;
      params.push(options.folderId);
    } else {
      const hasChildren = sqlite
        .prepare("SELECT 1 FROM folders WHERE parent_id = ? AND user_id = ?")
        .get(options.folderId, userId);
      if (options.includeSubfolders || hasChildren) {
        const folderIds = getDescendantFolderIds(options.folderId, userId);
        if (folderIds.length > 0) {
          const placeholders = folderIds.map(() => "?").join(",");
          whereSql += ` AND b.folder_id IN (${placeholders})`;
          params.push(...folderIds);
        } else {
          whereSql += ` AND b.folder_id = ?`;
          params.push(options.folderId);
        }
      } else {
        whereSql += ` AND b.folder_id = ?`;
        params.push(options.folderId);
      }
    }
  }

  if (options.domain) {
    whereSql += ` AND b.domain = ?`;
    params.push(options.domain);
  }

  if (options.status) {
    whereSql += ` AND b.status = ?`;
    params.push(options.status);
  }

  if (options.tag) {
    whereSql += ` AND b.id IN (
      SELECT bt.bookmark_id FROM bookmark_tags bt
      JOIN tags t ON bt.tag_id = t.id
      WHERE t.name = ? AND t.user_id = ?
    )`;
    params.push(options.tag, userId);
  }

  if (options.search && options.search.trim() !== "") {
    const term = `%${options.search.trim().toLowerCase()}%`;
    whereSql += ` AND (
      LOWER(b.title) LIKE ? OR
      LOWER(b.description) LIKE ? OR
      LOWER(b.domain) LIKE ? OR
      LOWER(b.url) LIKE ? OR
      LOWER(b.search_text) LIKE ?
    )`;
    params.push(term, term, term, term, term);
  }

  return { whereSql, params };
}

export function hydrateBookmarkRows(rows: BookmarkSqlRow[]): BookmarkWithDetails[] {
  const bookmarkIds = rows.map((r) => r.id);
  const tagMap = new Map<string, Tag[]>();

  if (bookmarkIds.length > 0) {
    const placeholders = bookmarkIds.map(() => "?").join(",");
    const tagRows = sqlite
      .prepare(`
        SELECT bt.bookmark_id, t.id, t.user_id, t.name, t.color, t.created_at
        FROM bookmark_tags bt
        JOIN tags t ON bt.tag_id = t.id
        WHERE bt.bookmark_id IN (${placeholders})
      `)
      .all(...bookmarkIds) as Array<{
        id: string;
        user_id: string;
        name: string;
        color: string;
        created_at: number;
        bookmark_id: string;
      }>;

    for (const tr of tagRows) {
      if (!tagMap.has(tr.bookmark_id)) {
        tagMap.set(tr.bookmark_id, []);
      }
      tagMap.get(tr.bookmark_id)!.push({
        id: tr.id,
        userId: tr.user_id,
        name: tr.name,
        color: tr.color,
        createdAt: tr.created_at,
      });
    }
  }

  return rows.map((r) => ({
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
    visitCount: r.visit_count,
    lastVisitedAt: r.last_visited_at,
    lastClickedAt: r.last_clicked_at ?? r.last_visited_at ?? null,
    createdAt: r.created_at,
    searchText: r.search_text,
    notes: r.notes || null,
    cachedContent: r.cached_content || null,
    folderName: r.folder_name,
    tags: tagMap.get(r.id) || [],
  }));
}

export function getBookmarks(options: BookmarksQueryOptions): BookmarkWithDetails[] {
  const { whereSql, params } = buildBookmarksWhereClause(options);
  const orderClause =
    options.view === "recent"
      ? ` ORDER BY COALESCE(b.last_clicked_at, b.last_visited_at, b.created_at) DESC, b.id DESC LIMIT 50`
      : ` ORDER BY b.created_at DESC, b.id DESC`;

  const query = `
    SELECT
      b.id, b.user_id, b.folder_id, b.url, b.canonical_url, b.title, b.description,
      b.icon_url, b.image_url, b.domain, b.is_favorite, b.is_archived, b.status,
      b.visit_count, b.last_visited_at, b.last_clicked_at, b.created_at, b.search_text,
      b.notes, b.cached_content,
      f.name as folder_name
    FROM bookmarks b
    LEFT JOIN folders f ON b.folder_id = f.id
    ${whereSql}
    ${orderClause}
  `;

  const rows = sqlite.prepare(query).all(...params) as BookmarkSqlRow[];
  return hydrateBookmarkRows(rows);
}

export function getBookmarksPaginated(
  options: BookmarksQueryOptions & { limit?: number; cursor?: string | null }
) {
  const limit = Math.min(200, Math.max(1, options.limit || 50));
  const { whereSql, params } = buildBookmarksWhereClause(options);
  const countRow = sqlite
    .prepare(`SELECT COUNT(*) as count FROM bookmarks b ${whereSql}`)
    .get(...params) as { count: number };
  const totalCount = countRow?.count || 0;

  const decoded = decodeBookmarkCursor(options.cursor);
  const sortExpr =
    options.view === "recent"
      ? "COALESCE(b.last_clicked_at, b.last_visited_at, b.created_at)"
      : "b.created_at";

  let cursorClause = "";
  const queryParams = [...params];
  if (decoded) {
    cursorClause = ` AND (${sortExpr} < ? OR (${sortExpr} = ? AND b.id < ?))`;
    queryParams.push(decoded.c, decoded.c, decoded.id);
  }

  const query = `
    SELECT
      b.id, b.user_id, b.folder_id, b.url, b.canonical_url, b.title, b.description,
      b.icon_url, b.image_url, b.domain, b.is_favorite, b.is_archived, b.status,
      b.visit_count, b.last_visited_at, b.last_clicked_at, b.created_at, b.search_text,
      b.notes, b.cached_content,
      f.name as folder_name
    FROM bookmarks b
    LEFT JOIN folders f ON b.folder_id = f.id
    ${whereSql}
    ${cursorClause}
    ORDER BY ${sortExpr} DESC, b.id DESC
    LIMIT ?
  `;

  const rawRows = sqlite.prepare(query).all(...queryParams, limit + 1) as BookmarkSqlRow[];
  const hasMore = rawRows.length > limit;
  const pageRows = hasMore ? rawRows.slice(0, limit) : rawRows;
  const resultBookmarks = hydrateBookmarkRows(pageRows);

  const lastRow = pageRows[pageRows.length - 1];
  const lastSortKey = lastRow
    ? options.view === "recent"
      ? lastRow.last_clicked_at ?? lastRow.last_visited_at ?? lastRow.created_at
      : lastRow.created_at
    : 0;
  const nextCursor = hasMore && lastRow ? encodeBookmarkCursor(lastSortKey, lastRow.id) : null;

  return {
    bookmarks: resultBookmarks,
    totalCount,
    nextCursor,
    hasMore,
  };
}

export function getBookmarkById(
  bookmarkId: string,
  userId: string
): BookmarkWithDetails | undefined {
  const r = sqlite
    .prepare(`
      SELECT
        b.id, b.user_id, b.folder_id, b.url, b.canonical_url, b.title, b.description,
        b.icon_url, b.image_url, b.domain, b.is_favorite, b.is_archived, b.status,
        b.visit_count, b.last_visited_at, b.last_clicked_at, b.created_at, b.search_text,
        b.notes, b.cached_content,
        f.name as folder_name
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

export function getTags(userId: string): Tag[] {
  return db.select().from(tags).where(eq(tags.userId, userId)).orderBy(asc(tags.name)).all();
}

export function checkDuplicateUrl(
  rawUrl: string,
  userId: string
): { exists: boolean; bookmark?: BookmarkWithDetails } {
  if (!rawUrl || !userId) return { exists: false };
  try {
    let canonical = rawUrl.trim().toLowerCase();
    try {
      const u = new URL(rawUrl);
      canonical = `${u.origin}${u.pathname}`.replace(/\/$/, "").toLowerCase();
    } catch {}

    const found = sqlite
      .prepare(`
        SELECT id FROM bookmarks
        WHERE user_id = ?
          AND (LOWER(url) = LOWER(?) OR LOWER(canonical_url) = LOWER(?))
          AND (status IS NULL OR status != 'trash')
          AND id NOT IN (SELECT id FROM deleted_bookmarks)
        LIMIT 1
      `)
      .get(userId, rawUrl.trim(), canonical) as { id: string } | undefined;

    if (found) {
      const bm = getBookmarkById(found.id, userId);
      if (bm) return { exists: true, bookmark: bm };
    }
  } catch (e) {
    log.warn("checkDuplicateUrl error:", e);
  }
  return { exists: false };
}
