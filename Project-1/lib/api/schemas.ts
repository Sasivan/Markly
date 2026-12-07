import { z } from "zod";
import type {
  BookmarkWithDetails,
  FeedbackWithReplies,
  Folder,
  FolderTreeNode,
} from "@/server/db/schema";
import type {
  DashboardStatsResult,
  DomainStatsResult,
  GraphDataResult,
  RecycleBinEntry,
  ShareRecordDTO,
  SmartCollectionRecord,
} from "@/server/db/types";

export const apiSuccessSchema = z
  .object({
    success: z.boolean(),
  })
  .passthrough();

export const bookmarksPageResponseSchema = z
  .object({
    success: z.boolean(),
    count: z.number(),
    totalCount: z.number().optional(),
    nextCursor: z.string().nullable().optional(),
    hasMore: z.boolean().optional(),
    bookmarks: z.array(z.unknown()),
  })
  .transform((d) => ({
    ...d,
    totalCount: d.totalCount ?? d.count,
    nextCursor: d.nextCursor ?? null,
    hasMore: d.hasMore ?? false,
    bookmarks: d.bookmarks as BookmarkWithDetails[],
  }));

export const bookmarkMutationResponseSchema = z
  .object({
    success: z.boolean(),
    bookmark: z.unknown().optional(),
    id: z.string().optional(),
  })
  .transform((d) => ({
    ...d,
    bookmark: d.bookmark as BookmarkWithDetails | undefined,
  }));

export const foldersListResponseSchema = z
  .object({
    success: z.boolean(),
    tree: z.array(z.unknown()),
    folders: z.array(z.unknown()),
  })
  .transform((d) => ({
    ...d,
    tree: d.tree as FolderTreeNode[],
    folders: d.folders as Folder[],
  }));

export const folderMutationResponseSchema = z
  .object({
    success: z.boolean(),
    folder: z.unknown().optional(),
  })
  .transform((d) => ({
    ...d,
    folder: d.folder as Folder | undefined,
  }));

export const bootstrapResponseSchema = z
  .object({
    success: z.boolean(),
    tree: z.array(z.unknown()),
    folders: z.array(z.unknown()),
    bookmarks: z.array(z.unknown()),
    stats: z.unknown(),
    userId: z.string().optional(),
    isAdmin: z.boolean().optional(),
  })
  .transform((d) => ({
    ...d,
    tree: d.tree as FolderTreeNode[],
    folders: d.folders as Folder[],
    bookmarks: d.bookmarks as BookmarkWithDetails[],
    stats: d.stats as DashboardStatsResult,
  }));

export const statsResponseSchema = z
  .object({
    success: z.boolean(),
    stats: z.unknown(),
  })
  .transform((d) => ({
    ...d,
    stats: d.stats as DashboardStatsResult,
  }));

export const recycleBinResponseSchema = z
  .object({
    success: z.boolean(),
    items: z.array(z.unknown()),
    retentionDays: z.number(),
    totalCount: z.number().optional(),
  })
  .transform((d) => ({
    ...d,
    items: d.items as RecycleBinEntry[],
  }));

export const smartCollectionsResponseSchema = z
  .object({
    success: z.boolean(),
    collections: z.array(z.unknown()),
  })
  .transform((d) => ({
    ...d,
    collections: d.collections as Array<
      SmartCollectionRecord & { userId: string; createdAt: number; rulesJson: string }
    >,
  }));

export const sharesResponseSchema = z
  .object({
    success: z.boolean(),
    shares: z.array(z.unknown()),
  })
  .transform((d) => ({
    ...d,
    shares: d.shares as ShareRecordDTO[],
  }));

export const homeWidgetsResponseSchema = z
  .object({
    success: z.boolean(),
    widgets: z.array(z.unknown()),
  })
  .passthrough();

export const profileResponseSchema = z
  .object({
    success: z.boolean(),
    isAdmin: z.boolean().optional(),
    profile: z
      .object({
        id: z.string().optional(),
        username: z.string().nullable().optional(),
        display_name: z.string().nullable().optional(),
        avatar_url: z.string().nullable().optional(),
        created_at: z.string().optional(),
        updated_at: z.string().optional(),
      })
      .nullable()
      .optional(),
  })
  .passthrough();

export const graphResponseSchema = z
  .object({
    success: z.boolean(),
    graph: z.unknown(),
  })
  .transform((d) => ({
    ...d,
    graph: d.graph as GraphDataResult,
  }));

export const domainStatsResponseSchema = z
  .object({
    success: z.boolean(),
    domainStats: z.unknown(),
  })
  .transform((d) => ({
    ...d,
    domainStats: d.domainStats as DomainStatsResult,
  }));

export const feedbackResponseSchema = z
  .object({
    success: z.boolean(),
    isAdmin: z.boolean().optional(),
    myFeedback: z.array(z.unknown()),
    allFeedback: z.array(z.unknown()).optional(),
  })
  .transform((d) => ({
    ...d,
    myFeedback: d.myFeedback as FeedbackWithReplies[],
    allFeedback: (d.allFeedback || []) as FeedbackWithReplies[],
  }));
