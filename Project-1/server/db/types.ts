import type {
  Bookmark,
  BookmarkWithDetails,
  Feedback,
  FeedbackReply,
  FeedbackWithReplies,
  Folder,
  FolderTreeNode,
  Tag,
  User,
} from "./schema";

export type BookmarkViewFilter =
  | "all"
  | "favorites"
  | "recent"
  | "unsorted"
  | "archive"
  | "trash";

export interface GetBookmarksOptions {
  userId: string;
  folderId?: string | null;
  includeSubfolders?: boolean;
  includeArchived?: boolean;
  view?: BookmarkViewFilter;
  domain?: string;
  status?: "alive" | "dead" | "pending";
  tag?: string;
  search?: string;
  limit?: number;
  cursor?: string | null;
}

export interface PaginatedBookmarksResult {
  bookmarks: BookmarkWithDetails[];
  totalCount: number;
  nextCursor: string | null;
  hasMore: boolean;
}

export interface CreateFolderInput {
  id?: string;
  name: string;
  parentId?: string | null;
  icon?: string;
  color?: string;
  position?: number;
  userId: string;
}

export interface UpdateFolderInput {
  name?: string;
  parentId?: string | null;
  icon?: string;
  color?: string;
  position?: number;
}

export interface CreateBookmarkInput {
  url: string;
  canonicalUrl?: string;
  title: string;
  description?: string;
  iconUrl?: string | null;
  imageUrl?: string | null;
  domain: string;
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  status?: "alive" | "dead" | "pending";
  tagNames?: string[];
  notes?: string | null;
  cachedContent?: string | null;
  userId: string;
}

export interface UpdateBookmarkInput {
  title?: string;
  description?: string;
  url?: string;
  imageUrl?: string | null;
  iconUrl?: string | null;
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  status?: "alive" | "dead" | "pending";
  visitCount?: number;
  lastVisitedAt?: number;
  notes?: string | null;
  cachedContent?: string | null;
  tagNames?: string[];
}

export interface BulkUpdateBookmarkInput {
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  status?: "alive" | "dead";
}

export interface RecycleBinEntry {
  id: string;
  userId: string;
  itemType: "folder" | "bookmark";
  itemId: string;
  title: string;
  originalFolderId: string | null;
  originalFolderName: string | null;
  icon: string | null;
  color: string | null;
  deletedAt: number;
  retentionDays: number;
  expiresInDays: number;
  expiresInHours: number;
  itemData: string;
}

export interface RestoreRecycleBinResult {
  success: boolean;
  error?: string;
  type?: "folder" | "bookmark";
  item?: unknown;
}

export interface DashboardStatsResult {
  totalBookmarks: number;
  totalFolders: number;
  addedThisWeek: number;
  deadLinks: number;
  topDomain: string;
  topDomains: Array<{ domain: string; count: number }>;
  folderBreakdown: Array<{
    id: string;
    name: string;
    parent_id: string | null;
    count: number;
  }>;
  timeline: Array<{ date: string; count: number }>;
  tagDistribution: Array<{ name: string; color: string; count: number }>;
}

export interface DomainStatsResult {
  domain: string;
  iconUrl: string | null;
  totalBookmarks: number;
  totalVisits: number;
  lastVisitedAt: number | null;
  foldersCount: number;
  folderDistribution: Array<{ id: string; name: string; count: number }>;
  healthCounts: { alive: number; dead: number; pending: number };
  tagDistribution: Array<{ name: string; color: string; count: number }>;
  mostAccessed: BookmarkWithDetails[];
  recentlyAdded: BookmarkWithDetails[];
  timeline: Array<{ date: string; count: number }>;
  bookmarks: BookmarkWithDetails[];
}

export interface GraphNodeDTO {
  id: string;
  label: string;
  type: "domain" | "folder" | "bookmark" | "tag";
  color: string;
  size: number;
  data?: unknown;
}

export interface GraphEdgeDTO {
  id: string;
  source: string;
  target: string;
  type: string;
  color: string;
}

export interface GraphDataResult {
  nodes: GraphNodeDTO[];
  edges: GraphEdgeDTO[];
  summary: {
    totalNodes: number;
    totalEdges: number;
    domains: number;
    folders: number;
    bookmarks: number;
    tags: number;
  };
}

export interface ShareRecordDTO {
  id: string;
  userId: string;
  folderId: string;
  shareToken: string;
  hasPassword: boolean;
  isPasswordProtected?: boolean;
  expiresAt: number | null;
  viewCount: number;
  createdAt: number;
  updatedAt: number;
  folderName?: string;
  folderIcon?: string;
  folderColor?: string;
  itemsCount?: number;
}

export interface ShareLookupResult {
  share: {
    id: string;
    userId: string;
    folderId: string;
    shareToken: string;
    passwordHash: string | null;
    expiresAt: number | null;
    viewCount: number;
    createdAt: number;
    updatedAt: number;
  };
  folder: {
    id: string;
    name: string;
    icon: string;
    color: string;
  };
  bookmarks: BookmarkWithDetails[];
}

export interface SmartCollectionRecord {
  id: string;
  userId?: string;
  user_id?: string;
  name: string;
  icon: string;
  color: string;
  rules_json: string;
  created_at: number;
}

export interface ImportBatchFolderItem {
  name: string;
}

export interface ImportBatchBookmarkItem {
  url: string;
  canonicalUrl: string;
  title: string;
  description?: string;
  domain: string;
  iconUrl?: string | null;
  folderName?: string | null;
  folderId?: string | null;
  isFavorite?: boolean;
  tagNames?: string[];
}

export interface ImportBatchResult {
  importedCount: number;
  createdFoldersCount: number;
}

export interface StashTabsResult {
  folder: Folder;
  bookmarksCount: number;
}

export interface UserStatsSummary {
  foldersCount: number;
  bookmarksCount: number;
}

/**
 * Canonical storage interface implemented identically by SqliteRepository (local dev/tests)
 * and PostgresRepository (production source of truth via DATABASE_URL).
 */
export interface IRepository {
  // User operations
  ensureDefaultUser(): Promise<void>;
  ensureUser(
    userId: string,
    email?: string,
    displayName?: string,
    avatarUrl?: string,
    username?: string
  ): Promise<void>;
  getUserByUsername(username: string): Promise<User | null>;
  getUserById(id: string): Promise<User | null>;
  recordUserLogin(userId: string): Promise<void>;
  isUsernameTaken(username: string, excludeUserId?: string): Promise<boolean>;
  updateUserProfile(
    userId: string,
    updates: {
      username?: string;
      email?: string;
      displayName?: string;
      avatarUrl?: string;
    }
  ): Promise<void>;
  getUserCounts(userId: string): Promise<UserStatsSummary>;
  ensureUserStarterData(userId: string): Promise<void>;
  ensureAdminStarterData(userId: string): Promise<void>;

  // Folder operations
  ensureUnsortedFolder(userId: string): Promise<Folder>;
  getAllFolders(userId: string): Promise<Folder[]>;
  getFolderById(id: string, userId: string): Promise<Folder | null>;
  getDescendantFolderIds(folderId: string, userId: string): Promise<string[]>;
  getFolderPath(folderId: string | null, userId: string): Promise<string>;
  getFolderTree(userId: string): Promise<FolderTreeNode[]>;
  createFolder(data: CreateFolderInput): Promise<Folder>;
  updateFolder(
    id: string,
    userId: string,
    updates: UpdateFolderInput
  ): Promise<Folder | null>;
  reorderFolderRelative(
    folderId: string,
    targetFolderId: string,
    dropPosition: "before" | "after",
    userId: string
  ): Promise<boolean>;
  copyFolder(
    folderId: string,
    targetParentId: string | null,
    userId: string,
    customName?: string
  ): Promise<Folder>;
  deleteFolder(
    id: string,
    userId: string,
    mode?: "move_up" | "delete_all"
  ): Promise<boolean>;

  // Bookmark operations
  findDuplicate(
    canonicalUrl: string,
    userId: string
  ): Promise<(Bookmark & { folderName?: string }) | null>;
  checkDuplicateUrl(
    rawUrl: string,
    userId: string
  ): Promise<{ exists: boolean; bookmark?: BookmarkWithDetails }>;
  getBookmarks(options: GetBookmarksOptions): Promise<BookmarkWithDetails[]>;
  getBookmarksPaginated(
    options: GetBookmarksOptions
  ): Promise<PaginatedBookmarksResult>;
  getBookmarkById(
    bookmarkId: string,
    userId: string
  ): Promise<BookmarkWithDetails | undefined>;
  createBookmark(data: CreateBookmarkInput): Promise<BookmarkWithDetails>;
  updateBookmark(
    id: string,
    userId: string,
    updates: UpdateBookmarkInput
  ): Promise<BookmarkWithDetails | null>;
  deleteBookmark(id: string, userId: string): Promise<boolean>;
  attachTagsToBookmark(
    bookmarkId: string,
    tagNames: string[],
    userId: string
  ): Promise<void>;
  copyBookmark(
    bookmarkId: string,
    targetFolderId: string | null,
    userId: string,
    customTitle?: string
  ): Promise<BookmarkWithDetails>;
  bulkCopyBookmarks(
    bookmarkIds: string[],
    targetFolderId: string | null,
    userId: string
  ): Promise<{ copiedCount: number }>;
  bulkUpdate(
    ids: string[],
    updates: BulkUpdateBookmarkInput,
    userId: string
  ): Promise<void>;
  bulkDelete(ids: string[], userId: string): Promise<void>;
  recordVisit(bookmarkId: string, userId: string): Promise<boolean>;
  stashOpenTabs(
    userId: string,
    folderName: string,
    tabs: Array<{ title?: string; url: string }>,
    options?: { color?: string; icon?: string }
  ): Promise<StashTabsResult | null>;
  importBatch(
    userId: string,
    items: ImportBatchBookmarkItem[],
    folderNamesToEnsure?: string[]
  ): Promise<ImportBatchResult>;

  // Recycle Bin
  getRecycleBinRetentionDays(userId?: string): Promise<number>;
  setRecycleBinRetentionDays(days: number, userId?: string): Promise<void>;
  getRecycleBinItems(userId: string): Promise<RecycleBinEntry[]>;
  restoreRecycleBinItem(
    id: string,
    userId: string
  ): Promise<RestoreRecycleBinResult>;
  permanentlyDeleteRecycleBinItem(id: string, userId: string): Promise<boolean>;
  emptyRecycleBin(userId: string): Promise<void>;

  // Analytics & Tags
  getDashboardStats(
    userId: string,
    folderId?: string | null,
    includeSubfolders?: boolean
  ): Promise<DashboardStatsResult>;
  getDomainStats(domain: string, userId: string): Promise<DomainStatsResult>;
  getGraphData(options: {
    mode: "global" | "folder" | "domain";
    folderId?: string | null;
    domain?: string | null;
    depth?: number;
    userId: string;
  }): Promise<GraphDataResult>;
  getTags(userId: string): Promise<Tag[]>;

  // Feedback
  createFeedback(data: {
    userId: string;
    userEmail?: string;
    userName?: string;
    userAvatar?: string | null;
    title: string;
    message: string;
    category: string;
  }): Promise<Feedback>;
  getFeedbacks(userId?: string): Promise<FeedbackWithReplies[]>;
  addFeedbackReply(data: {
    feedbackId: string;
    userId: string;
    userEmail?: string;
    userName?: string;
    userAvatar?: string | null;
    isAdmin: boolean;
    message: string;
  }): Promise<FeedbackReply | null>;
  updateFeedbackStatus(feedbackId: string, status: string): Promise<boolean>;
  deleteFeedback(feedbackId: string): Promise<boolean>;

  // Smart Collections
  getSmartCollections(userId: string): Promise<SmartCollectionRecord[]>;
  createSmartCollection(
    userId: string,
    data: { name: string; icon?: string; color?: string; rulesJson: string }
  ): Promise<SmartCollectionRecord>;
  deleteSmartCollection(id: string, userId: string): Promise<boolean>;

  // Shares
  createOrUpdateShare(
    userId: string,
    folderId: string,
    options?: { passwordHash?: string | null; expiresAt?: number | null }
  ): Promise<ShareRecordDTO>;
  upgradeSharePasswordHash(
    shareId: string,
    newPasswordHash: string
  ): Promise<boolean>;
  getUserShares(userId: string): Promise<ShareRecordDTO[]>;
  getShareByToken(shareToken: string): Promise<ShareLookupResult | null>;
  revokeShare(userId: string, folderIdOrToken: string): Promise<boolean>;
  incrementShareView(shareToken: string): Promise<void>;
  deleteUserAccount(userId: string): Promise<boolean>;
}
