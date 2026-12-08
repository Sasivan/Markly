import { sqlite } from "../client";
import { log } from "@/server/log";
import type { FeedbackReply, FeedbackWithReplies } from "../schema";

interface FeedbackSqlRow {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  user_avatar: string | null;
  title: string;
  message: string;
  category: string;
  status: string;
  created_at: number;
  updated_at: number;
}

interface FeedbackReplySqlRow {
  id: string;
  feedback_id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  user_avatar: string | null;
  is_admin: number;
  message: string;
  created_at: number;
}

export function createFeedback(data: {
  userId: string;
  userEmail?: string | null;
  userName?: string | null;
  userAvatar?: string | null;
  title: string;
  message: string;
  category?: string;
}): FeedbackWithReplies {
  const id = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();
  const category = data.category || "feedback";
  const status = "received";

  sqlite
    .prepare(`
      INSERT INTO feedbacks (id, user_id, user_email, user_name, user_avatar, title, message, category, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      data.userId,
      data.userEmail || null,
      data.userName || null,
      data.userAvatar || null,
      data.title.trim(),
      data.message.trim(),
      category,
      status,
      now,
      now
    );

  return {
    id,
    userId: data.userId,
    userEmail: data.userEmail || null,
    userName: data.userName || null,
    userAvatar: data.userAvatar || null,
    title: data.title.trim(),
    message: data.message.trim(),
    category,
    status,
    createdAt: now,
    updatedAt: now,
    replies: [],
  };
}

export function getFeedbacks(userId?: string): FeedbackWithReplies[] {
  const rows: FeedbackSqlRow[] = userId
    ? (sqlite.prepare(`SELECT * FROM feedbacks WHERE user_id = ? ORDER BY created_at DESC`).all(userId) as FeedbackSqlRow[])
    : (sqlite.prepare(`SELECT * FROM feedbacks ORDER BY created_at DESC`).all() as FeedbackSqlRow[]);

  const feedbackIds = rows.map((r) => r.id);
  const replyMap = new Map<string, FeedbackReply[]>();

  if (feedbackIds.length > 0) {
    const placeholders = feedbackIds.map(() => "?").join(",");
    const replyRows = sqlite
      .prepare(`SELECT * FROM feedback_replies WHERE feedback_id IN (${placeholders}) ORDER BY created_at ASC`)
      .all(...feedbackIds) as FeedbackReplySqlRow[];

    for (const r of replyRows) {
      if (!replyMap.has(r.feedback_id)) {
        replyMap.set(r.feedback_id, []);
      }
      replyMap.get(r.feedback_id)!.push({
        id: r.id,
        feedbackId: r.feedback_id,
        userId: r.user_id,
        userEmail: r.user_email,
        userName: r.user_name,
        userAvatar: r.user_avatar,
        isAdmin: Boolean(r.is_admin),
        message: r.message,
        createdAt: r.created_at,
      });
    }
  }

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    userName: r.user_name,
    userAvatar: r.user_avatar,
    title: r.title,
    message: r.message,
    category: r.category,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    replies: replyMap.get(r.id) || [],
  }));
}

export function addFeedbackReply(data: {
  feedbackId: string;
  userId: string;
  userEmail?: string | null;
  userName?: string | null;
  userAvatar?: string | null;
  isAdmin: boolean;
  message: string;
}): FeedbackReply | null {
  const feedback = sqlite.prepare(`SELECT id FROM feedbacks WHERE id = ?`).get(data.feedbackId);
  if (!feedback) return null;

  const id = `fbr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();

  sqlite
    .prepare(`
      INSERT INTO feedback_replies (id, feedback_id, user_id, user_email, user_name, user_avatar, is_admin, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      data.feedbackId,
      data.userId,
      data.userEmail || null,
      data.userName || null,
      data.userAvatar || null,
      data.isAdmin ? 1 : 0,
      data.message.trim(),
      now
    );

  sqlite.prepare(`UPDATE feedbacks SET updated_at = ? WHERE id = ?`).run(now, data.feedbackId);

  return {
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
}

export function updateFeedbackStatus(feedbackId: string, status: string): boolean {
  const validStatuses = ["received", "under_review", "processing", "fixed", "planned", "closed"];
  if (!validStatuses.includes(status)) return false;

  const now = Date.now();
  const res = sqlite
    .prepare(`UPDATE feedbacks SET status = ?, updated_at = ? WHERE id = ?`)
    .run(status, now, feedbackId);
  return res.changes > 0;
}

export function deleteFeedback(feedbackId: string): boolean {
  try {
    const runDel = sqlite.transaction(() => {
      sqlite.prepare(`DELETE FROM feedback_replies WHERE feedback_id = ?`).run(feedbackId);
      const res = sqlite.prepare(`DELETE FROM feedbacks WHERE id = ?`).run(feedbackId);
      return res.changes > 0;
    });
    return runDel();
  } catch (e) {
    log.error("deleteFeedback error:", e);
    return false;
  }
}
