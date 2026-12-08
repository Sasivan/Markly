import { and, eq, inArray, sql } from "drizzle-orm";
import { pgBookmarks, pgBookmarkTags, pgFolders, pgRecycleBin } from "../pg-schema";
import type { BookmarkWithDetails } from "../schema";
import type {
  BulkUpdateBookmarkInput,
  ImportBatchBookmarkItem,
  ImportBatchResult,
  StashTabsResult,
  UpdateBookmarkInput,
} from "../types";
import { normalizeUrl } from "@/server/scraper/url";
import { log } from "@/server/log";
import {
  attachTagsWithExec,
  createBookmarkWithExec,
  createFolderWithExec,
  getPgFolderById,
  getPgRecycleBinRetentionDays,
  loadTagMapForBookmarks,
  type PgDb,
  type PgTx,
} from "./pg-helpers";
import { pgGetBookmarkById } from "./pg-bookmark-queries";

async function archivePgBookmarksToRecycleBin(
  tx: PgTx,
  targetBms: Array<typeof pgBookmarks.$inferSelect>,
  userId: string,
  retentionDays: number
) {
  if (targetBms.length === 0) return;
  const tagMap = await loadTagMapForBookmarks(tx, targetBms.map((b) => b.id), userId);

  for (const bm of targetBms) {
    const snapshot = JSON.stringify({ ...bm, tags: tagMap.get(bm.id) || [] });
    await tx
      .insert(pgRecycleBin)
      .values({
        id: `rb_bm_${bm.id}`,
        userId,
        itemType: "bookmark",
        itemId: bm.id,
        title: bm.title,
        originalFolderId: bm.folderId,
        icon: bm.iconUrl,
        color: null,
        itemData: snapshot,
        deletedAt: Date.now(),
        retentionDays,
      })
      .onConflictDoUpdate({
        target: pgRecycleBin.id,
        set: { deletedAt: Date.now(), retentionDays, itemData: snapshot },
      });
  }

  await tx
    .delete(pgBookmarks)
    .where(and(inArray(pgBookmarks.id, targetBms.map((b) => b.id)), eq(pgBookmarks.userId, userId)));
}

export async function pgUpdateBookmark(
  db: PgDb,
  id: string,
  userId: string,
  updates: UpdateBookmarkInput
): Promise<BookmarkWithDetails | null> {
  const existing = await db
    .select({ id: pgBookmarks.id })
    .from(pgBookmarks)
    .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
    .limit(1);
  if (!existing[0]) return null;

  const { tagNames, ...rest } = updates;
  const patch: Partial<typeof pgBookmarks.$inferInsert> = { ...rest };

  if (patch.url) {
    try {
      let fullUrl = patch.url.trim();
      if (!/^https?:\/\//i.test(fullUrl)) fullUrl = `https://${fullUrl}`;
      patch.url = fullUrl;
      const u = new URL(fullUrl);
      patch.domain = u.hostname.replace(/^www\./, "");
      patch.canonicalUrl = `${u.origin}${u.pathname}`.replace(/\/$/, "");
    } catch {}
  }

  if (patch.folderId !== undefined) {
    if (patch.folderId && typeof patch.folderId === "string") {
      const cleanFid = patch.folderId.trim();
      if (cleanFid !== "" && cleanFid !== "null" && cleanFid !== "undefined") {
        const found = await getPgFolderById(db, cleanFid, userId);
        patch.folderId = found ? found.id : null;
      } else {
        patch.folderId = null;
      }
    } else {
      patch.folderId = null;
    }
  }

  await db.transaction(async (tx) => {
    if (Object.keys(patch).length > 0) {
      await tx.update(pgBookmarks).set(patch).where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)));
    }
    if (tagNames !== undefined) {
      await tx.delete(pgBookmarkTags).where(eq(pgBookmarkTags.bookmarkId, id));
      if (tagNames.length > 0) {
        await attachTagsWithExec(tx, id, tagNames, userId);
      }
    }
  });

  const updated = await pgGetBookmarkById(db, id, userId);
  if (updated) {
    const tagStr = (updated.tags || []).map((t) => t.name).join(" ");
    const combinedSearch = [updated.title, updated.url, updated.description || "", tagStr].join(" ").toLowerCase();
    await db
      .update(pgBookmarks)
      .set({ searchText: combinedSearch })
      .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)));
    updated.searchText = combinedSearch;
  }

  return updated ?? null;
}

export async function pgDeleteBookmark(db: PgDb, id: string, userId: string): Promise<boolean> {
  try {
    const retentionDays = await getPgRecycleBinRetentionDays(db, userId);
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(pgBookmarks)
        .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
        .limit(1);
      if (!rows[0]) return false;
      await archivePgBookmarksToRecycleBin(tx, rows, userId, retentionDays);
      return true;
    });
  } catch (e) {
    log.error("Postgres deleteBookmark failed", { error: e });
    return false;
  }
}

export async function pgAttachTagsToBookmark(
  db: PgDb,
  bookmarkId: string,
  tagNames: string[],
  userId: string
) {
  const owned = await db
    .select({ id: pgBookmarks.id })
    .from(pgBookmarks)
    .where(and(eq(pgBookmarks.id, bookmarkId), eq(pgBookmarks.userId, userId)))
    .limit(1);
  if (!owned[0]) return;
  await attachTagsWithExec(db, bookmarkId, tagNames, userId);
}

export async function pgCopyBookmark(
  db: PgDb,
  bookmarkId: string,
  targetFolderId: string | null,
  userId: string,
  customTitle?: string
): Promise<BookmarkWithDetails> {
  const sourceBm = await pgGetBookmarkById(db, bookmarkId, userId);
  if (!sourceBm) throw new Error("Bookmark not found or unauthorized");

  if (targetFolderId) {
    const targetFolder = await getPgFolderById(db, targetFolderId, userId);
    if (!targetFolder) throw new Error("Target folder not found");
  }

  return createBookmarkWithExec(db, {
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

export async function pgBulkCopyBookmarks(
  db: PgDb,
  bookmarkIds: string[],
  targetFolderId: string | null,
  userId: string
): Promise<{ copiedCount: number }> {
  if (targetFolderId) {
    const targetFolder = await getPgFolderById(db, targetFolderId, userId);
    if (!targetFolder) throw new Error("Target folder not found");
  }

  return db.transaction(async (tx) => {
    let copiedCount = 0;
    for (const id of bookmarkIds) {
      const rows = await tx
        .select()
        .from(pgBookmarks)
        .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
        .limit(1);
      const bm = rows[0];
      if (!bm) continue;
      const tagMap = await loadTagMapForBookmarks(tx, [id], userId);
      await createBookmarkWithExec(tx, {
        userId,
        folderId: targetFolderId,
        url: bm.url,
        title: bm.title,
        description: bm.description || undefined,
        iconUrl: bm.iconUrl || undefined,
        imageUrl: bm.imageUrl || undefined,
        domain: bm.domain,
        isFavorite: bm.isFavorite,
        status: bm.status,
        tagNames: (tagMap.get(id) || []).map((t) => t.name),
      });
      copiedCount++;
    }
    return { copiedCount };
  });
}

export async function pgBulkUpdate(
  db: PgDb,
  ids: string[],
  updates: BulkUpdateBookmarkInput,
  userId: string
): Promise<void> {
  if (ids.length === 0) return;
  const patch: Partial<typeof pgBookmarks.$inferInsert> = {};
  if (updates.folderId !== undefined) patch.folderId = updates.folderId;
  if (updates.isFavorite !== undefined) patch.isFavorite = updates.isFavorite;
  if (updates.isArchived !== undefined) patch.isArchived = updates.isArchived;
  if (updates.status !== undefined) patch.status = updates.status;
  if (Object.keys(patch).length === 0) return;

  await db.transaction(async (tx) => {
    await tx.update(pgBookmarks).set(patch).where(and(inArray(pgBookmarks.id, ids), eq(pgBookmarks.userId, userId)));
  });
}

export async function pgBulkDelete(db: PgDb, ids: string[], userId: string): Promise<void> {
  if (ids.length === 0) return;
  const retentionDays = await getPgRecycleBinRetentionDays(db, userId);
  await db.transaction(async (tx) => {
    const targetBms = await tx
      .select()
      .from(pgBookmarks)
      .where(and(inArray(pgBookmarks.id, ids), eq(pgBookmarks.userId, userId)));
    await archivePgBookmarksToRecycleBin(tx, targetBms, userId, retentionDays);
  });
}

export async function pgRecordVisit(db: PgDb, bookmarkId: string, userId: string): Promise<boolean> {
  const now = Date.now();
  const updated = await db
    .update(pgBookmarks)
    .set({
      visitCount: sql`coalesce(${pgBookmarks.visitCount}, 0) + 1`,
      lastVisitedAt: now,
      lastClickedAt: now,
    })
    .where(and(eq(pgBookmarks.id, bookmarkId), eq(pgBookmarks.userId, userId)))
    .returning({ id: pgBookmarks.id });
  return updated.length > 0;
}

export async function pgStashOpenTabs(
  db: PgDb,
  userId: string,
  folderName: string,
  tabs: Array<{ title?: string; url: string }>,
  options?: { color?: string; icon?: string }
): Promise<StashTabsResult | null> {
  if (!userId || !Array.isArray(tabs) || tabs.length === 0) return null;
  return db.transaction(async (tx) => {
    const folder = await createFolderWithExec(tx, {
      userId,
      name: folderName || `Stashed Tabs (${new Date().toLocaleDateString()})`,
      icon: options?.icon || "Layers",
      color: options?.color || "#3b82f6",
    });

    let count = 0;
    for (const tab of tabs) {
      if (!tab.url) continue;
      let domain = "example.com";
      try {
        domain = new URL(tab.url).hostname.replace(/^www\./, "");
      } catch {}
      await createBookmarkWithExec(tx, {
        userId,
        title: tab.title || domain,
        url: tab.url,
        domain,
        folderId: folder.id,
      });
      count++;
    }

    return { folder, bookmarksCount: count };
  });
}

export async function pgImportBatch(
  db: PgDb,
  userId: string,
  items: ImportBatchBookmarkItem[],
  folderNamesToEnsure: string[] = []
): Promise<ImportBatchResult> {
  return db.transaction(async (tx) => {
    let importedCount = 0;
    let createdFoldersCount = 0;

    const existingFolders = await tx.select().from(pgFolders).where(eq(pgFolders.userId, userId));
    const folderMap = new Map<string, string>();
    const folderIdSet = new Set<string>();
    for (const f of existingFolders) {
      folderMap.set(f.name.toLowerCase(), f.id);
      folderIdSet.add(f.id);
    }

    for (const fName of folderNamesToEnsure) {
      const key = fName.trim().toLowerCase();
      if (key && !folderMap.has(key)) {
        const newFolder = await createFolderWithExec(tx, { name: fName.trim(), userId });
        folderMap.set(key, newFolder.id);
        folderIdSet.add(newFolder.id);
        createdFoldersCount++;
      }
    }

    for (const item of items) {
      const normalized = item.canonicalUrl
        ? { url: item.url, canonicalUrl: item.canonicalUrl, domain: item.domain }
        : normalizeUrl(item.url);

      const existingDup = await tx
        .select({ id: pgBookmarks.id })
        .from(pgBookmarks)
        .where(and(eq(pgBookmarks.userId, userId), eq(pgBookmarks.canonicalUrl, normalized.canonicalUrl)))
        .limit(1);
      if (existingDup.length > 0) continue;

      let resolvedFolderId: string | null = null;
      if (item.folderId && folderIdSet.has(item.folderId)) {
        resolvedFolderId = item.folderId;
      } else if (item.folderName) {
        const key = item.folderName.trim().toLowerCase();
        if (key) {
          if (folderMap.has(key)) {
            resolvedFolderId = folderMap.get(key) || null;
          } else {
            const newFolder = await createFolderWithExec(tx, { name: item.folderName.trim(), userId });
            folderMap.set(key, newFolder.id);
            folderIdSet.add(newFolder.id);
            resolvedFolderId = newFolder.id;
            createdFoldersCount++;
          }
        }
      }

      await createBookmarkWithExec(tx, {
        url: normalized.url,
        canonicalUrl: normalized.canonicalUrl,
        title: item.title || normalized.domain,
        description: item.description,
        domain: normalized.domain,
        iconUrl: item.iconUrl,
        folderId: resolvedFolderId,
        isFavorite: Boolean(item.isFavorite),
        tagNames: item.tagNames || [],
        userId,
      });
      importedCount++;
    }

    return { importedCount, createdFoldersCount };
  });
}
