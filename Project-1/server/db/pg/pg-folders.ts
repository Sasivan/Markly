import { and, asc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import { pgBookmarks, pgFolders, pgRecycleBin } from "../pg-schema";
import { buildFolderTreeFromFlat, computeFolderPathFromList } from "../analytics-helpers";
import type { Folder } from "../schema";
import type { CreateFolderInput, UpdateFolderInput } from "../types";
import {
  createBookmarkWithExec,
  createFolderWithExec,
  getPgDescendantFolderIds,
  getPgFolderById,
  getPgRecycleBinRetentionDays,
  loadTagMapForBookmarks,
  type PgDb,
} from "./pg-helpers";

export async function pgEnsureUnsortedFolder(db: PgDb, userId: string): Promise<Folder> {
  const unsortedId = `fld_unsorted_${userId}`;
  const existing = await db
    .select()
    .from(pgFolders)
    .where(and(eq(pgFolders.id, unsortedId), eq(pgFolders.userId, userId)))
    .limit(1);
  if (existing[0]) return existing[0];

  const now = Date.now();
  await db
    .insert(pgFolders)
    .values({
      id: unsortedId,
      userId,
      parentId: null,
      name: "Unsorted",
      icon: "📥",
      color: "#6b7280",
      position: -999,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  const rows = await db
    .select()
    .from(pgFolders)
    .where(and(eq(pgFolders.id, unsortedId), eq(pgFolders.userId, userId)))
    .limit(1);
  return rows[0];
}

export async function pgGetAllFolders(db: PgDb, userId: string): Promise<Folder[]> {
  return db
    .select()
    .from(pgFolders)
    .where(
      and(
        eq(pgFolders.userId, userId),
        ne(pgFolders.id, "__UNSORTED__"),
        sql`${pgFolders.id} NOT LIKE 'fld_unsorted_%'`
      )
    )
    .orderBy(asc(pgFolders.position), asc(pgFolders.createdAt));
}

export async function pgGetFolderPath(
  db: PgDb,
  folderId: string | null,
  userId: string
): Promise<string> {
  if (!folderId) return "Unsorted";
  const allFolders = await db
    .select({ id: pgFolders.id, name: pgFolders.name, parentId: pgFolders.parentId })
    .from(pgFolders)
    .where(eq(pgFolders.userId, userId));
  return computeFolderPathFromList(folderId, allFolders);
}

export async function pgGetFolderTree(db: PgDb, userId: string) {
  const [allFolders, counts] = await Promise.all([
    pgGetAllFolders(db, userId),
    db
      .select({
        folderId: pgBookmarks.folderId,
        count: sql<number>`count(*)::int`,
      })
      .from(pgBookmarks)
      .where(
        and(
          eq(pgBookmarks.userId, userId),
          eq(pgBookmarks.isArchived, false),
          sql`${pgBookmarks.status} != 'trash'`
        )
      )
      .groupBy(pgBookmarks.folderId),
  ]);

  return buildFolderTreeFromFlat(allFolders, counts);
}

export async function pgCreateFolder(db: PgDb, data: CreateFolderInput): Promise<Folder> {
  return createFolderWithExec(db, data);
}

export async function pgUpdateFolder(
  db: PgDb,
  id: string,
  userId: string,
  updates: UpdateFolderInput
): Promise<Folder | null> {
  const existing = await getPgFolderById(db, id, userId);
  if (!existing) return null;

  await db
    .update(pgFolders)
    .set({ ...updates, updatedAt: Date.now() })
    .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)));

  return getPgFolderById(db, id, userId);
}

export async function pgReorderFolderRelative(
  db: PgDb,
  folderId: string,
  targetFolderId: string,
  dropPosition: "before" | "after",
  userId: string
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const targetRows = await tx
      .select({ parentId: pgFolders.parentId, position: pgFolders.position })
      .from(pgFolders)
      .where(and(eq(pgFolders.id, targetFolderId), eq(pgFolders.userId, userId)))
      .limit(1);
    const target = targetRows[0];
    if (!target) return false;

    const newPos = dropPosition === "before" ? target.position : target.position + 1;
    await tx
      .update(pgFolders)
      .set({ position: sql`${pgFolders.position} + 1` })
      .where(
        and(
          eq(pgFolders.userId, userId),
          target.parentId ? eq(pgFolders.parentId, target.parentId) : isNull(pgFolders.parentId),
          gte(pgFolders.position, newPos)
        )
      );

    await tx
      .update(pgFolders)
      .set({ parentId: target.parentId, position: newPos, updatedAt: Date.now() })
      .where(and(eq(pgFolders.id, folderId), eq(pgFolders.userId, userId)));

    return true;
  });
}

export async function pgCopyFolder(
  db: PgDb,
  folderId: string,
  targetParentId: string | null,
  userId: string,
  customName?: string
): Promise<Folder> {
  const sourceFolder = await getPgFolderById(db, folderId, userId);
  if (!sourceFolder) {
    throw new Error("Source folder not found or unauthorized");
  }

  if (targetParentId) {
    const targetFolder = await getPgFolderById(db, targetParentId, userId);
    if (!targetFolder) {
      throw new Error("Target destination folder not found");
    }
    const descendantIds = await getPgDescendantFolderIds(db, folderId, userId);
    if (targetParentId === folderId || descendantIds.includes(targetParentId)) {
      throw new Error("Cannot copy a folder inside itself or one of its subfolders");
    }
  }

  let newName = customName?.trim();
  if (!newName) {
    newName = sourceFolder.parentId === targetParentId ? `${sourceFolder.name} (Copy)` : sourceFolder.name;
  }

  return db.transaction(async (tx) => {
    const copiedRoot = await createFolderWithExec(tx, {
      name: newName,
      parentId: targetParentId,
      icon: sourceFolder.icon,
      color: sourceFolder.color,
      userId,
    });

    const copyDirectBookmarks = async (srcFolderId: string, destFolderId: string) => {
      const bms = await tx
        .select()
        .from(pgBookmarks)
        .where(
          and(
            eq(pgBookmarks.folderId, srcFolderId),
            eq(pgBookmarks.userId, userId),
            eq(pgBookmarks.isArchived, false)
          )
        );
      const tagMap = await loadTagMapForBookmarks(tx, bms.map((b) => b.id), userId);
      for (const bm of bms) {
        const bmTags = tagMap.get(bm.id) || [];
        await createBookmarkWithExec(tx, {
          userId,
          folderId: destFolderId,
          url: bm.url,
          title: bm.title,
          description: bm.description || undefined,
          iconUrl: bm.iconUrl || undefined,
          imageUrl: bm.imageUrl || undefined,
          domain: bm.domain,
          isFavorite: bm.isFavorite,
          status: bm.status,
          tagNames: bmTags.map((t) => t.name),
        });
      }
    };

    const copySubfolders = async (srcParentId: string, destParentId: string) => {
      const children = await tx
        .select()
        .from(pgFolders)
        .where(and(eq(pgFolders.parentId, srcParentId), eq(pgFolders.userId, userId)))
        .orderBy(asc(pgFolders.position), asc(pgFolders.createdAt));

      for (const child of children) {
        const childCopy = await createFolderWithExec(tx, {
          name: child.name,
          parentId: destParentId,
          icon: child.icon,
          color: child.color,
          userId,
        });
        await copyDirectBookmarks(child.id, childCopy.id);
        await copySubfolders(child.id, childCopy.id);
      }
    };

    await copyDirectBookmarks(sourceFolder.id, copiedRoot.id);
    await copySubfolders(sourceFolder.id, copiedRoot.id);
    return copiedRoot;
  });
}

export async function pgDeleteFolder(
  db: PgDb,
  id: string,
  userId: string,
  mode: "move_up" | "delete_all" = "move_up"
): Promise<boolean> {
  if (id === "__UNSORTED__" || id.startsWith("fld_unsorted_")) {
    throw new Error("The Unsorted system folder is permanent and cannot be deleted.");
  }

  const folder = await getPgFolderById(db, id, userId);
  if (!folder) return false;

  const retentionDays = await getPgRecycleBinRetentionDays(db, userId);
  const allFolderIdsToDelete = mode === "move_up" ? [id] : await getPgDescendantFolderIds(db, id, userId);

  return db.transaction(async (tx) => {
    if (mode === "move_up") {
      await tx.update(pgFolders).set({ parentId: folder.parentId }).where(and(eq(pgFolders.parentId, id), eq(pgFolders.userId, userId)));
      await tx.update(pgBookmarks).set({ folderId: folder.parentId }).where(and(eq(pgBookmarks.folderId, id), eq(pgBookmarks.userId, userId)));
      await tx.delete(pgFolders).where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)));
      return true;
    }

    const bmsInside = await tx
      .select()
      .from(pgBookmarks)
      .where(and(inArray(pgBookmarks.folderId, allFolderIdsToDelete), eq(pgBookmarks.userId, userId)));
    const bmTagMap = await loadTagMapForBookmarks(tx, bmsInside.map((b) => b.id), userId);

    for (const bm of bmsInside) {
      const snapshot = JSON.stringify({ ...bm, tags: bmTagMap.get(bm.id) || [] });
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

    if (bmsInside.length > 0) {
      await tx.delete(pgBookmarks).where(and(inArray(pgBookmarks.folderId, allFolderIdsToDelete), eq(pgBookmarks.userId, userId)));
    }

    const folderRows = await tx
      .select()
      .from(pgFolders)
      .where(and(inArray(pgFolders.id, allFolderIdsToDelete), eq(pgFolders.userId, userId)));

    for (const f of folderRows) {
      const folderBookmarks = bmsInside.filter((b) => b.folderId === f.id);
      const snapshot = JSON.stringify({ ...f, bookmarks: folderBookmarks });
      await tx
        .insert(pgRecycleBin)
        .values({
          id: `rb_fld_${f.id}`,
          userId,
          itemType: "folder",
          itemId: f.id,
          title: f.name,
          originalFolderId: f.parentId,
          icon: f.icon,
          color: f.color,
          itemData: snapshot,
          deletedAt: Date.now(),
          retentionDays,
        })
        .onConflictDoUpdate({
          target: pgRecycleBin.id,
          set: { deletedAt: Date.now(), retentionDays, itemData: snapshot },
        });
    }

    await tx.delete(pgFolders).where(and(inArray(pgFolders.id, allFolderIdsToDelete), eq(pgFolders.userId, userId)));
    return true;
  });
}
