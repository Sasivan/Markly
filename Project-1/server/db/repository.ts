import * as usersRepo from "./repos/users";
import * as foldersRepo from "./repos/folders";
import * as bookmarksRepo from "./repos/bookmarks";
import * as recycleBinRepo from "./repos/recycle-bin";
import * as analyticsRepo from "./repos/analytics";
import * as feedbackRepo from "./repos/feedback";
import * as sharesRepo from "./repos/shares-and-collections";

export const DEFAULT_USER_ID = usersRepo.DEFAULT_USER_ID;

/**
 * Facade aggregating domain-specific SQLite repositories under `server/db/repos/`.
 * Preserves full static API compatibility for `SqliteRepository` and tests.
 */
export class BookmarkRepository {
  static ensureDefaultUser = usersRepo.ensureDefaultUser;
  static ensureUser = usersRepo.ensureUser;
  static getUserByUsername = usersRepo.getUserByUsername;
  static getUserById = usersRepo.getUserById;
  static recordUserLogin = usersRepo.recordUserLogin;
  static isUsernameTaken = usersRepo.isUsernameTaken;
  static updateUserProfile = usersRepo.updateUserProfile;
  static ensureUserStarterData = usersRepo.ensureUserStarterData;
  static ensureAdminStarterData = usersRepo.ensureAdminStarterData;
  static getUserCounts = usersRepo.getUserCounts;
  static deleteUserAccount = usersRepo.deleteUserAccount;

  static ensureUnsortedFolder = foldersRepo.ensureUnsortedFolder;
  static getAllFolders = foldersRepo.getAllFolders;
  static getFolderById = foldersRepo.getFolderById;
  static getDescendantFolderIds = foldersRepo.getDescendantFolderIds;
  static getFolderPath = foldersRepo.getFolderPath;
  static getFolderTree = foldersRepo.getFolderTree;
  static createFolder = foldersRepo.createFolder;
  static updateFolder = foldersRepo.updateFolder;
  static reorderFolderRelative = foldersRepo.reorderFolderRelative;
  static copyFolder = foldersRepo.copyFolder;
  static deleteFolder = foldersRepo.deleteFolder;

  static findDuplicate = bookmarksRepo.findDuplicate;
  static buildBookmarksWhereClause = bookmarksRepo.buildBookmarksWhereClause;
  static hydrateBookmarkRows = bookmarksRepo.hydrateBookmarkRows;
  static getBookmarks = bookmarksRepo.getBookmarks;
  static getBookmarksPaginated = bookmarksRepo.getBookmarksPaginated;
  static createBookmark = bookmarksRepo.createBookmark;
  static attachTagsToBookmark = bookmarksRepo.attachTagsToBookmark;
  static updateBookmark = bookmarksRepo.updateBookmark;
  static copyBookmark = bookmarksRepo.copyBookmark;
  static bulkCopyBookmarks = bookmarksRepo.bulkCopyBookmarks;
  static deleteBookmark = bookmarksRepo.deleteBookmark;
  static bulkUpdate = bookmarksRepo.bulkUpdate;
  static bulkDelete = bookmarksRepo.bulkDelete;
  static getBookmarkById = bookmarksRepo.getBookmarkById;
  static recordVisit = bookmarksRepo.recordVisit;
  static getTags = bookmarksRepo.getTags;
  static checkDuplicateUrl = bookmarksRepo.checkDuplicateUrl;
  static stashOpenTabs = bookmarksRepo.stashOpenTabs;
  static importBatch = bookmarksRepo.importBatch;

  static getRecycleBinRetentionDays = recycleBinRepo.getRecycleBinRetentionDays;
  static setRecycleBinRetentionDays = recycleBinRepo.setRecycleBinRetentionDays;
  static getRecycleBinItems = recycleBinRepo.getRecycleBinItems;
  static restoreRecycleBinItem = recycleBinRepo.restoreRecycleBinItem;
  static permanentlyDeleteRecycleBinItem = recycleBinRepo.permanentlyDeleteRecycleBinItem;
  static emptyRecycleBin = recycleBinRepo.emptyRecycleBin;

  static getDashboardStats = analyticsRepo.getDashboardStats;
  static getDomainStats = analyticsRepo.getDomainStats;
  static getGraphData = analyticsRepo.getGraphData;

  static createFeedback = feedbackRepo.createFeedback;
  static getFeedbacks = feedbackRepo.getFeedbacks;
  static addFeedbackReply = feedbackRepo.addFeedbackReply;
  static updateFeedbackStatus = feedbackRepo.updateFeedbackStatus;
  static deleteFeedback = feedbackRepo.deleteFeedback;

  static getSmartCollections = sharesRepo.getSmartCollections;
  static createSmartCollection = sharesRepo.createSmartCollection;
  static deleteSmartCollection = sharesRepo.deleteSmartCollection;
  static createOrUpdateShare = sharesRepo.createOrUpdateShare;
  static upgradeSharePasswordHash = sharesRepo.upgradeSharePasswordHash;
  static getUserShares = sharesRepo.getUserShares;
  static getShareByToken = sharesRepo.getShareByToken;
  static revokeShare = sharesRepo.revokeShare;
  static incrementShareView = sharesRepo.incrementShareView;
}

export const FolderRepository = BookmarkRepository;
