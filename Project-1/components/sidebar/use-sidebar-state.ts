"use client";

import * as React from "react";
import { apiRequest, bookmarksApi, foldersApi, smartCollectionsApi } from "@/lib/api";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import {
  STORAGE_KEYS,
  getStorageJSON,
  getStorageString,
  setStorageBoolean,
  setStorageJSON,
  setStorageString,
} from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import type { Folder as FolderType, FolderTreeNode } from "@/server/db/schema";
import type { WorkspaceView } from "@/components/workspace/workspace-types";

export interface SavedSearchItem {
  id: string;
  name: string;
  query: string;
}

export interface SmartCollectionItem {
  id: string;
  name?: string;
  rulesJson: string | Record<string, unknown>;
}

type FolderWithParentCompat = FolderType & { parent_id?: string | null };

export function useSidebarState({
  folderTree,
  folders,
  activeFolderId,
  activeView,
  controlledCollapsed,
  onToggleCollapse,
  onSelectFolder,
  onSelectView,
  onRefreshData,
  onCreateFolder,
  onDeleteFolder,
  onRenameFolder,
  onCustomizeFolder,
}: {
  folderTree: FolderTreeNode[];
  folders: FolderType[];
  activeFolderId: string | null;
  activeView: WorkspaceView;
  controlledCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onSelectView: (view: WorkspaceView) => void;
  onRefreshData: () => void;
  onCreateFolder?: (name: string, icon: string, color: string, parentId?: string | null) => Promise<void>;
  onDeleteFolder?: (folderId: string, mode: "move_up" | "delete_all") => Promise<void>;
  onRenameFolder?: (folderId: string, newName: string) => Promise<void>;
  onCustomizeFolder?: (folderId: string, updates: { name: string; icon: string; color: string }) => Promise<void>;
}) {
  const [internalCollapsed, setInternalCollapsed] = React.useState(false);
  const [isPhone, setIsPhone] = React.useState(false);
  const [phoneExpanded, setPhoneExpanded] = React.useState(false);

  const collapsed = isPhone
    ? !phoneExpanded
    : controlledCollapsed !== undefined
    ? controlledCollapsed
    : internalCollapsed;

  const setCollapsed = React.useCallback(
    (val: boolean | ((prev: boolean) => boolean)) => {
      if (isPhone) {
        setPhoneExpanded((prevExpanded) => {
          const prevCollapsed = !prevExpanded;
          const nextCollapsed = typeof val === "function" ? val(prevCollapsed) : val;
          return !nextCollapsed;
        });
        return;
      }
      if (onToggleCollapse) {
        onToggleCollapse();
      } else {
        setInternalCollapsed((prev) => {
          const next = typeof val === "function" ? val(prev) : val;
          setStorageBoolean(STORAGE_KEYS.sidebarCollapsed, next);
          return next;
        });
      }
    },
    [isPhone, onToggleCollapse]
  );

  const [sidebarWidth, setSidebarWidth] = React.useState(260);
  const [isResizing, setIsResizing] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = () => setIsPhone(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const lastNavigation = React.useRef(`${activeView}|${activeFolderId ?? ""}`);
  React.useEffect(() => {
    const key = `${activeView}|${activeFolderId ?? ""}`;
    if (isPhone && phoneExpanded && key !== lastNavigation.current) setCollapsed(true);
    lastNavigation.current = key;
  }, [activeView, activeFolderId, isPhone, phoneExpanded, setCollapsed]);

  React.useEffect(() => {
    if (!isPhone || collapsed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCollapsed(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPhone, collapsed, setCollapsed]);

  const [sidebarPage, setSidebarPageState] = React.useState<"nav" | "folders">(() => {
    const stored = getStorageString(STORAGE_KEYS.sidebarPage);
    return stored === "nav" || stored === "folders" ? stored : "nav";
  });

  const setSidebarPage = (page: "nav" | "folders") => {
    setSidebarPageState(page);
    setStorageString(STORAGE_KEYS.sidebarPage, page);
  };

  const [globalForceExpanded, setGlobalForceExpanded] = React.useState<boolean | null>(null);
  const [isAllFoldersExpanded, setIsAllFoldersExpanded] = React.useState(true);

  const handleToggleAllFolders = () => {
    const next = !isAllFoldersExpanded;
    setIsAllFoldersExpanded(next);
    setGlobalForceExpanded(next);
  };

  const [folderFilterQuery, setFolderFilterQuery] = React.useState("");

  const filteredFolderTree = React.useMemo(() => {
    if (!folderFilterQuery.trim()) return folderTree;
    const q = folderFilterQuery.toLowerCase();
    function filterNode(node: FolderTreeNode): FolderTreeNode | null {
      const selfMatch = node.name.toLowerCase().includes(q);
      const filteredChildren = (node.children || []).map(filterNode).filter(Boolean) as FolderTreeNode[];
      if (selfMatch || filteredChildren.length > 0) {
        return { ...node, children: filteredChildren };
      }
      return null;
    }
    return folderTree.map(filterNode).filter(Boolean) as FolderTreeNode[];
  }, [folderTree, folderFilterQuery]);

  const [addFolderModalOpen, setAddFolderModalOpen] = React.useState(false);
  const [addFolderParentId, setAddFolderParentId] = React.useState<string | null>(null);
  const [customizeFolder, setCustomizeFolder] = React.useState<FolderType | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<FolderType | null>(null);
  const [moveTarget, setMoveTarget] = React.useState<FolderTreeNode | null>(null);
  const [copyTarget, setCopyTarget] = React.useState<FolderTreeNode | null>(null);
  const [isRootDragOver, setIsRootDragOver] = React.useState(false);
  const [customAvatar, setCustomAvatar] = React.useState<string | null>(null);
  const [sharedCount, setSharedCount] = React.useState(0);

  React.useEffect(() => {
    const updateCount = () => {
      const list = getStorageJSON<unknown[]>(STORAGE_KEYS.sharedFolders, []);
      setSharedCount(Array.isArray(list) ? list.length : 0);
    };
    updateCount();
    window.addEventListener("markly-shared-updated", updateCount);
    return () => window.removeEventListener("markly-shared-updated", updateCount);
  }, []);

  React.useEffect(() => {
    const stored = getStorageString(STORAGE_KEYS.userAvatar);
    if (stored) setCustomAvatar(stored);
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ avatarUrl?: string }>).detail;
      if (detail?.avatarUrl) setCustomAvatar(detail.avatarUrl);
    };
    window.addEventListener("markly-avatar-updated", handler);
    return () => window.removeEventListener("markly-avatar-updated", handler);
  }, []);

  const [savedSearches, setSavedSearches] = React.useState<SavedSearchItem[]>(() =>
    getStorageJSON<SavedSearchItem[]>(STORAGE_KEYS.savedSearches, [])
  );

  React.useEffect(() => {
    const handleUpdate = () => {
      setSavedSearches(getStorageJSON<SavedSearchItem[]>(STORAGE_KEYS.savedSearches, []));
    };
    window.addEventListener("markly-saved-searches-updated", handleUpdate);
    return () => window.removeEventListener("markly-saved-searches-updated", handleUpdate);
  }, []);

  const handleDeleteSavedSearch = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = savedSearches.filter((s) => s.id !== id);
    setSavedSearches(updated);
    setStorageJSON(STORAGE_KEYS.savedSearches, updated);
  };

  const handleSelectSavedSearch = (query: string) => {
    onSelectFolder(null);
    onSelectView("all");
    window.dispatchEvent(new CustomEvent("markly-set-search", { detail: { query } }));
  };

  const [smartCollections, setSmartCollections] = React.useState<SmartCollectionItem[]>([]);
  const [createSmartCollectionOpen, setCreateSmartCollectionOpen] = React.useState(false);

  const fetchSmartCollections = React.useCallback(async () => {
    try {
      const d = await smartCollectionsApi.list();
      if (d.success && Array.isArray(d.collections)) {
        setSmartCollections(d.collections as SmartCollectionItem[]);
      }
    } catch {}
  }, []);

  React.useEffect(() => {
    fetchSmartCollections();
  }, [fetchSmartCollections]);

  const startResizing = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      setSidebarWidth(Math.min(Math.max(e.clientX, 190), 450));
    };
    const handleMouseUp = () => setIsResizing(false);

    if (isResizing) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing]);

  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "\\" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [setCollapsed]);

  const handleConfirmCreateFolder = async (name: string, icon: string, color: string, parentId?: string | null) => {
    try {
      if (onCreateFolder) {
        await onCreateFolder(name, icon, color, parentId);
        return;
      }
      const data = await foldersApi.create({
        name: name.trim() || "New Folder",
        parentId: parentId || null,
        icon: icon || "Folder",
        color: color || DEFAULT_FOLDER_COLOR,
      });
      if (data.success && data.folder) {
        onRefreshData();
        onSelectFolder((data.folder as { id: string }).id);
      }
    } catch (err) {
      clientLog.error("Create folder error", err);
    }
  };

  const handleRenameFolder = async (folderId: string, newName: string) => {
    try {
      if (onRenameFolder) {
        await onRenameFolder(folderId, newName);
        return;
      }
      await foldersApi.update(folderId, { name: newName });
      onRefreshData();
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Rename folder error", err);
    }
  };

  const handleCustomizeSave = async (folderId: string, updates: { name: string; icon: string; color: string }) => {
    try {
      if (onCustomizeFolder) {
        await onCustomizeFolder(folderId, updates);
        return;
      }
      await foldersApi.update(folderId, updates);
      onRefreshData();
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Customize folder error", err);
    }
  };

  const handleDuplicateFolder = async (folderId: string) => {
    try {
      await apiRequest(`/api/folders/${encodeURIComponent(folderId)}`, { method: "POST" });
      onRefreshData();
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Duplicate folder error", err);
    }
  };

  const handleConfirmDelete = async (folderId: string, mode: "move_up" | "delete_all") => {
    try {
      if (onDeleteFolder) {
        await onDeleteFolder(folderId, mode);
        return;
      }
      await foldersApi.remove(folderId, mode);
      if (activeFolderId === folderId) {
        onSelectFolder(null);
        onSelectView("all");
      }
      onRefreshData();
    } catch (err) {
      clientLog.error("Delete folder error", err);
    }
  };

  const handleDropFolder = async (
    draggedFolderId: string,
    targetFolderId: string,
    position: "inside" | "before" | "after" | "root"
  ) => {
    if (!draggedFolderId || draggedFolderId === targetFolderId) return;

    const getDescendants = (parentId: string): string[] => {
      const children = folders
        .filter((f) => (f.parentId ?? (f as FolderWithParentCompat).parent_id) === parentId)
        .map((f) => f.id);
      return [parentId, ...children.flatMap(getDescendants)];
    };
    if (targetFolderId !== "root" && getDescendants(draggedFolderId).includes(targetFolderId)) {
      clientLog.warn("Cannot move a folder into itself or its subfolder");
      return;
    }

    try {
      await foldersApi.reorder({
        folderId: draggedFolderId,
        targetFolderId: targetFolderId === "root" ? null : targetFolderId,
        dropPosition: position,
      });
      onRefreshData();
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Drop folder error", err);
    }
  };

  const handleMoveFolder = async (folderId: string, newParentId: string | null) => {
    await handleDropFolder(folderId, newParentId || "root", newParentId ? "inside" : "root");
  };

  const handleCopyFolder = async (folderId: string, targetParentId: string | null, customName?: string) => {
    try {
      const data = await foldersApi.copy(folderId, { targetParentId, name: customName });
      if (data.success) {
        onRefreshData();
        setCopyTarget(null);
      }
    } catch (err) {
      clientLog.error("Failed to copy folder", err);
    }
  };

  const handleRootDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsRootDragOver(true);
  };

  const handleRootDragLeave = () => setIsRootDragOver(false);

  const handleRootDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsRootDragOver(false);

    const bookmarksJson = e.dataTransfer.getData("application/x-markly-bookmarks");
    if (bookmarksJson) {
      try {
        const ids: unknown = JSON.parse(bookmarksJson);
        if (Array.isArray(ids) && ids.length > 0) {
          const data = await bookmarksApi.bulkAction({ action: "move", ids: ids as string[], folderId: null });
          if (data.success) {
            window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
          }
        }
      } catch (err) {
        clientLog.error("Failed to move bookmarks to root", err);
      }
      return;
    }

    const draggedFolderId =
      e.dataTransfer.getData("application/x-markly-folder") || e.dataTransfer.getData("text/plain");
    if (!draggedFolderId) return;
    handleDropFolder(draggedFolderId, "root", "root");
  };

  return {
    collapsed,
    setCollapsed,
    isPhone,
    sidebarWidth,
    startResizing,
    sidebarPage,
    setSidebarPage,
    globalForceExpanded,
    isAllFoldersExpanded,
    handleToggleAllFolders,
    folderFilterQuery,
    setFolderFilterQuery,
    filteredFolderTree,
    addFolderModalOpen,
    setAddFolderModalOpen,
    addFolderParentId,
    setAddFolderParentId,
    customizeFolder,
    setCustomizeFolder,
    deleteTarget,
    setDeleteTarget,
    moveTarget,
    setMoveTarget,
    copyTarget,
    setCopyTarget,
    isRootDragOver,
    customAvatar,
    sharedCount,
    savedSearches,
    handleDeleteSavedSearch,
    handleSelectSavedSearch,
    smartCollections,
    createSmartCollectionOpen,
    setCreateSmartCollectionOpen,
    fetchSmartCollections,
    handleConfirmCreateFolder,
    handleRenameFolder,
    handleCustomizeSave,
    handleDuplicateFolder,
    handleConfirmDelete,
    handleDropFolder,
    handleMoveFolder,
    handleCopyFolder,
    handleRootDragOver,
    handleRootDragLeave,
    handleRootDrop,
  };
}
