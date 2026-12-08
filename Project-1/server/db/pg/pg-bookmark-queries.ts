import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { pgBookmarks, pgBookmarkTags, pgFolders, pgTags } from "../pg-schema";
import { decodeBookmarkCursor, encodeBookmarkCursor } from "../analytics-helpers";
import type { Bookmark, BookmarkWithDetails, Tag } from "../schema";
import type { GetBookmarksOptions } from "../types";
import {
  getPgDescendantFolderIds,
  getPgFolderById,
  loadTagMapForBookmarks,
  mapBookmarkRow,
  type PgDb,
} from "./pg-helpers";

export async function pgGetBookmarkById(
  db: PgDb,
  bookmarkId: string,
  userId: string
): Promise<BookmarkWithDetails | undefined> {
  const rows = await db
    .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
    .from(pgBookmarks)
    .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
    .where(and(eq(pgBookmarks.id, bookmarkId), eq(pgBookmarks.userId, userId)))
    .limit(1);

  if (!rows[0]) return undefined;
  const tagMap = await loadTagMapForBookmarks(db, [bookmarkId], userId);
  return mapBookmarkRow(rows[0].bookmark, rows[0].folderName ?? null, tagMap.get(bookmarkId) || []);
}

export async function pgFindDuplicate(
  db: PgDb,
  canonicalUrl: string,
  userId: string
): Promise<(Bookmark & { folderName?: string }) | null> {
  const rows = await db
    .select()
    .from(pgBookmarks)
    .where(and(eq(pgBookmarks.userId, userId), eq(pgBookmarks.canonicalUrl, canonicalUrl)))
    .limit(1);
  const item = rows[0];
  if (!item) return null;

  let folderName = "Unsorted";
  if (item.folderId) {
    const f = await getPgFolderById(db, item.folderId, userId);
    if (f) folderName = f.name;
  }

  return { ...item, folderName };
}

export async function pgCheckDuplicateUrl(
  db: PgDb,
  rawUrl: string,
  userId: string
): Promise<{ exists: boolean; bookmark?: BookmarkWithDetails }> {
  try {
    const u = new URL(rawUrl.trim().startsWith("http") ? rawUrl : `https://${rawUrl}`);
    const canonical = `${u.origin}${u.pathname}`.replace(/\/$/, "");
    const existing = await db
      .select({ id: pgBookmarks.id })
      .from(pgBookmarks)
      .where(and(eq(pgBookmarks.userId, userId), or(eq(pgBookmarks.url, rawUrl), eq(pgBookmarks.canonicalUrl, canonical))))
      .limit(1);

    if (existing[0]) {
      const bm = await pgGetBookmarkById(db, existing[0].id, userId);
      return { exists: true, bookmark: bm };
    }
    return { exists: false };
  } catch {
    return { exists: false };
  }
}

async function buildBookmarkConditions(db: PgDb, options: GetBookmarksOptions) {
  const userId = options.userId;
  if (!userId) throw new Error("userId is required");

  const conditions = [eq(pgBookmarks.userId, userId), sql`${pgBookmarks.status} != 'trash'`];

  if (options.view === "favorites") {
    conditions.push(eq(pgBookmarks.isFavorite, true), eq(pgBookmarks.isArchived, false));
  } else if (options.view === "recent") {
    conditions.push(eq(pgBookmarks.isArchived, false));
  } else if (options.view === "unsorted") {
    conditions.push(
      eq(pgBookmarks.isArchived, false),
      or(
        isNull(pgBookmarks.folderId),
        eq(pgBookmarks.folderId, ""),
        eq(pgBookmarks.folderId, "__UNSORTED__"),
        sql`${pgBookmarks.folderId} LIKE 'fld_unsorted_%'`
      )!
    );
  } else if (options.view === "archive") {
    conditions.push(eq(pgBookmarks.isArchived, true));
  } else if (!options.includeArchived) {
    conditions.push(eq(pgBookmarks.isArchived, false));
  }

  if (options.folderId !== undefined && options.folderId !== null && options.folderId !== "") {
    if (options.folderId === "__UNSORTED__" || options.folderId.startsWith("fld_unsorted_")) {
      conditions.push(
        or(
          eq(pgBookmarks.folderId, options.folderId),
          eq(pgBookmarks.folderId, "__UNSORTED__"),
          isNull(pgBookmarks.folderId),
          eq(pgBookmarks.folderId, "")
        )!
      );
    } else {
      const hasChildren = await db
        .select({ id: pgFolders.id })
        .from(pgFolders)
        .where(and(eq(pgFolders.parentId, options.folderId), eq(pgFolders.userId, userId)))
        .limit(1);

      if (options.includeSubfolders || hasChildren.length > 0) {
        const folderIds = await getPgDescendantFolderIds(db, options.folderId, userId);
        conditions.push(
          folderIds.length > 0 ? inArray(pgBookmarks.folderId, folderIds) : eq(pgBookmarks.folderId, options.folderId)
        );
      } else {
        conditions.push(eq(pgBookmarks.folderId, options.folderId));
      }
    }
  }

  if (options.domain) conditions.push(eq(pgBookmarks.domain, options.domain));
  if (options.status) conditions.push(eq(pgBookmarks.status, options.status));

  if (options.tag) {
    const tagMatches = await db
      .select({ bookmarkId: pgBookmarkTags.bookmarkId })
      .from(pgBookmarkTags)
      .innerJoin(pgTags, eq(pgBookmarkTags.tagId, pgTags.id))
      .where(and(eq(pgTags.name, options.tag), eq(pgTags.userId, userId)));
    const matchedIds = tagMatches.map((m) => m.bookmarkId);
    if (matchedIds.length === 0) return { conditions: null };
    conditions.push(inArray(pgBookmarks.id, matchedIds));
  }

  if (options.search && options.search.trim() !== "") {
    const cleanTerm = options.search.trim();
    const pattern = `%${cleanTerm}%`;
    conditions.push(
      or(
        sql`search_vector @@ websearch_to_tsquery('english', ${cleanTerm})`,
        ilike(pgBookmarks.title, pattern),
        ilike(pgBookmarks.description, pattern),
        ilike(pgBookmarks.domain, pattern),
        ilike(pgBookmarks.url, pattern),
        ilike(pgBookmarks.searchText, pattern)
      )!
    );
  }

  return { conditions };
}

export async function pgGetBookmarks(db: PgDb, options: GetBookmarksOptions): Promise<BookmarkWithDetails[]> {
  const userId = options.userId;
  const { conditions } = await buildBookmarkConditions(db, options);
  if (!conditions) return [];

  const baseQuery = db
    .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
    .from(pgBookmarks)
    .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
    .where(and(...conditions));

  const rows =
    options.view === "recent"
      ? await baseQuery
          .orderBy(
            desc(sql`coalesce(${pgBookmarks.lastClickedAt}, ${pgBookmarks.lastVisitedAt}, ${pgBookmarks.createdAt})`),
            desc(pgBookmarks.id)
          )
          .limit(50)
      : await baseQuery.orderBy(desc(pgBookmarks.createdAt), desc(pgBookmarks.id));

  const tagMap = await loadTagMapForBookmarks(db, rows.map((r) => r.bookmark.id), userId);
  return rows.map((r) => mapBookmarkRow(r.bookmark, r.folderName ?? null, tagMap.get(r.bookmark.id) || []));
}

export async function pgGetBookmarksPaginated(db: PgDb, options: GetBookmarksOptions) {
  const userId = options.userId;
  const limit = Math.min(200, Math.max(1, options.limit || 50));
  const { conditions } = await buildBookmarkConditions(db, options);
  if (!conditions) {
    return { bookmarks: [], totalCount: 0, nextCursor: null, hasMore: false };
  }

  const baseWhere = and(...conditions);
  const countRows = await db.select({ count: sql<number>`count(*)::int` }).from(pgBookmarks).where(baseWhere);
  const totalCount = Number(countRows[0]?.count ?? 0);

  const decoded = decodeBookmarkCursor(options.cursor);
  const sortExpr =
    options.view === "recent"
      ? sql`coalesce(${pgBookmarks.lastClickedAt}, ${pgBookmarks.lastVisitedAt}, ${pgBookmarks.createdAt})`
      : pgBookmarks.createdAt;

  const pagedConditions = [...conditions];
  if (decoded) {
    pagedConditions.push(
      or(
        sql`${sortExpr} < ${decoded.c}`,
        and(sql`${sortExpr} = ${decoded.c}`, sql`${pgBookmarks.id} < ${decoded.id}`)
      )!
    );
  }

  const rawRows = await db
    .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
    .from(pgBookmarks)
    .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
    .where(and(...pagedConditions))
    .orderBy(desc(sortExpr), desc(pgBookmarks.id))
    .limit(limit + 1);

  const hasMore = rawRows.length > limit;
  const pageRows = hasMore ? rawRows.slice(0, limit) : rawRows;
  const tagMap = await loadTagMapForBookmarks(db, pageRows.map((r) => r.bookmark.id), userId);
  const bookmarks = pageRows.map((r) =>
    mapBookmarkRow(r.bookmark, r.folderName ?? null, tagMap.get(r.bookmark.id) || [])
  );

  const lastItem = pageRows[pageRows.length - 1]?.bookmark;
  const lastSortKey = lastItem
    ? options.view === "recent"
      ? lastItem.lastClickedAt ?? lastItem.lastVisitedAt ?? lastItem.createdAt
      : lastItem.createdAt
    : 0;
  const nextCursor = hasMore && lastItem ? encodeBookmarkCursor(lastSortKey, lastItem.id) : null;

  return { bookmarks, totalCount, nextCursor, hasMore };
}

export async function pgGetTags(db: PgDb, userId: string): Promise<Tag[]> {
  return db.select().from(pgTags).where(eq(pgTags.userId, userId)).orderBy(asc(pgTags.name));
}
