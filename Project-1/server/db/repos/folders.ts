import { db, sqlite } from "../client";
import { folders, type Folder, type FolderTreeNode } from "../schema";
import { and, eq } from "drizzle-orm";
import { log } from "@/server/log";
import { getRecycleBinRetentionDays } from "./recycle-bin";

export interface FolderSqlRow {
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

interface BookmarkRawRow {
  id: string;
  folder_id: string | null;
  title: string;
  icon_url: string | null;
  url: string;
  canonical_url: string;
  description: string | null;
  image_url: string | null;
  domain: string;
  is_favorite: number;
  is_archived: number;
  status: string;
  visit_count: number;
  last_visited_at: number | null;
  last_clicked_at: number | null;
  created_at: number;
  search_text: string | null;
  notes: string | null;
  cached_content: string | null;
  user_id: string;
}

function mapFolderRow(r: FolderSqlRow): Folder {
  return {
    id: r.id,
    userId: r.user_id,
    parentId: r.parent_id !== undefined ? r.parent_id : null,
    name: r.name,
    icon: r.icon,
    color: r.color,
    position: r.position,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    user_id: r.user_id,
    parent_id: r.parent_id !== undefined ? r.parent_id : null,
    created_at: r.created_at,
    updated_at: r.updated_at,
  } as Folder;
}

export function ensureUnsortedFolder(userId: string): Folder {
  try {
    const unsortedId = `fld_unsorted_${userId}`;
    const now = Date.now();
    let row = sqlite
      .prepare(`SELECT * FROM folders WHERE id = ? OR (user_id = ? AND id = '__UNSORTED__')`)
      .get(unsortedId, userId) as FolderSqlRow | undefined;

    if (!row) {
      sqlite
        .prepare(`
          INSERT OR IGNORE INTO folders (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
          VALUES (?, ?, NULL, 'Inbox / Needs Organization', '📥', '#8b5cf6', -9999, ?, ?)
        `)
        .run(unsortedId, userId, now, now);
      row = sqlite.prepare(`SELECT * FROM folders WHERE id = ?`).get(unsortedId) as FolderSqlRow | undefined;
    }

    if (row) {
      return {
        id: row.id,
        userId: row.user_id,
        parentId: row.parent_id ?? null,
        name: row.name,
        icon: row.icon,
        color: row.color,
        position: row.position,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      } as Folder;
    }
  } catch (e) {
    log.warn("ensureUnsortedFolder notice:", e);
  }

  return {
    id: `fld_unsorted_${userId}`,
    userId,
    parentId: null,
    name: "Inbox / Needs Organization",
    icon: "📥",
    color: "#8b5cf6",
    position: -9999,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  } as Folder;
}

export function getAllFolders(userId: string): Folder[] {
  ensureUnsortedFolder(userId);
  const rows = sqlite
    .prepare(`
      SELECT id, user_id, parent_id, name, icon, color, position, created_at, updated_at
      FROM folders
      WHERE user_id = ?
        AND (parent_id IS NULL OR parent_id != '__TRASH__')
        AND name NOT LIKE '__TRASH__:%'
        AND id NOT IN (SELECT id FROM deleted_folders)
      ORDER BY position ASC, name ASC
    `)
    .all(userId) as FolderSqlRow[];

  return rows.map(mapFolderRow);
}

export function getFolderById(id: string, userId: string): Folder | null {
  const r = sqlite
    .prepare(`
      SELECT * FROM folders
      WHERE id = ? AND user_id = ?
        AND id NOT IN (SELECT id FROM deleted_folders)
    `)
    .get(id, userId) as FolderSqlRow | undefined;
  return r ? mapFolderRow(r) : null;
}

export function getDescendantFolderIds(folderId: string, userId: string): string[] {
  const stmt = sqlite.prepare(`
    WITH RECURSIVE descendants AS (
      SELECT id FROM folders WHERE id = ? AND user_id = ?
      UNION ALL
      SELECT f.id FROM folders f
      INNER JOIN descendants d ON f.parent_id = d.id
      WHERE f.user_id = ?
    )
    SELECT id FROM descendants;
  `);

  const rows = stmt.all(folderId, userId, userId) as { id: string }[];
  return rows.map((r) => r.id);
}

export function getFolderPath(folderId: string | null, userId: string): string {
  if (!folderId) return "Unsorted";

  const stmt = sqlite.prepare(`
    WITH RECURSIVE path_cte AS (
      SELECT id, parent_id, name, 1 as lvl FROM folders WHERE id = ? AND user_id = ?
      UNION ALL
      SELECT f.id, f.parent_id, f.name, p.lvl + 1
      FROM folders f
      JOIN path_cte p ON f.id = p.parent_id
      WHERE f.user_id = ?
    )
    SELECT name FROM path_cte ORDER BY lvl DESC;
  `);

  const rows = stmt.all(folderId, userId, userId) as { name: string }[];
  return rows.map((r) => r.name).join(" / ");
}

export function getFolderTree(userId: string): FolderTreeNode[] {
  const allFolders = getAllFolders(userId);

  const countRows = sqlite
    .prepare(`
      SELECT folder_id, COUNT(*) as count
      FROM bookmarks
      WHERE user_id = ? AND is_archived = 0 AND id NOT IN (SELECT id FROM deleted_bookmarks)
      GROUP BY folder_id
    `)
    .all(userId) as { folder_id: string | null; count: number }[];
  const countsMap = new Map<string, number>();
  for (const row of countRows) {
    if (row.folder_id) countsMap.set(row.folder_id, row.count);
  }

  const nodeMap = new Map<string, FolderTreeNode>();
  for (const f of allFolders) {
    const parentId = f.parentId ?? (f as Folder & { parent_id?: string | null }).parent_id ?? null;
    nodeMap.set(f.id, {
      ...f,
      parentId,
      parent_id: parentId,
      children: [],
      bookmarkCount: countsMap.get(f.id) || 0,
      totalDescendantBookmarkCount: countsMap.get(f.id) || 0,
    } as FolderTreeNode);
  }

  const roots: FolderTreeNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.id === "__UNSORTED__" || node.id.startsWith("fld_unsorted_")) {
      continue;
    }
    const pid = node.parentId ?? (node as FolderTreeNode & { parent_id?: string | null }).parent_id ?? null;
    if (pid && nodeMap.has(pid)) {
      nodeMap.get(pid)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  function computeDescendants(n: FolderTreeNode): number {
    let total = n.bookmarkCount;
    for (const child of n.children) {
      total += computeDescendants(child);
    }
    n.totalDescendantBookmarkCount = total;
    return total;
  }

  for (const r of roots) {
    computeDescendants(r);
  }

  return roots;
}

export function createFolder(data: {
  id?: string;
  name: string;
  parentId?: string | null;
  icon?: string;
  color?: string;
  userId: string;
}): Folder {
  const userId = data.userId;
  if (!userId) throw new Error("userId is required");
  const id = data.id || `fld_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();

  const maxPos = sqlite
    .prepare(`
      SELECT MAX(position) as max_p FROM folders WHERE user_id = ? AND (parent_id = ? OR (? IS NULL AND parent_id IS NULL))
    `)
    .get(userId, data.parentId || null, data.parentId || null) as { max_p: number | null };

  const position = (maxPos?.max_p ?? -1) + 1;

  db.insert(folders)
    .values({
      id,
      userId,
      parentId: data.parentId || null,
      name: data.name,
      icon: data.icon || "📁",
      color: data.color || "gray",
      position,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  try {
    sqlite.prepare(`DELETE FROM deleted_folders WHERE id = ?`).run(id);
  } catch {}

  return db.select().from(folders).where(eq(folders.id, id)).get()!;
}

export async function updateFolder(
  id: string,
  userId: string,
  updates: Partial<{
    name: string;
    parentId: string | null;
    icon: string;
    color: string;
    position: number;
  }>
): Promise<Folder | null> {
  const existing = sqlite
    .prepare(`SELECT id FROM folders WHERE id = ? AND user_id = ?`)
    .get(id, userId);
  if (!existing) return null;

  db.update(folders)
    .set({ ...updates, updatedAt: Date.now() })
    .where(and(eq(folders.id, id), eq(folders.userId, userId)))
    .run();

  const updated = db
    .select()
    .from(folders)
    .where(and(eq(folders.id, id), eq(folders.userId, userId)))
    .get();
  return updated || null;
}

export function reorderFolderRelative(
  folderId: string,
  targetFolderId: string,
  dropPosition: "before" | "after",
  userId: string
): boolean {
  const txn = sqlite.transaction(() => {
    const target = sqlite
      .prepare(`SELECT parent_id, position FROM folders WHERE id = ? AND user_id = ?`)
      .get(targetFolderId, userId) as { parent_id: string | null; position: number } | undefined;

    if (!target) return false;
    const newPos = dropPosition === "before" ? target.position : target.position + 1;

    sqlite
      .prepare(
        `UPDATE folders
         SET position = position + 1
         WHERE user_id = ? AND (parent_id = ? OR (? IS NULL AND parent_id IS NULL)) AND position >= ?`
      )
      .run(userId, target.parent_id, target.parent_id, newPos);

    db.update(folders)
      .set({ parentId: target.parent_id, position: newPos, updatedAt: Date.now() })
      .where(and(eq(folders.id, folderId), eq(folders.userId, userId)))
      .run();

    return true;
  });
  return txn();
}

export async function copyFolder(
  folderId: string,
  targetParentId: string | null,
  userId: string,
  customName?: string
): Promise<Folder> {
  const sourceFolder = getFolderById(folderId, userId);
  if (!sourceFolder) {
    throw new Error("Source folder not found or unauthorized");
  }

  if (targetParentId) {
    const targetFolder = getFolderById(targetParentId, userId);
    if (!targetFolder) {
      throw new Error("Target destination folder not found");
    }
    const descendantIds = getDescendantFolderIds(folderId, userId);
    if (targetParentId === folderId || descendantIds.includes(targetParentId)) {
      throw new Error("Cannot copy a folder inside itself or one of its subfolders");
    }
  }

  let newName = customName?.trim();
  if (!newName) {
    newName = sourceFolder.parentId === targetParentId ? `${sourceFolder.name} (Copy)` : sourceFolder.name;
  }

  const runCopy = sqlite.transaction(() => {
    const copiedFolder = createFolder({
      name: newName!,
      parentId: targetParentId,
      icon: sourceFolder.icon,
      color: sourceFolder.color,
      userId,
    });

    const copyDirectBookmarks = (srcFolderId: string, destFolderId: string) => {
      const rawBms = sqlite
        .prepare(`SELECT * FROM bookmarks WHERE folder_id = ? AND user_id = ? AND is_archived = 0`)
        .all(srcFolderId, userId) as BookmarkRawRow[];

      for (const bm of rawBms) {
        const newBmId = `bm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const canonical = `${bm.canonical_url}#copy_${Date.now().toString(36)}`;
        const now = Date.now();
        sqlite
          .prepare(`
            INSERT INTO bookmarks (id, user_id, folder_id, url, canonical_url, title, description, icon_url, image_url, domain, is_favorite, is_archived, status, visit_count, created_at, search_text, notes, cached_content)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?, ?)
          `)
          .run(
            newBmId,
            userId,
            destFolderId,
            bm.url,
            canonical,
            bm.title,
            bm.description,
            bm.icon_url,
            bm.image_url,
            bm.domain,
            bm.is_favorite,
            bm.status,
            now,
            bm.search_text,
            bm.notes,
            bm.cached_content
          );

        const bmTags = sqlite
          .prepare(`SELECT tag_id FROM bookmark_tags WHERE bookmark_id = ?`)
          .all(bm.id) as { tag_id: string }[];
        for (const t of bmTags) {
          sqlite
            .prepare(`INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)`)
            .run(newBmId, t.tag_id);
        }
      }
    };

    const copySubfoldersRecursive = (srcParentId: string, destParentId: string) => {
      const children = sqlite
        .prepare(`SELECT * FROM folders WHERE parent_id = ? AND user_id = ? ORDER BY position ASC, created_at ASC`)
        .all(srcParentId, userId) as FolderSqlRow[];

      for (const child of children) {
        const childCopy = createFolder({
          name: child.name,
          parentId: destParentId,
          icon: child.icon,
          color: child.color,
          userId,
        });
        copyDirectBookmarks(child.id, childCopy.id);
        copySubfoldersRecursive(child.id, childCopy.id);
      }
    };

    copyDirectBookmarks(sourceFolder.id, copiedFolder.id);
    copySubfoldersRecursive(sourceFolder.id, copiedFolder.id);
    return copiedFolder;
  });

  return runCopy();
}

export async function deleteFolder(
  id: string,
  userId: string,
  _mode: "move_up" | "delete_all" = "delete_all"
): Promise<boolean> {
  const targetFolder = sqlite
    .prepare(`SELECT * FROM folders WHERE id = ? AND user_id = ?`)
    .get(id, userId) as FolderSqlRow | undefined;
  if (!targetFolder) {
    return false;
  }

  const retentionDays = getRecycleBinRetentionDays(userId);
  const descendantIds = getDescendantFolderIds(id, userId);
  const allFolderIdsToDelete = [id, ...descendantIds];
  const placeholders = allFolderIdsToDelete.map(() => "?").join(",");

  const runDeleteFolder = sqlite.transaction(() => {
    const bmsInside = sqlite
      .prepare(`SELECT * FROM bookmarks WHERE folder_id IN (${placeholders}) AND user_id = ?`)
      .all(...allFolderIdsToDelete, userId) as BookmarkRawRow[];

    const bmTagsMap: Record<string, Array<{ id: string; name: string; color: string }>> = {};
    for (const bm of bmsInside) {
      try {
        const tagList = sqlite
          .prepare(`
            SELECT t.id, t.name, t.color
            FROM bookmark_tags bt
            JOIN tags t ON bt.tag_id = t.id
            WHERE bt.bookmark_id = ? AND t.user_id = ?
          `)
          .all(bm.id, userId) as Array<{ id: string; name: string; color: string }>;
        bmTagsMap[bm.id] = tagList;
      } catch {}
    }

    for (const bm of bmsInside) {
      sqlite
        .prepare(`
          INSERT OR REPLACE INTO recycle_bin (id, user_id, item_type, item_id, title, original_folder_id, icon, color, item_data, deleted_at, retention_days)
          VALUES (?, ?, 'bookmark', ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          `rb_bm_${bm.id}`,
          userId,
          bm.id,
          bm.title,
          bm.folder_id,
          bm.icon_url,
          null,
          JSON.stringify({ ...bm, tags: bmTagsMap[bm.id] || [] }),
          Date.now(),
          retentionDays
        );
    }

    sqlite
      .prepare(`DELETE FROM bookmarks WHERE folder_id IN (${placeholders}) AND user_id = ?`)
      .run(...allFolderIdsToDelete, userId);

    for (const fId of allFolderIdsToDelete) {
      const f = sqlite
        .prepare(`SELECT * FROM folders WHERE id = ? AND user_id = ?`)
        .get(fId, userId) as FolderSqlRow | undefined;
      if (f) {
        const folderBookmarks = bmsInside.filter((b) => b.folder_id === f.id);
        sqlite
          .prepare(`
            INSERT OR REPLACE INTO recycle_bin (id, user_id, item_type, item_id, title, original_folder_id, icon, color, item_data, deleted_at, retention_days)
            VALUES (?, ?, 'folder', ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            `rb_fld_${f.id}`,
            userId,
            f.id,
            f.name,
            f.parent_id,
            f.icon,
            f.color,
            JSON.stringify({ ...f, bookmarks: folderBookmarks }),
            Date.now(),
            retentionDays
          );
      }
    }

    sqlite
      .prepare(`DELETE FROM folders WHERE id IN (${placeholders}) AND user_id = ?`)
      .run(...allFolderIdsToDelete, userId);

    return true;
  });

  return runDeleteFolder();
}
