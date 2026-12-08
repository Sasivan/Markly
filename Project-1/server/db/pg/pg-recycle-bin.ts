import { and, desc, eq, or, sql } from "drizzle-orm";
import {
  pgBookmarks,
  pgBookmarkTags,
  pgDeletedBookmarks,
  pgDeletedFolders,
  pgFolders,
  pgRecycleBin,
  pgTags,
} from "../pg-schema";
import type { RecycleBinEntry, RestoreRecycleBinResult } from "../types";
import { getPgRecycleBinRetentionDays, type PgDb } from "./pg-helpers";

export async function pgGetRecycleBinItems(db: PgDb, userId: string): Promise<RecycleBinEntry[]> {
  const retentionDays = await getPgRecycleBinRetentionDays(db, userId);
  if (retentionDays > 0) {
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    await db
      .delete(pgRecycleBin)
      .where(and(eq(pgRecycleBin.userId, userId), sql`${pgRecycleBin.deletedAt} < ${cutoff}`));
  }

  const rows = await db
    .select()
    .from(pgRecycleBin)
    .where(eq(pgRecycleBin.userId, userId))
    .orderBy(desc(pgRecycleBin.deletedAt));

  const now = Date.now();
  return rows.map((r) => {
    let expiresInDays = 9999;
    let expiresInHours = 99999;
    if (retentionDays > 0) {
      const expiresAt = r.deletedAt + retentionDays * 24 * 60 * 60 * 1000;
      const remainingMs = Math.max(0, expiresAt - now);
      expiresInDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
      expiresInHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
    }
    return {
      id: r.id,
      userId: r.userId,
      itemType: r.itemType,
      itemId: r.itemId,
      title: r.title,
      originalFolderId: r.originalFolderId ?? null,
      originalFolderName: r.originalFolderName ?? null,
      icon: r.icon ?? null,
      color: r.color ?? null,
      itemData: r.itemData,
      deletedAt: r.deletedAt,
      retentionDays,
      expiresInDays,
      expiresInHours,
    };
  });
}

export async function pgRestoreRecycleBinItem(
  db: PgDb,
  id: string,
  userId: string
): Promise<RestoreRecycleBinResult> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(pgRecycleBin)
      .where(and(eq(pgRecycleBin.userId, userId), or(eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, id))))
      .limit(1);
    const item = rows[0];
    if (!item) return { success: false, error: "Item not found in Recycle Bin" };

    const data = JSON.parse(item.itemData) as Record<string, unknown>;

    if (item.itemType === "folder") {
      let parentId = (data.parentId as string | null | undefined) ?? (data.parent_id as string | null | undefined) ?? null;
      if (parentId) {
        const p = await tx.select({ id: pgFolders.id }).from(pgFolders).where(and(eq(pgFolders.id, parentId), eq(pgFolders.userId, userId))).limit(1);
        if (!p[0]) parentId = null;
      }

      const folderId = String(data.id);
      await tx
        .insert(pgFolders)
        .values({
          id: folderId,
          userId,
          parentId,
          name: String(data.name || item.title),
          icon: String(data.icon || "📁"),
          color: String(data.color || "gray"),
          position: Number(data.position || 0),
          createdAt: Number(data.createdAt || data.created_at || Date.now()),
          updatedAt: Date.now(),
        })
        .onConflictDoUpdate({
          target: pgFolders.id,
          set: { parentId, name: String(data.name || item.title), updatedAt: Date.now() },
        });

      const childBookmarks = Array.isArray(data.bookmarks) ? (data.bookmarks as Array<Record<string, unknown>>) : [];
      for (const b of childBookmarks) {
        const bId = String(b.id);
        await tx
          .insert(pgBookmarks)
          .values({
            id: bId,
            userId,
            folderId,
            url: String(b.url),
            canonicalUrl: String(b.canonical_url || b.canonicalUrl || b.url),
            title: String(b.title || "Untitled"),
            description: (b.description as string) || null,
            iconUrl: (b.icon_url || b.iconUrl || null) as string | null,
            imageUrl: (b.image_url || b.imageUrl || null) as string | null,
            domain: String(b.domain || "example.com"),
            isFavorite: Boolean(b.is_favorite ?? b.isFavorite),
            isArchived: Boolean(b.is_archived ?? b.isArchived),
            status: "alive",
            visitCount: Number(b.visit_count ?? b.visitCount ?? 0),
            lastVisitedAt: (b.last_visited_at ?? b.lastVisitedAt ?? null) as number | null,
            lastClickedAt: (b.last_clicked_at ?? b.lastClickedAt ?? null) as number | null,
            createdAt: Number(b.created_at ?? b.createdAt ?? Date.now()),
            searchText: (b.search_text ?? b.searchText ?? null) as string | null,
          })
          .onConflictDoNothing();

        await tx.delete(pgDeletedBookmarks).where(and(eq(pgDeletedBookmarks.id, bId), eq(pgDeletedBookmarks.userId, userId)));
        await tx.delete(pgRecycleBin).where(and(eq(pgRecycleBin.itemId, bId), eq(pgRecycleBin.itemType, "bookmark"), eq(pgRecycleBin.userId, userId)));
      }

      await tx.delete(pgDeletedFolders).where(and(eq(pgDeletedFolders.id, folderId), eq(pgDeletedFolders.userId, userId)));
      await tx.delete(pgRecycleBin).where(and(eq(pgRecycleBin.id, item.id), eq(pgRecycleBin.userId, userId)));

      const restoredFolder = await tx.select().from(pgFolders).where(and(eq(pgFolders.id, folderId), eq(pgFolders.userId, userId))).limit(1);
      return { success: true, item: restoredFolder[0] ?? null, type: "folder" };
    }

    let targetFolderId = (data.folderId ?? data.folder_id ?? null) as string | null;
    if (targetFolderId) {
      const f = await tx.select({ id: pgFolders.id }).from(pgFolders).where(and(eq(pgFolders.id, targetFolderId), eq(pgFolders.userId, userId))).limit(1);
      if (!f[0]) targetFolderId = null;
    }

    const bmId = String(data.id);
    await tx
      .insert(pgBookmarks)
      .values({
        id: bmId,
        userId,
        folderId: targetFolderId,
        url: String(data.url),
        canonicalUrl: String(data.canonicalUrl || data.canonical_url || data.url),
        title: String(data.title || item.title),
        description: (data.description as string) || null,
        iconUrl: (data.iconUrl ?? data.icon_url ?? null) as string | null,
        imageUrl: (data.imageUrl ?? data.image_url ?? null) as string | null,
        domain: String(data.domain || "example.com"),
        isFavorite: Boolean(data.isFavorite ?? data.is_favorite),
        isArchived: Boolean(data.isArchived ?? data.is_archived),
        status: "alive",
        visitCount: Number(data.visitCount ?? data.visit_count ?? 0),
        lastVisitedAt: (data.lastVisitedAt ?? data.last_visited_at ?? null) as number | null,
        lastClickedAt: (data.lastClickedAt ?? data.last_clicked_at ?? null) as number | null,
        createdAt: Number(data.createdAt ?? data.created_at ?? Date.now()),
        searchText: (data.searchText ?? data.search_text ?? null) as string | null,
      })
      .onConflictDoNothing();

    if (Array.isArray(data.tags)) {
      for (const t of data.tags as Array<{ id: string; name: string; color?: string }>) {
        await tx.insert(pgTags).values({ id: t.id, userId, name: t.name, color: t.color || "#3b82f6", createdAt: Date.now() }).onConflictDoNothing();
        await tx.insert(pgBookmarkTags).values({ bookmarkId: bmId, tagId: t.id }).onConflictDoNothing();
      }
    }

    await tx.delete(pgDeletedBookmarks).where(and(eq(pgDeletedBookmarks.id, bmId), eq(pgDeletedBookmarks.userId, userId)));
    await tx.delete(pgRecycleBin).where(and(eq(pgRecycleBin.id, item.id), eq(pgRecycleBin.userId, userId)));

    const restoredBm = await tx.select().from(pgBookmarks).where(and(eq(pgBookmarks.id, bmId), eq(pgBookmarks.userId, userId))).limit(1);
    return { success: true, item: restoredBm[0] ?? null, type: "bookmark" };
  });
}

export async function pgPermanentlyDeleteRecycleBinItem(
  db: PgDb,
  id: string,
  userId: string
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(pgRecycleBin)
      .where(and(eq(pgRecycleBin.userId, userId), or(eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, id))))
      .limit(1);
    const item = rows[0];
    if (!item) return false;

    const rawId = item.itemId || id.replace(/^rb_(bm|fld)_/, "");
    if (item.itemType === "folder") {
      await tx.insert(pgDeletedFolders).values({ id: rawId, userId, deletedAt: Date.now() }).onConflictDoNothing();
      await tx
        .delete(pgRecycleBin)
        .where(
          and(
            eq(pgRecycleBin.userId, userId),
            or(eq(pgRecycleBin.originalFolderId, rawId), eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, rawId))
          )
        );
    } else {
      await tx.insert(pgDeletedBookmarks).values({ id: rawId, userId, deletedAt: Date.now() }).onConflictDoNothing();
      await tx
        .delete(pgRecycleBin)
        .where(and(eq(pgRecycleBin.userId, userId), or(eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, rawId))));
    }

    return true;
  });
}

export async function pgEmptyRecycleBin(db: PgDb, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const items = await tx.select().from(pgRecycleBin).where(eq(pgRecycleBin.userId, userId));
    for (const item of items) {
      if (item.itemType === "folder") {
        await tx.insert(pgDeletedFolders).values({ id: item.itemId, userId, deletedAt: Date.now() }).onConflictDoNothing();
      } else {
        await tx.insert(pgDeletedBookmarks).values({ id: item.itemId, userId, deletedAt: Date.now() }).onConflictDoNothing();
      }
    }
    await tx.delete(pgRecycleBin).where(eq(pgRecycleBin.userId, userId));
  });
}
