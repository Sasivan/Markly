import { BookmarkRepository } from "./repository";
import type { IRepository } from "./types";

export class SqliteRepository implements IRepository {
  async ensureDefaultUser() {
    BookmarkRepository.ensureDefaultUser();
  }

  async ensureUser(
    userId: string,
    email?: string,
    displayName?: string,
    avatarUrl?: string,
    username?: string
  ) {
    BookmarkRepository.ensureUser(userId, email, displayName, avatarUrl, username);
  }

  async getUserByUsername(username: string) {
    return BookmarkRepository.getUserByUsername(username) || null;
  }

  async getUserById(id: string) {
    return BookmarkRepository.getUserById(id) || null;
  }

  async recordUserLogin(userId: string) {
    BookmarkRepository.recordUserLogin(userId);
  }

  async isUsernameTaken(username: string, excludeUserId?: string) {
    return BookmarkRepository.isUsernameTaken(username, excludeUserId);
  }

  async updateUserProfile(
    userId: string,
    updates: {
      username?: string;
      email?: string;
      displayName?: string;
      avatarUrl?: string;
    }
  ) {
    BookmarkRepository.updateUserProfile(userId, updates);
  }

  async getUserCounts(userId: string) {
    return BookmarkRepository.getUserCounts(userId);
  }

  async ensureUserStarterData(userId: string) {
    BookmarkRepository.ensureUserStarterData(userId);
  }

  async ensureAdminStarterData(userId: string) {
    BookmarkRepository.ensureAdminStarterData(userId);
  }

  async ensureUnsortedFolder(userId: string) {
    return BookmarkRepository.ensureUnsortedFolder(userId);
  }

  async getAllFolders(userId: string) {
    return BookmarkRepository.getAllFolders(userId);
  }

  async getFolderById(id: string, userId: string) {
    return BookmarkRepository.getFolderById(id, userId);
  }

  async getDescendantFolderIds(folderId: string, userId: string) {
    return BookmarkRepository.getDescendantFolderIds(folderId, userId);
  }

  async getFolderPath(folderId: string | null, userId: string) {
    return BookmarkRepository.getFolderPath(folderId, userId);
  }

  async getFolderTree(userId: string) {
    return BookmarkRepository.getFolderTree(userId);
  }

  async createFolder(data: Parameters<IRepository["createFolder"]>[0]) {
    return BookmarkRepository.createFolder(data);
  }

  async updateFolder(
    id: string,
    userId: string,
    updates: Parameters<IRepository["updateFolder"]>[2]
  ) {
    return BookmarkRepository.updateFolder(id, userId, updates);
  }

  async reorderFolderRelative(
    folderId: string,
    targetFolderId: string,
    dropPosition: "before" | "after",
    userId: string
  ) {
    return BookmarkRepository.reorderFolderRelative(
      folderId,
      targetFolderId,
      dropPosition,
      userId
    );
  }

  async copyFolder(
    folderId: string,
    targetParentId: string | null,
    userId: string,
    customName?: string
  ) {
    return BookmarkRepository.copyFolder(folderId, targetParentId, userId, customName);
  }

  async deleteFolder(
    id: string,
    userId: string,
    mode: "move_up" | "delete_all" = "move_up"
  ) {
    return BookmarkRepository.deleteFolder(id, userId, mode);
  }

  async findDuplicate(canonicalUrl: string, userId: string) {
    return BookmarkRepository.findDuplicate(canonicalUrl, userId);
  }

  async checkDuplicateUrl(rawUrl: string, userId: string) {
    return BookmarkRepository.checkDuplicateUrl(rawUrl, userId);
  }

  async getBookmarks(options: Parameters<IRepository["getBookmarks"]>[0]) {
    return BookmarkRepository.getBookmarks(options);
  }

  async getBookmarksPaginated(
    options: Parameters<IRepository["getBookmarksPaginated"]>[0]
  ) {
    return BookmarkRepository.getBookmarksPaginated(options);
  }

  async getBookmarkById(bookmarkId: string, userId: string) {
    return BookmarkRepository.getBookmarkById(bookmarkId, userId);
  }

  async createBookmark(data: Parameters<IRepository["createBookmark"]>[0]) {
    return BookmarkRepository.createBookmark(data);
  }

  async updateBookmark(
    id: string,
    userId: string,
    updates: Parameters<IRepository["updateBookmark"]>[2]
  ) {
    return BookmarkRepository.updateBookmark(id, userId, updates);
  }

  async deleteBookmark(id: string, userId: string) {
    return BookmarkRepository.deleteBookmark(id, userId);
  }

  async attachTagsToBookmark(bookmarkId: string, tagNames: string[], userId: string) {
    BookmarkRepository.attachTagsToBookmark(bookmarkId, tagNames, userId);
  }

  async copyBookmark(
    bookmarkId: string,
    targetFolderId: string | null,
    userId: string,
    customTitle?: string
  ) {
    return BookmarkRepository.copyBookmark(
      bookmarkId,
      targetFolderId,
      userId,
      customTitle
    );
  }

  async bulkCopyBookmarks(
    bookmarkIds: string[],
    targetFolderId: string | null,
    userId: string
  ) {
    return BookmarkRepository.bulkCopyBookmarks(bookmarkIds, targetFolderId, userId);
  }

  async bulkUpdate(
    ids: string[],
    updates: Parameters<IRepository["bulkUpdate"]>[1],
    userId: string
  ) {
    await BookmarkRepository.bulkUpdate(ids, updates, userId);
  }

  async bulkDelete(ids: string[], userId: string) {
    await BookmarkRepository.bulkDelete(ids, userId);
  }

  async recordVisit(bookmarkId: string, userId: string) {
    return BookmarkRepository.recordVisit(bookmarkId, userId);
  }

  async stashOpenTabs(
    userId: string,
    folderName: string,
    tabs: Array<{ title?: string; url: string }>,
    options?: { color?: string; icon?: string }
  ) {
    return BookmarkRepository.stashOpenTabs(userId, folderName, tabs, options);
  }

  async importBatch(
    userId: string,
    items: Parameters<IRepository["importBatch"]>[1],
    folderNamesToEnsure: string[] = []
  ) {
    return BookmarkRepository.importBatch(userId, items, folderNamesToEnsure);
  }

  async getRecycleBinRetentionDays(userId?: string) {
    return BookmarkRepository.getRecycleBinRetentionDays(userId);
  }

  async setRecycleBinRetentionDays(days: number, userId?: string) {
    BookmarkRepository.setRecycleBinRetentionDays(days, userId);
  }

  async getRecycleBinItems(userId: string) {
    return BookmarkRepository.getRecycleBinItems(userId);
  }

  async restoreRecycleBinItem(id: string, userId: string) {
    return BookmarkRepository.restoreRecycleBinItem(id, userId);
  }

  async permanentlyDeleteRecycleBinItem(id: string, userId: string) {
    return BookmarkRepository.permanentlyDeleteRecycleBinItem(id, userId);
  }

  async emptyRecycleBin(userId: string) {
    await BookmarkRepository.emptyRecycleBin(userId);
  }

  async getDashboardStats(
    userId: string,
    folderId?: string | null,
    includeSubfolders: boolean = false
  ) {
    return BookmarkRepository.getDashboardStats(userId, folderId, includeSubfolders);
  }

  async getDomainStats(domain: string, userId: string) {
    return BookmarkRepository.getDomainStats(domain, userId);
  }

  async getGraphData(options: Parameters<IRepository["getGraphData"]>[0]) {
    return BookmarkRepository.getGraphData(options);
  }

  async getTags(userId: string) {
    return BookmarkRepository.getTags(userId);
  }

  async createFeedback(data: Parameters<IRepository["createFeedback"]>[0]) {
    return BookmarkRepository.createFeedback(data);
  }

  async getFeedbacks(userId?: string) {
    return BookmarkRepository.getFeedbacks(userId);
  }

  async addFeedbackReply(data: Parameters<IRepository["addFeedbackReply"]>[0]) {
    return BookmarkRepository.addFeedbackReply(data);
  }

  async updateFeedbackStatus(feedbackId: string, status: string) {
    return BookmarkRepository.updateFeedbackStatus(feedbackId, status);
  }

  async deleteFeedback(feedbackId: string) {
    return BookmarkRepository.deleteFeedback(feedbackId);
  }

  async getSmartCollections(userId: string) {
    return BookmarkRepository.getSmartCollections(userId);
  }

  async createSmartCollection(
    userId: string,
    data: { name: string; icon?: string; color?: string; rulesJson: string }
  ) {
    return BookmarkRepository.createSmartCollection(userId, data);
  }

  async deleteSmartCollection(id: string, userId: string) {
    return BookmarkRepository.deleteSmartCollection(id, userId);
  }

  async createOrUpdateShare(
    userId: string,
    folderId: string,
    options?: { passwordHash?: string | null; expiresAt?: number | null }
  ) {
    return BookmarkRepository.createOrUpdateShare(userId, folderId, options);
  }

  async upgradeSharePasswordHash(shareId: string, newPasswordHash: string) {
    return BookmarkRepository.upgradeSharePasswordHash(shareId, newPasswordHash);
  }

  async getUserShares(userId: string) {
    return BookmarkRepository.getUserShares(userId);
  }

  async getShareByToken(shareToken: string) {
    return BookmarkRepository.getShareByToken(shareToken);
  }

  async revokeShare(userId: string, folderIdOrToken: string) {
    return BookmarkRepository.revokeShare(userId, folderIdOrToken);
  }

  async incrementShareView(shareToken: string) {
    BookmarkRepository.incrementShareView(shareToken);
  }

  async deleteUserAccount(userId: string) {
    return BookmarkRepository.deleteUserAccount(userId);
  }
}

export const sqliteRepository = new SqliteRepository();
