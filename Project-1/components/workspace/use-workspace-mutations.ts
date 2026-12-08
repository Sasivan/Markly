"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import { bookmarksApi, foldersApi, recycleBinApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import { toast } from "@/components/ui/toast";
import { queryKeys } from "@/lib/queries";
import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import { buildTreeFromFolders, type WorkspaceView } from "./workspace-types";

interface UseWorkspaceMutationsArgs {
  userId: string | undefined;
  folders: FolderType[];
  setFolders: React.Dispatch<React.SetStateAction<FolderType[]>>;
  setFolderTree: React.Dispatch<React.SetStateAction<FolderTreeNode[]>>;
  bookmarks: BookmarkWithDetails[];
  setBookmarks: React.Dispatch<React.SetStateAction<BookmarkWithDetails[]>>;
  activeFolderId: string | null;
  setActiveFolderId: React.Dispatch<React.SetStateAction<string | null>>;
  setActiveView: React.Dispatch<React.SetStateAction<WorkspaceView>>;
  setPanelCopyFolder: React.Dispatch<React.SetStateAction<FolderType | null>>;
  refreshData: () => Promise<void>;
}

export function useWorkspaceMutations({
  userId,
  folders,
  setFolders,
  setFolderTree,
  bookmarks,
  setBookmarks,
  activeFolderId,
  setActiveFolderId,
  setActiveView,
  setPanelCopyFolder,
  refreshData,
}: UseWorkspaceMutationsArgs) {
  const queryClient = useQueryClient();

  const handleBookmarkVisit = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      const now = Date.now();
      setBookmarks((prev) =>
        prev.map((b) =>
          b.id === bm.id
            ? { ...b, visitCount: (b.visitCount || 0) + 1, lastVisitedAt: now, lastClickedAt: now }
            : b
        )
      );
      if (!userId) return;
      try {
        await bookmarksApi.recordVisit(bm.id);
      } catch (err) {
        clientLog.error("Visit recording error:", err);
      }
    },
    [userId, setBookmarks]
  );

  const handleCreateFolderOptimistic = React.useCallback(
    async (name: string, icon: string, color: string, parentId?: string | null) => {
      const cleanParentId = parentId === "null" || parentId === "" || !parentId ? null : parentId;
      const folderId = userId
        ? `fld_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
        : `fld_guest_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const optimisticFolder: FolderType = {
        id: folderId,
        userId: userId || "guest",
        parentId: cleanParentId,
        name: name.trim() || "New Folder",
        icon: icon || "folder",
        color: color || DEFAULT_FOLDER_COLOR,
        position: folders.filter((f) => f.parentId === cleanParentId).length,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const updatedFolders = [...folders, optimisticFolder];
      setFolders(updatedFolders);
      setFolderTree(buildTreeFromFolders(updatedFolders, bookmarks));
      setActiveFolderId(folderId);
      setActiveView("all");

      if (!userId) return;
      try {
        const data = await foldersApi.create({
          id: folderId,
          name: name.trim() || "New Folder",
          parentId: cleanParentId,
          icon: icon || "folder",
          color: color || DEFAULT_FOLDER_COLOR,
        });
        if (data.success && data.folder) {
          const realFolder = data.folder as FolderType;
          setFolders((prev) => prev.map((f) => (f.id === folderId ? realFolder : f)));
        }
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        clientLog.error("Create folder error:", err);
      }
    },
    [folders, bookmarks, userId, setFolders, setFolderTree, setActiveFolderId, setActiveView]
  );

  const handleDeleteFolderOptimistic = React.useCallback(
    async (folderId: string, mode: "move_up" | "delete_all" = "delete_all") => {
      const getDescendants = (pId: string): string[] => {
        const kids = folders.filter((f) => f.parentId === pId).map((f) => f.id);
        return [pId, ...kids.flatMap(getDescendants)];
      };
      const toDeleteIds = new Set(getDescendants(folderId));
      const remainingBookmarks = bookmarks.filter((b) => !b.folderId || !toDeleteIds.has(b.folderId));
      setBookmarks(remainingBookmarks);

      const nextFolders = folders.filter((f) => !toDeleteIds.has(f.id));
      setFolders(nextFolders);
      setFolderTree(buildTreeFromFolders(nextFolders, remainingBookmarks));

      if (activeFolderId && toDeleteIds.has(activeFolderId)) {
        setActiveFolderId(null);
        setActiveView("collections");
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete("folderId");
          url.searchParams.set("view", "collections");
          window.history.replaceState({ view: "collections", folderId: null }, "", url.pathname + url.search);
        } catch {}
      }

      if (!userId) return;
      try {
        await foldersApi.remove(folderId, mode);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        clientLog.error("Delete folder error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, activeFolderId, userId, refreshData, setBookmarks, setFolders, setFolderTree, setActiveFolderId, setActiveView]
  );

  const handleRenameFolderOptimistic = React.useCallback(
    async (folderId: string, newName: string) => {
      const updated = folders.map((f) => (f.id === folderId ? { ...f, name: newName, updatedAt: Date.now() } : f));
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));
      if (!userId) return;
      try {
        await foldersApi.update(folderId, { name: newName });
      } catch (err) {
        clientLog.error("Rename folder error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, userId, refreshData, setFolders, setFolderTree]
  );

  const handleCustomizeFolderOptimistic = React.useCallback(
    async (folderId: string, updates: { name: string; icon: string; color: string }) => {
      const updated = folders.map((f) => (f.id === folderId ? { ...f, ...updates, updatedAt: Date.now() } : f));
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      window.dispatchEvent(new CustomEvent("markly-icon-changed", { detail: { icon: updates.icon } }));
      try {
        await foldersApi.update(folderId, updates);
      } catch (err) {
        clientLog.error("Customize folder error:", err);
      }
    },
    [folders, bookmarks, setFolders, setFolderTree]
  );

  const handleMoveFolderOptimistic = React.useCallback(
    async (folderId: string, newParentId: string | null) => {
      const updated = folders.map((f) =>
        f.id === folderId ? { ...f, parentId: newParentId, updatedAt: Date.now() } : f
      );
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));
      if (!userId) return;
      try {
        await foldersApi.reorder({
          folderId,
          targetFolderId: newParentId,
          dropPosition: newParentId ? "inside" : "root",
        });
        refreshData();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        clientLog.error("Move folder error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, userId, refreshData, setFolders, setFolderTree]
  );

  const handleCopyFolder = React.useCallback(
    async (folderId: string, targetParentId: string | null, customName?: string) => {
      try {
        const data = await foldersApi.copy(folderId, { targetParentId, name: customName });
        if (data.success) {
          refreshData();
          setPanelCopyFolder(null);
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
          }
        }
      } catch (err) {
        clientLog.error("Copy folder error:", err);
      }
    },
    [refreshData, setPanelCopyFolder]
  );

  const handleSaveCollectionOptimistic = React.useCallback(
    async (folderId: string, updates: { name: string; icon: string; color: string; parentId?: string | null }) => {
      const updated = folders.map((f) =>
        f.id === folderId
          ? {
              ...f,
              name: updates.name,
              icon: updates.icon,
              color: updates.color,
              parentId: updates.parentId !== undefined ? updates.parentId : f.parentId,
              updatedAt: Date.now(),
            }
          : f
      );
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));
      if (!userId) return;
      try {
        const existing = folders.find((f) => f.id === folderId);
        if (updates.parentId !== undefined && updates.parentId !== existing?.parentId) {
          await foldersApi.reorder({
            folderId,
            targetFolderId: updates.parentId,
            dropPosition: updates.parentId ? "inside" : "root",
          });
        }
        await foldersApi.update(folderId, {
          name: updates.name,
          icon: updates.icon,
          color: updates.color,
          parentId: updates.parentId,
        });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        clientLog.error("Save collection error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, userId, refreshData, setFolders, setFolderTree]
  );

  const handleDeleteBookmarkOptimistic = React.useCallback(
    async (id: string) => {
      const removed = bookmarks.find((b) => b.id === id);
      setBookmarks((prev) => prev.filter((b) => b.id !== id));

      const showUndoToast = () => {
        if (!removed) return;
        toast.add({
          title: "Bookmark moved to recycle bin",
          description: removed.title,
          type: "info",
          actionProps: {
            children: "Undo",
            onClick: async () => {
              setBookmarks((prev) => (prev.some((b) => b.id === id) ? prev : [removed, ...prev]));
              if (userId) {
                try {
                  const listRes = await recycleBinApi.list();
                  const entry = (listRes.items || []).find((it) => it.itemId === id);
                  if (entry) {
                    await recycleBinApi.restore(entry.id);
                    await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
                    window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
                  } else {
                    refreshData();
                  }
                } catch {
                  refreshData();
                }
              }
              toast.add({ title: "Bookmark restored", description: removed.title, type: "success" });
            },
          },
        });
      };

      if (!userId) {
        showUndoToast();
        return;
      }
      try {
        await bookmarksApi.remove(id);
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
        }
        showUndoToast();
      } catch (err) {
        clientLog.error("Delete bookmark error:", err);
        toast.add({ title: "Could not delete bookmark", description: "Restoring previous list.", type: "error" });
        refreshData();
      }
    },
    [bookmarks, userId, queryClient, refreshData, setBookmarks]
  );

  const handleToggleFavoriteOptimistic = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      const nextFav = !bm.isFavorite;
      setBookmarks((prev) => prev.map((b) => (b.id === bm.id ? { ...b, isFavorite: nextFav } : b)));
      if (!userId) return;
      try {
        await bookmarksApi.update(bm.id, { isFavorite: nextFav });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      } catch (e) {
        clientLog.error("Toggle favorite error:", e);
        refreshData();
      }
    },
    [userId, queryClient, refreshData, setBookmarks]
  );

  const handleToggleArchiveOptimistic = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      const nextArchive = !bm.isArchived;
      setBookmarks((prev) => prev.map((b) => (b.id === bm.id ? { ...b, isArchived: nextArchive } : b)));
      if (!userId) return;
      try {
        await bookmarksApi.update(bm.id, { isArchived: nextArchive });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      } catch (e) {
        clientLog.error("Toggle archive error:", e);
        refreshData();
      }
    },
    [userId, queryClient, refreshData, setBookmarks]
  );

  const handleMoveBookmarkOptimistic = React.useCallback(
    async (bookmarkId: string, folderId: string | null) => {
      const previous = bookmarks.find((b) => b.id === bookmarkId);
      const previousFolderId = previous?.folderId ?? null;
      const targetFolderName = folderId
        ? folders.find((f) => f.id === folderId)?.name || "selected folder"
        : "Unsorted";

      setBookmarks((prev) => prev.map((b) => (b.id === bookmarkId ? { ...b, folderId } : b)));

      const showMoveToast = () => {
        if (!previous || previousFolderId === folderId) return;
        toast.add({
          title: `Moved to ${targetFolderName}`,
          description: previous.title,
          type: "info",
          actionProps: {
            children: "Undo",
            onClick: async () => {
              setBookmarks((prev) =>
                prev.map((b) => (b.id === bookmarkId ? { ...b, folderId: previousFolderId } : b))
              );
              if (userId) {
                try {
                  await bookmarksApi.update(bookmarkId, { folderId: previousFolderId });
                  await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
                } catch {
                  refreshData();
                }
              }
            },
          },
        });
      };

      if (!userId) {
        showMoveToast();
        return;
      }
      try {
        await bookmarksApi.update(bookmarkId, { folderId });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
        showMoveToast();
      } catch (e) {
        clientLog.error("Move bookmark error:", e);
        toast.add({ title: "Could not move bookmark", description: "Reverting change.", type: "error" });
        refreshData();
      }
    },
    [bookmarks, folders, userId, queryClient, refreshData, setBookmarks]
  );

  const runBulkAction = React.useCallback(
    async (
      action: "delete" | "move" | "favorite" | "archive",
      ids: string[],
      extra: { folderId?: string | null; isFavorite?: boolean; isArchived?: boolean },
      updater: (prev: BookmarkWithDetails[]) => BookmarkWithDetails[]
    ) => {
      setBookmarks(updater);
      if (!userId) return;
      try {
        await bookmarksApi.bulkAction({ action, ids, ...extra });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(action === "delete" ? "markly-recycle-bin-updated" : "markly-workspace-updated")
          );
        }
      } catch (err) {
        clientLog.error(`Bulk ${action} error:`, err);
        refreshData();
      }
    },
    [userId, queryClient, refreshData, setBookmarks]
  );

  const handleBulkDeleteBookmarksOptimistic = React.useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      const removedList = bookmarks.filter((b) => idSet.has(b.id));
      await runBulkAction("delete", ids, {}, (prev) => prev.filter((b) => !idSet.has(b.id)));
      if (removedList.length > 0) {
        toast.add({
          title: `${removedList.length} ${removedList.length === 1 ? "bookmark" : "bookmarks"} deleted`,
          description: "Moved to recycle bin.",
          type: "info",
          actionProps: {
            children: "Undo",
            onClick: async () => {
              setBookmarks((prev) => {
                const existing = new Set(prev.map((b) => b.id));
                return [...removedList.filter((b) => !existing.has(b.id)), ...prev];
              });
              if (userId) {
                try {
                  const listRes = await recycleBinApi.list();
                  const entries = (listRes.items || []).filter((it) => idSet.has(it.itemId));
                  await Promise.all(entries.map((entry) => recycleBinApi.restore(entry.id)));
                  await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
                  window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
                } catch {
                  refreshData();
                }
              }
            },
          },
        });
      }
    },
    [bookmarks, queryClient, refreshData, runBulkAction, setBookmarks, userId]
  );

  const handleBulkMoveBookmarksOptimistic = React.useCallback(
    async (ids: string[], folderId: string | null) => {
      const idSet = new Set(ids);
      const previousFolders = new Map(
        bookmarks.filter((b) => idSet.has(b.id)).map((b) => [b.id, b.folderId ?? null])
      );
      const targetName = folderId
        ? folders.find((f) => f.id === folderId)?.name || "selected folder"
        : "Unsorted";

      await runBulkAction("move", ids, { folderId }, (prev) =>
        prev.map((b) => (idSet.has(b.id) ? { ...b, folderId } : b))
      );

      if (ids.length > 0) {
        toast.add({
          title: `${ids.length} ${ids.length === 1 ? "bookmark" : "bookmarks"} moved to ${targetName}`,
          type: "info",
          actionProps: {
            children: "Undo",
            onClick: async () => {
              setBookmarks((prev) =>
                prev.map((b) =>
                  previousFolders.has(b.id) ? { ...b, folderId: previousFolders.get(b.id) ?? null } : b
                )
              );
              if (userId) {
                try {
                  await Promise.all(
                    Array.from(previousFolders.entries()).map(([bId, prevFolder]) =>
                      bookmarksApi.update(bId, { folderId: prevFolder })
                    )
                  );
                  await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
                } catch {
                  refreshData();
                }
              }
            },
          },
        });
      }
    },
    [bookmarks, folders, queryClient, refreshData, runBulkAction, setBookmarks, userId]
  );

  const handleBulkFavoriteBookmarksOptimistic = React.useCallback(
    async (ids: string[], isFavorite: boolean) => {
      const idSet = new Set(ids);
      await runBulkAction("favorite", ids, { isFavorite }, (prev) =>
        prev.map((b) => (idSet.has(b.id) ? { ...b, isFavorite } : b))
      );
    },
    [runBulkAction]
  );

  const handleBulkArchiveBookmarksOptimistic = React.useCallback(
    async (ids: string[], isArchived: boolean) => {
      const idSet = new Set(ids);
      await runBulkAction("archive", ids, { isArchived }, (prev) =>
        prev.map((b) => (idSet.has(b.id) ? { ...b, isArchived } : b))
      );
    },
    [runBulkAction]
  );

  return {
    handleBookmarkVisit,
    handleCreateFolderOptimistic,
    handleDeleteFolderOptimistic,
    handleRenameFolderOptimistic,
    handleCustomizeFolderOptimistic,
    handleMoveFolderOptimistic,
    handleCopyFolder,
    handleSaveCollectionOptimistic,
    handleDeleteBookmarkOptimistic,
    handleToggleFavoriteOptimistic,
    handleToggleArchiveOptimistic,
    handleMoveBookmarkOptimistic,
    handleBulkDeleteBookmarksOptimistic,
    handleBulkMoveBookmarksOptimistic,
    handleBulkFavoriteBookmarksOptimistic,
    handleBulkArchiveBookmarksOptimistic,
  };
}
