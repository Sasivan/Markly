import { sqlite } from "../client";
import { generateShareId, generateShareToken } from "@/server/auth/share-password";
import { getBookmarks } from "./bookmarks";
import type { FolderSqlRow } from "./folders";
import type { SmartCollectionRecord } from "../types";

interface ShareSqlRow {
  id: string;
  user_id: string;
  folder_id: string;
  share_token: string;
  password_hash: string | null;
  expires_at: number | null;
  view_count: number;
  created_at: number;
  updated_at: number;
}

export function getSmartCollections(userId: string): Array<
  SmartCollectionRecord & { user_id: string; rules_json: string; created_at: number }
> {
  try {
    return sqlite
      .prepare(`SELECT * FROM smart_collections WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId) as Array<
      SmartCollectionRecord & { user_id: string; rules_json: string; created_at: number }
    >;
  } catch {
    return [];
  }
}

export function createSmartCollection(
  userId: string,
  data: { name: string; icon?: string; color?: string; rulesJson: string }
) {
  const id = `sc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = Date.now();
  sqlite
    .prepare(`
      INSERT INTO smart_collections (id, user_id, name, icon, color, rules_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(id, userId, data.name, data.icon || "Sparkles", data.color || "#3b82f6", data.rulesJson, now);
  return {
    id,
    userId,
    name: data.name,
    icon: data.icon || "Sparkles",
    color: data.color || "#3b82f6",
    rules_json: data.rulesJson,
    created_at: now,
  };
}

export function deleteSmartCollection(id: string, userId: string): boolean {
  const info = sqlite
    .prepare(`DELETE FROM smart_collections WHERE id = ? AND user_id = ?`)
    .run(id, userId);
  return info.changes > 0;
}

export function createOrUpdateShare(
  userId: string,
  folderId: string,
  options?: { passwordHash?: string | null; expiresAt?: number | null }
) {
  const existing = sqlite
    .prepare(`SELECT * FROM shares WHERE user_id = ? AND folder_id = ?`)
    .get(userId, folderId) as ShareSqlRow | undefined;

  const now = Date.now();
  if (existing) {
    sqlite
      .prepare(`UPDATE shares SET password_hash = ?, expires_at = ?, updated_at = ? WHERE id = ?`)
      .run(options?.passwordHash || null, options?.expiresAt || null, now, existing.id);

    return {
      id: existing.id,
      userId: existing.user_id,
      folderId: existing.folder_id,
      shareToken: existing.share_token,
      hasPassword: Boolean(options?.passwordHash),
      expiresAt: options?.expiresAt || null,
      viewCount: existing.view_count,
      createdAt: existing.created_at,
      updatedAt: now,
    };
  }

  const id = generateShareId();
  const shareToken = generateShareToken();

  sqlite
    .prepare(`
      INSERT INTO shares (id, user_id, folder_id, share_token, password_hash, expires_at, view_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `)
    .run(
      id,
      userId,
      folderId,
      shareToken,
      options?.passwordHash || null,
      options?.expiresAt || null,
      now,
      now
    );

  return {
    id,
    userId,
    folderId,
    shareToken,
    hasPassword: Boolean(options?.passwordHash),
    expiresAt: options?.expiresAt || null,
    viewCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function upgradeSharePasswordHash(shareId: string, newPasswordHash: string): boolean {
  try {
    sqlite
      .prepare(`UPDATE shares SET password_hash = ?, updated_at = ? WHERE id = ?`)
      .run(newPasswordHash, Date.now(), shareId);
    return true;
  } catch {
    return false;
  }
}

export function getUserShares(userId: string) {
  try {
    const rows = sqlite
      .prepare(`
        SELECT s.id, s.user_id, s.folder_id, s.share_token, s.password_hash, s.expires_at, s.view_count, s.created_at, s.updated_at,
               f.name as folder_name, f.icon as folder_icon, f.color as folder_color,
               (SELECT COUNT(*) FROM bookmarks b WHERE b.folder_id = s.folder_id AND b.is_archived = 0) as items_count
        FROM shares s
        JOIN folders f ON f.id = s.folder_id
        WHERE s.user_id = ?
        ORDER BY s.created_at DESC
      `)
      .all(userId) as Array<{
        id: string;
        user_id: string;
        folder_id: string;
        share_token: string;
        password_hash: string | null;
        expires_at: number | null;
        view_count: number;
        created_at: number;
        updated_at: number;
        folder_name: string;
        folder_icon: string;
        folder_color: string;
        items_count: number;
      }>;

    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      folderId: r.folder_id,
      shareToken: r.share_token,
      hasPassword: Boolean(r.password_hash),
      isPasswordProtected: Boolean(r.password_hash),
      expiresAt: r.expires_at,
      viewCount: r.view_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      folderName: r.folder_name,
      folderIcon: r.folder_icon,
      folderColor: r.folder_color,
      itemsCount: r.items_count,
    }));
  } catch {
    return [];
  }
}

export function getShareByToken(shareToken: string) {
  try {
    const share = sqlite
      .prepare(`SELECT * FROM shares WHERE share_token = ?`)
      .get(shareToken) as ShareSqlRow | undefined;
    if (!share) return null;

    const folder = sqlite
      .prepare(`SELECT * FROM folders WHERE id = ?`)
      .get(share.folder_id) as FolderSqlRow | undefined;
    if (!folder) return null;

    const bookmarksList = getBookmarks({
      folderId: share.folder_id,
      userId: share.user_id,
      includeArchived: false,
      view: "all",
    });

    return {
      share: {
        id: share.id,
        userId: share.user_id,
        folderId: share.folder_id,
        shareToken: share.share_token,
        passwordHash: share.password_hash,
        expiresAt: share.expires_at,
        viewCount: share.view_count,
        createdAt: share.created_at,
        updatedAt: share.updated_at,
      },
      folder: {
        id: folder.id,
        name: folder.name,
        icon: folder.icon,
        color: folder.color,
      },
      bookmarks: bookmarksList,
    };
  } catch {
    return null;
  }
}

export function revokeShare(userId: string, folderIdOrToken: string): boolean {
  try {
    const res = sqlite
      .prepare(`
        DELETE FROM shares
        WHERE user_id = ? AND (folder_id = ? OR share_token = ? OR id = ?)
      `)
      .run(userId, folderIdOrToken, folderIdOrToken, folderIdOrToken);
    return res.changes > 0;
  } catch {
    return false;
  }
}

export function incrementShareView(shareToken: string): void {
  try {
    sqlite.prepare(`UPDATE shares SET view_count = view_count + 1 WHERE share_token = ?`).run(shareToken);
  } catch {}
}
