import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as pgSchema from "../pg-schema";
import {
  pgBookmarks,
  pgBookmarkTags,
  pgDeletedBookmarks,
  pgDeletedFolders,
  pgFolders,
  pgTags,
  pgUserSettings,
} from "../pg-schema";
import { collectDescendantFolderIds } from "../analytics-helpers";
import type { BookmarkWithDetails, Folder, Tag } from "../schema";
import type { CreateBookmarkInput, CreateFolderInput } from "../types";

export type PgDb = PostgresJsDatabase<typeof pgSchema>;
export type PgTx = Parameters<Parameters<PgDb["transaction"]>[0]>[0];
export type PgExecutor = PgDb | PgTx;

export const DEFAULT_USER_ID = "usr_default_markly";
export const TAG_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4"];

export function mapBookmarkRow(
  r: typeof pgBookmarks.$inferSelect,
  folderName: string | null,
  tagList: Tag[]
): BookmarkWithDetails {
  return {
    id: r.id,
    userId: r.userId,
    folderId: r.folderId ?? null,
    url: r.url,
    canonicalUrl: r.canonicalUrl,
    title: r.title,
    description: r.description ?? null,
    iconUrl: r.iconUrl ?? null,
    imageUrl: r.imageUrl ?? null,
    domain: r.domain,
    isFavorite: Boolean(r.isFavorite),
    isArchived: Boolean(r.isArchived),
    status: r.status,
    visitCount: r.visitCount,
    lastVisitedAt: r.lastVisitedAt ?? null,
    lastClickedAt: r.lastClickedAt ?? r.lastVisitedAt ?? null,
    createdAt: r.createdAt,
    searchText: r.searchText ?? null,
    notes: r.notes ?? null,
    cachedContent: r.cachedContent ?? null,
    folderName,
    tags: tagList,
  };
}

export async function loadTagMapForBookmarks(
  exec: PgExecutor,
  bookmarkIds: string[],
  userId: string
): Promise<Map<string, Tag[]>> {
  const tagMap = new Map<string, Tag[]>();
  if (bookmarkIds.length === 0) return tagMap;

  const rows = await exec
    .select({
      bookmarkId: pgBookmarkTags.bookmarkId,
      id: pgTags.id,
      userId: pgTags.userId,
      name: pgTags.name,
      color: pgTags.color,
      createdAt: pgTags.createdAt,
    })
    .from(pgBookmarkTags)
    .innerJoin(pgTags, eq(pgBookmarkTags.tagId, pgTags.id))
    .where(and(inArray(pgBookmarkTags.bookmarkId, bookmarkIds), eq(pgTags.userId, userId)));

  for (const r of rows) {
    const list = tagMap.get(r.bookmarkId) || [];
    list.push({
      id: r.id,
      userId: r.userId,
      name: r.name,
      color: r.color,
      createdAt: r.createdAt,
    });
    tagMap.set(r.bookmarkId, list);
  }

  return tagMap;
}

export async function attachTagsWithExec(
  exec: PgExecutor,
  bookmarkId: string,
  tagNames: string[],
  userId: string
): Promise<void> {
  for (let i = 0; i < tagNames.length; i++) {
    const rawName = tagNames[i].trim().toLowerCase();
    if (!rawName) continue;

    const existing = await exec
      .select()
      .from(pgTags)
      .where(and(eq(pgTags.userId, userId), eq(pgTags.name, rawName)))
      .limit(1);

    let tagId = existing[0]?.id;
    if (!tagId) {
      tagId = `tag_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      await exec
        .insert(pgTags)
        .values({
          id: tagId,
          userId,
          name: rawName,
          color: TAG_COLORS[i % TAG_COLORS.length],
          createdAt: Date.now(),
        })
        .onConflictDoNothing();

      const refetch = await exec
        .select({ id: pgTags.id })
        .from(pgTags)
        .where(and(eq(pgTags.userId, userId), eq(pgTags.name, rawName)))
        .limit(1);
      tagId = refetch[0]?.id;
    }

    if (tagId) {
      await exec
        .insert(pgBookmarkTags)
        .values({ bookmarkId, tagId })
        .onConflictDoNothing();
    }
  }
}

export async function createBookmarkWithExec(
  exec: PgExecutor,
  data: CreateBookmarkInput
): Promise<BookmarkWithDetails> {
  const userId = data.userId;
  if (!userId) throw new Error("userId is required for createBookmark");

  let resolvedFolderId: string | null = null;
  if (data.folderId && typeof data.folderId === "string") {
    const cleanFid = data.folderId.trim();
    if (cleanFid !== "" && cleanFid !== "null" && cleanFid !== "undefined") {
      const found = await exec
        .select({ id: pgFolders.id })
        .from(pgFolders)
        .where(and(eq(pgFolders.id, cleanFid), eq(pgFolders.userId, userId)))
        .limit(1);
      resolvedFolderId = found[0]?.id ?? null;
    }
  }

  const id = `bm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();
  const tagStr = (data.tagNames || []).join(" ");
  const combinedSearch = [data.title, data.url, data.description || "", tagStr]
    .join(" ")
    .toLowerCase();

  await exec.insert(pgBookmarks).values({
    id,
    userId,
    folderId: resolvedFolderId,
    url: data.url,
    canonicalUrl: data.canonicalUrl || data.url,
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
    searchText: combinedSearch,
    notes: data.notes ?? null,
    cachedContent: data.cachedContent ?? null,
  });

  await exec
    .delete(pgDeletedBookmarks)
    .where(and(eq(pgDeletedBookmarks.id, id), eq(pgDeletedBookmarks.userId, userId)));

  if (data.tagNames && data.tagNames.length > 0) {
    await attachTagsWithExec(exec, id, data.tagNames, userId);
  }

  const rows = await exec
    .select()
    .from(pgBookmarks)
    .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
    .limit(1);
  const bm = rows[0];
  let folderName: string | null = null;
  if (bm?.folderId) {
    const f = await exec
      .select({ name: pgFolders.name })
      .from(pgFolders)
      .where(and(eq(pgFolders.id, bm.folderId), eq(pgFolders.userId, userId)))
      .limit(1);
    folderName = f[0]?.name ?? null;
  }
  const tagsMap = await loadTagMapForBookmarks(exec, [id], userId);
  return mapBookmarkRow(bm, folderName, tagsMap.get(id) || []);
}

export async function createFolderWithExec(
  exec: PgExecutor,
  data: CreateFolderInput
): Promise<Folder> {
  const userId = data.userId;
  const id = data.id || `fld_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = Date.now();

  let position = data.position;
  if (position === undefined) {
    const maxRes = await exec
      .select({ maxPos: sql<number>`coalesce(max(${pgFolders.position}), -1)` })
      .from(pgFolders)
      .where(
        and(
          eq(pgFolders.userId, userId),
          data.parentId ? eq(pgFolders.parentId, data.parentId) : isNull(pgFolders.parentId)
        )
      );
    position = Number(maxRes[0]?.maxPos ?? -1) + 1;
  }

  await exec.insert(pgFolders).values({
    id,
    userId,
    parentId: data.parentId || null,
    name: data.name,
    icon: data.icon || "📁",
    color: data.color || "gray",
    position,
    createdAt: now,
    updatedAt: now,
  });

  await exec
    .delete(pgDeletedFolders)
    .where(and(eq(pgDeletedFolders.id, id), eq(pgDeletedFolders.userId, userId)));

  const created = await exec
    .select()
    .from(pgFolders)
    .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)))
    .limit(1);
  return created[0];
}

export async function getPgFolderById(db: PgDb, id: string, userId: string): Promise<Folder | null> {
  const rows = await db
    .select()
    .from(pgFolders)
    .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getPgDescendantFolderIds(
  db: PgDb,
  folderId: string,
  userId: string
): Promise<string[]> {
  const allFolders = await db
    .select({ id: pgFolders.id, parentId: pgFolders.parentId })
    .from(pgFolders)
    .where(eq(pgFolders.userId, userId));
  return collectDescendantFolderIds(folderId, allFolders);
}

export async function getPgRecycleBinRetentionDays(db: PgDb, userId?: string): Promise<number> {
  const key = userId ? `recycle_bin_retention_days_${userId}` : "recycle_bin_retention_days";
  const rows = await db.select().from(pgUserSettings).where(eq(pgUserSettings.key, key)).limit(1);
  if (rows[0]) {
    const parsed = parseInt(rows[0].value, 10);
    if (!isNaN(parsed) && [0, 1, 7, 15, 30].includes(parsed)) return parsed;
  }
  return 30;
}

export async function setPgRecycleBinRetentionDays(
  db: PgDb,
  days: number,
  userId?: string
): Promise<void> {
  if (![0, 1, 7, 15, 30].includes(days)) {
    throw new Error("Invalid retention period");
  }
  const key = userId ? `recycle_bin_retention_days_${userId}` : "recycle_bin_retention_days";
  await db
    .insert(pgUserSettings)
    .values({ key, value: String(days) })
    .onConflictDoUpdate({
      target: pgUserSettings.key,
      set: { value: String(days) },
    });
}
