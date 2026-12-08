import { getPgDb } from "./pg-client";
import type { IRepository } from "./types";
import {
  createBookmarkWithExec,
  getPgDescendantFolderIds,
  getPgFolderById,
  getPgRecycleBinRetentionDays,
  setPgRecycleBinRetentionDays,
  type PgDb,
} from "./pg/pg-helpers";
import {
  pgDeleteUserAccount,
  pgEnsureAdminStarterData,
  pgEnsureDefaultUser,
  pgEnsureUser,
  pgEnsureUserStarterData,
  pgGetUserById,
  pgGetUserByUsername,
  pgGetUserCounts,
  pgIsUsernameTaken,
  pgRecordUserLogin,
  pgUpdateUserProfile,
} from "./pg/pg-users";
import {
  pgCopyFolder,
  pgCreateFolder,
  pgDeleteFolder,
  pgEnsureUnsortedFolder,
  pgGetAllFolders,
  pgGetFolderPath,
  pgGetFolderTree,
  pgReorderFolderRelative,
  pgUpdateFolder,
} from "./pg/pg-folders";
import {
  pgCheckDuplicateUrl,
  pgFindDuplicate,
  pgGetBookmarkById,
  pgGetBookmarks,
  pgGetBookmarksPaginated,
  pgGetTags,
} from "./pg/pg-bookmark-queries";
import {
  pgAttachTagsToBookmark,
  pgBulkCopyBookmarks,
  pgBulkDelete,
  pgBulkUpdate,
  pgCopyBookmark,
  pgDeleteBookmark,
  pgImportBatch,
  pgRecordVisit,
  pgStashOpenTabs,
  pgUpdateBookmark,
} from "./pg/pg-bookmark-mutations";
import {
  pgEmptyRecycleBin,
  pgGetRecycleBinItems,
  pgPermanentlyDeleteRecycleBinItem,
  pgRestoreRecycleBinItem,
} from "./pg/pg-recycle-bin";
import { pgGetDashboardStats, pgGetDomainStats, pgGetGraphData } from "./pg/pg-analytics";
import {
  pgAddFeedbackReply,
  pgCreateFeedback,
  pgCreateOrUpdateShare,
  pgCreateSmartCollection,
  pgDeleteFeedback,
  pgDeleteSmartCollection,
  pgGetFeedbacks,
  pgGetShareByToken,
  pgGetSmartCollections,
  pgGetUserShares,
  pgIncrementShareView,
  pgRevokeShare,
  pgUpdateFeedbackStatus,
  pgUpgradeSharePasswordHash,
} from "./pg/pg-community";

export class PostgresRepository implements IRepository {
  private readonly overrideDb?: PgDb;

  constructor(customDb?: PgDb) {
    this.overrideDb = customDb;
  }

  private get db(): PgDb {
    return this.overrideDb ?? getPgDb();
  }

  ensureDefaultUser = () => pgEnsureDefaultUser(this.db);
  ensureUser = (userId: string, email?: string, displayName?: string, avatarUrl?: string, username?: string) =>
    pgEnsureUser(this.db, userId, email, displayName, avatarUrl, username);
  getUserByUsername = (username: string) => pgGetUserByUsername(this.db, username);
  getUserById = (id: string) => pgGetUserById(this.db, id);
  recordUserLogin = (userId: string) => pgRecordUserLogin(this.db, userId);
  isUsernameTaken = (username: string, excludeUserId?: string) => pgIsUsernameTaken(this.db, username, excludeUserId);
  updateUserProfile = (userId: string, updates: { username?: string; email?: string; displayName?: string; avatarUrl?: string }) =>
    pgUpdateUserProfile(this.db, userId, updates);
  getUserCounts = (userId: string) => pgGetUserCounts(this.db, userId);
  ensureUserStarterData = (userId: string) => pgEnsureUserStarterData(this.db, userId);
  ensureAdminStarterData = (userId: string) => pgEnsureAdminStarterData(this.db, userId);

  ensureUnsortedFolder = (userId: string) => pgEnsureUnsortedFolder(this.db, userId);
  getAllFolders = (userId: string) => pgGetAllFolders(this.db, userId);
  getFolderById = (id: string, userId: string) => getPgFolderById(this.db, id, userId);
  getDescendantFolderIds = (folderId: string, userId: string) => getPgDescendantFolderIds(this.db, folderId, userId);
  getFolderPath = (folderId: string | null, userId: string) => pgGetFolderPath(this.db, folderId, userId);
  getFolderTree = (userId: string) => pgGetFolderTree(this.db, userId);
  createFolder = (data: Parameters<typeof pgCreateFolder>[1]) => pgCreateFolder(this.db, data);
  updateFolder = (id: string, userId: string, updates: Parameters<typeof pgUpdateFolder>[3]) =>
    pgUpdateFolder(this.db, id, userId, updates);
  reorderFolderRelative = (folderId: string, targetFolderId: string, dropPosition: "before" | "after", userId: string) =>
    pgReorderFolderRelative(this.db, folderId, targetFolderId, dropPosition, userId);
  copyFolder = (folderId: string, targetParentId: string | null, userId: string, customName?: string) =>
    pgCopyFolder(this.db, folderId, targetParentId, userId, customName);
  deleteFolder = (id: string, userId: string, mode: "move_up" | "delete_all" = "move_up") =>
    pgDeleteFolder(this.db, id, userId, mode);

  findDuplicate = (canonicalUrl: string, userId: string) => pgFindDuplicate(this.db, canonicalUrl, userId);
  checkDuplicateUrl = (rawUrl: string, userId: string) => pgCheckDuplicateUrl(this.db, rawUrl, userId);
  getBookmarks = (options: Parameters<typeof pgGetBookmarks>[1]) => pgGetBookmarks(this.db, options);
  getBookmarksPaginated = (options: Parameters<typeof pgGetBookmarksPaginated>[1]) =>
    pgGetBookmarksPaginated(this.db, options);
  getBookmarkById = (bookmarkId: string, userId: string) => pgGetBookmarkById(this.db, bookmarkId, userId);
  createBookmark = (data: Parameters<typeof createBookmarkWithExec>[1]) => createBookmarkWithExec(this.db, data);
  updateBookmark = (id: string, userId: string, updates: Parameters<typeof pgUpdateBookmark>[3]) =>
    pgUpdateBookmark(this.db, id, userId, updates);
  deleteBookmark = (id: string, userId: string) => pgDeleteBookmark(this.db, id, userId);
  attachTagsToBookmark = (bookmarkId: string, tagNames: string[], userId: string) =>
    pgAttachTagsToBookmark(this.db, bookmarkId, tagNames, userId);
  copyBookmark = (bookmarkId: string, targetFolderId: string | null, userId: string, customTitle?: string) =>
    pgCopyBookmark(this.db, bookmarkId, targetFolderId, userId, customTitle);
  bulkCopyBookmarks = (bookmarkIds: string[], targetFolderId: string | null, userId: string) =>
    pgBulkCopyBookmarks(this.db, bookmarkIds, targetFolderId, userId);
  bulkUpdate = (ids: string[], updates: Parameters<typeof pgBulkUpdate>[2], userId: string) =>
    pgBulkUpdate(this.db, ids, updates, userId);
  bulkDelete = (ids: string[], userId: string) => pgBulkDelete(this.db, ids, userId);
  recordVisit = (bookmarkId: string, userId: string) => pgRecordVisit(this.db, bookmarkId, userId);
  stashOpenTabs = (
    userId: string,
    folderName: string,
    tabs: Array<{ title?: string; url: string }>,
    options?: { color?: string; icon?: string }
  ) => pgStashOpenTabs(this.db, userId, folderName, tabs, options);
  importBatch = (
    userId: string,
    items: Parameters<typeof pgImportBatch>[2],
    folderNamesToEnsure?: string[]
  ) => pgImportBatch(this.db, userId, items, folderNamesToEnsure);

  getRecycleBinRetentionDays = (userId?: string) => getPgRecycleBinRetentionDays(this.db, userId);
  setRecycleBinRetentionDays = (days: number, userId?: string) => setPgRecycleBinRetentionDays(this.db, days, userId);
  getRecycleBinItems = (userId: string) => pgGetRecycleBinItems(this.db, userId);
  restoreRecycleBinItem = (id: string, userId: string) => pgRestoreRecycleBinItem(this.db, id, userId);
  permanentlyDeleteRecycleBinItem = (id: string, userId: string) =>
    pgPermanentlyDeleteRecycleBinItem(this.db, id, userId);
  emptyRecycleBin = (userId: string) => pgEmptyRecycleBin(this.db, userId);

  getDashboardStats = (userId: string, folderId?: string | null, includeSubfolders?: boolean) =>
    pgGetDashboardStats(this.db, userId, folderId, includeSubfolders);
  getDomainStats = (domain: string, userId: string) => pgGetDomainStats(this.db, domain, userId);
  getGraphData = (options: Parameters<typeof pgGetGraphData>[1]) => pgGetGraphData(this.db, options);
  getTags = (userId: string) => pgGetTags(this.db, userId);

  createFeedback = (data: Parameters<typeof pgCreateFeedback>[1]) => pgCreateFeedback(this.db, data);
  getFeedbacks = (userId?: string) => pgGetFeedbacks(this.db, userId);
  addFeedbackReply = (data: Parameters<typeof pgAddFeedbackReply>[1]) => pgAddFeedbackReply(this.db, data);
  updateFeedbackStatus = (feedbackId: string, status: string) => pgUpdateFeedbackStatus(this.db, feedbackId, status);
  deleteFeedback = (feedbackId: string) => pgDeleteFeedback(this.db, feedbackId);
  getSmartCollections = (userId: string) => pgGetSmartCollections(this.db, userId);
  createSmartCollection = (userId: string, data: Parameters<typeof pgCreateSmartCollection>[2]) =>
    pgCreateSmartCollection(this.db, userId, data);
  deleteSmartCollection = (id: string, userId: string) => pgDeleteSmartCollection(this.db, id, userId);
  createOrUpdateShare = (
    userId: string,
    folderId: string,
    options?: { passwordHash?: string | null; expiresAt?: number | null }
  ) => pgCreateOrUpdateShare(this.db, userId, folderId, options);
  upgradeSharePasswordHash = (shareId: string, newPasswordHash: string) =>
    pgUpgradeSharePasswordHash(this.db, shareId, newPasswordHash);
  getUserShares = (userId: string) => pgGetUserShares(this.db, userId);
  getShareByToken = (shareToken: string) => pgGetShareByToken(this.db, shareToken);
  revokeShare = (userId: string, folderIdOrToken: string) => pgRevokeShare(this.db, userId, folderIdOrToken);
  incrementShareView = (shareToken: string) => pgIncrementShareView(this.db, shareToken);
  deleteUserAccount = (userId: string) => pgDeleteUserAccount(this.db, userId);
}
