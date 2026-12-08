import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import {
  pgBookmarks,
  pgFeedbackReplies,
  pgFeedbacks,
  pgFolders,
  pgShares,
  pgSmartCollections,
} from "../pg-schema";
import type { Feedback, FeedbackReply, FeedbackWithReplies } from "../schema";
import type { ShareLookupResult, ShareRecordDTO, SmartCollectionRecord } from "../types";
import { generateShareId, generateShareToken } from "@/server/auth/share-password";
import { getPgFolderById, type PgDb } from "./pg-helpers";
import { pgGetBookmarks } from "./pg-bookmark-queries";

export async function pgCreateFeedback(
  db: PgDb,
  data: { userId: string; userEmail?: string; userName?: string; userAvatar?: string | null; title: string; message: string; category: string }
): Promise<Feedback> {
  const id = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();
  const category = ["feature", "bug", "improvement", "general", "feedback"].includes(data.category)
    ? data.category
    : "general";

  await db.insert(pgFeedbacks).values({
    id,
    userId: data.userId,
    userEmail: data.userEmail || null,
    userName: data.userName || null,
    userAvatar: data.userAvatar || null,
    title: data.title.trim(),
    message: data.message.trim(),
    category,
    status: "received",
    createdAt: now,
    updatedAt: now,
  });

  return {
    id,
    userId: data.userId,
    userEmail: data.userEmail || null,
    userName: data.userName || null,
    userAvatar: data.userAvatar || null,
    title: data.title.trim(),
    message: data.message.trim(),
    category,
    status: "received",
    createdAt: now,
    updatedAt: now,
  };
}

export async function pgGetFeedbacks(db: PgDb, userId?: string): Promise<FeedbackWithReplies[]> {
  const rows = userId
    ? await db.select().from(pgFeedbacks).where(eq(pgFeedbacks.userId, userId)).orderBy(desc(pgFeedbacks.createdAt))
    : await db.select().from(pgFeedbacks).orderBy(desc(pgFeedbacks.createdAt));

  if (rows.length === 0) return [];
  const replyRows = await db
    .select()
    .from(pgFeedbackReplies)
    .where(inArray(pgFeedbackReplies.feedbackId, rows.map((r) => r.id)))
    .orderBy(asc(pgFeedbackReplies.createdAt));

  const replyMap = new Map<string, FeedbackReply[]>();
  for (const r of replyRows) {
    const list = replyMap.get(r.feedbackId) || [];
    list.push(r);
    replyMap.set(r.feedbackId, list);
  }

  return rows.map((r) => ({ ...r, replies: replyMap.get(r.id) || [] }));
}

export async function pgAddFeedbackReply(
  db: PgDb,
  data: { feedbackId: string; userId: string; userEmail?: string; userName?: string; userAvatar?: string | null; isAdmin: boolean; message: string }
): Promise<FeedbackReply | null> {
  return db.transaction(async (tx) => {
    const fb = await tx.select({ id: pgFeedbacks.id }).from(pgFeedbacks).where(eq(pgFeedbacks.id, data.feedbackId)).limit(1);
    if (!fb[0]) return null;

    const id = `fbr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = Date.now();
    const row = {
      id,
      feedbackId: data.feedbackId,
      userId: data.userId,
      userEmail: data.userEmail || null,
      userName: data.userName || null,
      userAvatar: data.userAvatar || null,
      isAdmin: data.isAdmin,
      message: data.message.trim(),
      createdAt: now,
    };
    await tx.insert(pgFeedbackReplies).values(row);
    await tx.update(pgFeedbacks).set({ updatedAt: now }).where(eq(pgFeedbacks.id, data.feedbackId));
    return row;
  });
}

export async function pgUpdateFeedbackStatus(db: PgDb, feedbackId: string, status: string): Promise<boolean> {
  const valid = ["received", "under_review", "processing", "fixed", "planned", "closed"];
  if (!valid.includes(status)) return false;
  const res = await db
    .update(pgFeedbacks)
    .set({ status, updatedAt: Date.now() })
    .where(eq(pgFeedbacks.id, feedbackId))
    .returning({ id: pgFeedbacks.id });
  return res.length > 0;
}

export async function pgDeleteFeedback(db: PgDb, feedbackId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.delete(pgFeedbackReplies).where(eq(pgFeedbackReplies.feedbackId, feedbackId));
    const res = await tx.delete(pgFeedbacks).where(eq(pgFeedbacks.id, feedbackId)).returning({ id: pgFeedbacks.id });
    return res.length > 0;
  });
}

export async function pgGetSmartCollections(db: PgDb, userId: string): Promise<SmartCollectionRecord[]> {
  const rows = await db
    .select()
    .from(pgSmartCollections)
    .where(eq(pgSmartCollections.userId, userId))
    .orderBy(desc(pgSmartCollections.createdAt));

  return rows.map((r) => ({
    id: r.id,
    user_id: r.userId,
    name: r.name,
    icon: r.icon,
    color: r.color,
    rules_json: r.rulesJson,
    created_at: r.createdAt,
  }));
}

export async function pgCreateSmartCollection(
  db: PgDb,
  userId: string,
  data: { name: string; icon?: string; color?: string; rulesJson: string }
): Promise<SmartCollectionRecord> {
  const id = `sc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = Date.now();
  await db.insert(pgSmartCollections).values({
    id,
    userId,
    name: data.name,
    icon: data.icon || "Sparkles",
    color: data.color || "#3b82f6",
    rulesJson: data.rulesJson,
    createdAt: now,
  });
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

export async function pgDeleteSmartCollection(db: PgDb, id: string, userId: string): Promise<boolean> {
  const res = await db
    .delete(pgSmartCollections)
    .where(and(eq(pgSmartCollections.id, id), eq(pgSmartCollections.userId, userId)))
    .returning({ id: pgSmartCollections.id });
  return res.length > 0;
}

export async function pgCreateOrUpdateShare(
  db: PgDb,
  userId: string,
  folderId: string,
  options?: { passwordHash?: string | null; expiresAt?: number | null }
): Promise<ShareRecordDTO> {
  const existing = await db
    .select()
    .from(pgShares)
    .where(and(eq(pgShares.userId, userId), eq(pgShares.folderId, folderId)))
    .limit(1);

  const now = Date.now();
  if (existing[0]) {
    await db
      .update(pgShares)
      .set({
        passwordHash: options?.passwordHash || null,
        expiresAt: options?.expiresAt || null,
        updatedAt: now,
      })
      .where(and(eq(pgShares.id, existing[0].id), eq(pgShares.userId, userId)));

    return {
      id: existing[0].id,
      userId: existing[0].userId,
      folderId: existing[0].folderId,
      shareToken: existing[0].shareToken,
      hasPassword: Boolean(options?.passwordHash),
      expiresAt: options?.expiresAt || null,
      viewCount: existing[0].viewCount,
      createdAt: existing[0].createdAt,
      updatedAt: now,
    };
  }

  const id = generateShareId();
  const shareToken = generateShareToken();

  await db.insert(pgShares).values({
    id,
    userId,
    folderId,
    shareToken,
    passwordHash: options?.passwordHash || null,
    expiresAt: options?.expiresAt || null,
    viewCount: 0,
    createdAt: now,
    updatedAt: now,
  });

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

export async function pgUpgradeSharePasswordHash(db: PgDb, shareId: string, newPasswordHash: string) {
  const res = await db
    .update(pgShares)
    .set({ passwordHash: newPasswordHash, updatedAt: Date.now() })
    .where(eq(pgShares.id, shareId))
    .returning({ id: pgShares.id });
  return res.length > 0;
}

export async function pgGetUserShares(db: PgDb, userId: string): Promise<ShareRecordDTO[]> {
  const rows = await db
    .select({
      share: pgShares,
      folderName: pgFolders.name,
      folderIcon: pgFolders.icon,
      folderColor: pgFolders.color,
    })
    .from(pgShares)
    .innerJoin(pgFolders, eq(pgShares.folderId, pgFolders.id))
    .where(eq(pgShares.userId, userId))
    .orderBy(desc(pgShares.createdAt));

  const folderIds = rows.map((r) => r.share.folderId);
  const countRows =
    folderIds.length > 0
      ? await db
          .select({ folderId: pgBookmarks.folderId, count: sql<number>`count(*)::int` })
          .from(pgBookmarks)
          .where(and(inArray(pgBookmarks.folderId, folderIds), eq(pgBookmarks.userId, userId), eq(pgBookmarks.isArchived, false)))
          .groupBy(pgBookmarks.folderId)
      : [];

  const countMap = new Map<string, number>();
  for (const c of countRows) {
    if (c.folderId) countMap.set(c.folderId, Number(c.count));
  }

  return rows.map((r) => ({
    id: r.share.id,
    userId: r.share.userId,
    folderId: r.share.folderId,
    shareToken: r.share.shareToken,
    hasPassword: Boolean(r.share.passwordHash),
    isPasswordProtected: Boolean(r.share.passwordHash),
    expiresAt: r.share.expiresAt ?? null,
    viewCount: r.share.viewCount,
    createdAt: r.share.createdAt,
    updatedAt: r.share.updatedAt,
    folderName: r.folderName,
    folderIcon: r.folderIcon,
    folderColor: r.folderColor,
    itemsCount: countMap.get(r.share.folderId) || 0,
  }));
}

export async function pgGetShareByToken(db: PgDb, shareToken: string): Promise<ShareLookupResult | null> {
  const rows = await db.select().from(pgShares).where(eq(pgShares.shareToken, shareToken)).limit(1);
  const share = rows[0];
  if (!share) return null;

  const folder = await getPgFolderById(db, share.folderId, share.userId);
  if (!folder) return null;

  const bookmarks = await pgGetBookmarks(db, {
    folderId: share.folderId,
    userId: share.userId,
    includeArchived: false,
    view: "all",
  });

  return {
    share: {
      id: share.id,
      userId: share.userId,
      folderId: share.folderId,
      shareToken: share.shareToken,
      passwordHash: share.passwordHash ?? null,
      expiresAt: share.expiresAt ?? null,
      viewCount: share.viewCount,
      createdAt: share.createdAt,
      updatedAt: share.updatedAt,
    },
    folder: { id: folder.id, name: folder.name, icon: folder.icon, color: folder.color },
    bookmarks,
  };
}

export async function pgRevokeShare(db: PgDb, userId: string, folderIdOrToken: string): Promise<boolean> {
  const res = await db
    .delete(pgShares)
    .where(
      and(
        eq(pgShares.userId, userId),
        or(eq(pgShares.folderId, folderIdOrToken), eq(pgShares.shareToken, folderIdOrToken), eq(pgShares.id, folderIdOrToken))
      )
    )
    .returning({ id: pgShares.id });
  return res.length > 0;
}

export async function pgIncrementShareView(db: PgDb, shareToken: string): Promise<void> {
  await db.update(pgShares).set({ viewCount: sql`${pgShares.viewCount} + 1` }).where(eq(pgShares.shareToken, shareToken));
}
