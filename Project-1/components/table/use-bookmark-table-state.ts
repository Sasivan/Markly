"use client";

import * as React from "react";
import type { RowSelectionState, SortingState, Updater, VisibilityState } from "@tanstack/react-table";
import type { FolderFilter } from "@/components/folder/folder-visual-analytics";
import type { EditBookmarkUpdates } from "./edit-bookmark-modal";
import type { BookmarkWithDetails } from "@/server/db/schema";
import { bookmarksApi } from "@/lib/api";
import { DEFAULT_FOLDER_COLOR, DEFAULT_TAG_COLOR } from "@/lib/theme/palettes";
import {
  STORAGE_KEYS,
  getStorageBoolean,
  getStorageJSON,
  getStorageString,
  setStorageBoolean,
  setStorageJSON,
  setStorageString,
} from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import {
  applyBookmarkTableFilters,
  getParentFolderInfoForBookmark,
  type BookmarkTableProps,
  type BookmarkTableViewMode,
  type CardFallbackMode,
  type ColumnFilterRule,
} from "./bookmark-table-types";
import type { KanbanColumnData } from "./bookmark-table-views";

export function useBookmarkTableState(props: BookmarkTableProps) {
  const {
    data,
    allBookmarks,
    folders,
    onRefreshData,
    onRecordVisit,
    externalSearchQuery,
    onSearchChange,
    onDeleteBookmark,
    onBulkDeleteBookmarks,
    onBulkMoveBookmarks,
    onBulkCopyBookmarks,
    onBulkFavoriteBookmarks,
    onBulkArchiveBookmarks,
    onToggleFavorite,
    onToggleArchive,
    onOpenPreview,
    controlledViewMode,
    onControlledViewModeChange,
    activeFolderId,
    activeView,
  } = props;

  const [sorting, setSorting] = React.useState<SortingState>(() =>
    getStorageJSON<SortingState>(STORAGE_KEYS.tableSorting, [{ id: "createdAt", desc: true }])
  );

  const handleSortingChange = (updaterOrValue: Updater<SortingState>) => {
    setSorting((prev) => {
      const next = typeof updaterOrValue === "function" ? updaterOrValue(prev) : updaterOrValue;
      setStorageJSON(STORAGE_KEYS.tableSorting, next);
      return next;
    });
  };

  const [globalFilter, setGlobalFilter] = React.useState(externalSearchQuery || "");
  const [dropTargetColumn, setDropTargetColumn] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (externalSearchQuery !== undefined) setGlobalFilter(externalSearchQuery);
  }, [externalSearchQuery]);

  React.useEffect(() => {
    const handleSetSearch = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string }>).detail;
      if (detail?.query !== undefined) {
        setGlobalFilter(detail.query);
        onSearchChange?.(detail.query);
      }
    };
    window.addEventListener("markly-set-search", handleSetSearch);
    return () => window.removeEventListener("markly-set-search", handleSetSearch);
  }, [onSearchChange]);

  const [statusFilter, setStatusFilterState] = React.useState<string>(
    () => getStorageString(STORAGE_KEYS.tableStatusFilter) || "all"
  );
  const setStatusFilter = (val: string) => {
    setStatusFilterState(val);
    setStorageString(STORAGE_KEYS.tableStatusFilter, val);
  };

  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const viewContextKey = React.useMemo(
    () => (activeFolderId ? `folder_${activeFolderId}` : activeView || "all"),
    [activeFolderId, activeView]
  );

  const [isCustomView, setIsCustomView] = React.useState<boolean>(() =>
    getStorageBoolean(STORAGE_KEYS.isCustomView(viewContextKey), false)
  );
  React.useEffect(() => {
    setIsCustomView(getStorageBoolean(STORAGE_KEYS.isCustomView(viewContextKey), false));
  }, [viewContextKey]);

  const getColStorageKey = React.useCallback(
    (mode: string, custom: boolean) =>
      custom ? `markly_cols_${viewContextKey}_${mode}` : `markly_cols_universal_${mode}`,
    [viewContextKey]
  );

  const loadColumnsForMode = React.useCallback(
    (mode: string, custom: boolean): VisibilityState => {
      const specific = getStorageJSON<VisibilityState | null>(getColStorageKey(mode, custom), null);
      return specific || getStorageJSON<VisibilityState>(STORAGE_KEYS.tableColumns, {});
    },
    [getColStorageKey]
  );

  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(() =>
    loadColumnsForMode("table", false)
  );
  const [columnFilters, setColumnFilters] = React.useState<ColumnFilterRule[]>(() =>
    getStorageJSON<ColumnFilterRule[]>(STORAGE_KEYS.notionColumnFilters, [])
  );

  const handleSaveColumnFilters = (filters: ColumnFilterRule[]) => {
    setColumnFilters(filters);
    setStorageJSON(STORAGE_KEYS.notionColumnFilters, filters);
  };

  React.useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ rules?: ColumnFilterRule[] }>).detail;
      if (detail?.rules && Array.isArray(detail.rules)) setColumnFilters(detail.rules);
    };
    window.addEventListener("markly-smart-collection-selected", handler);
    return () => window.removeEventListener("markly-smart-collection-selected", handler);
  }, []);

  const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);
  const [cardFallbackMode, setCardFallbackMode] = React.useState<CardFallbackMode>(() => {
    const stored = getStorageString(STORAGE_KEYS.cardFallback);
    return stored === "thumbnail" || stored === "icon" || stored === "monogram" ? stored : "thumbnail";
  });
  const setCardFallback = (mode: CardFallbackMode) => {
    setCardFallbackMode(mode);
    setStorageString(STORAGE_KEYS.cardFallback, mode);
  };

  const [activeChartFilter, setActiveChartFilter] = React.useState<FolderFilter | null>(null);
  React.useEffect(() => setActiveChartFilter(null), [activeFolderId]);

  const getViewModeKey = React.useCallback(
    (custom: boolean) => (custom ? STORAGE_KEYS.viewMode(viewContextKey) : STORAGE_KEYS.tableViewMode),
    [viewContextKey]
  );

  const [internalViewMode, setInternalViewMode] = React.useState<BookmarkTableViewMode>(() => {
    const stored = getStorageString(getViewModeKey(isCustomView));
    if (stored === "table" || stored === "board" || stored === "cards" || stored === "list" || stored === "compact") {
      return stored;
    }
    return "table";
  });

  const viewMode = controlledViewMode ?? internalViewMode;

  const handleToggleColumn = (colId: string, isVisible: boolean) => {
    setColumnVisibility((prev) => {
      const next = { ...prev, [colId]: isVisible };
      setStorageJSON(getColStorageKey(viewMode, isCustomView), next);
      setStorageJSON(STORAGE_KEYS.tableColumns, next);
      return next;
    });
  };

  React.useEffect(() => {
    setColumnVisibility(loadColumnsForMode(viewMode, isCustomView));
  }, [viewMode, isCustomView, viewContextKey, loadColumnsForMode]);

  React.useEffect(() => {
    const stored = getStorageString(getViewModeKey(isCustomView));
    if (stored === "table" || stored === "board" || stored === "cards" || stored === "list" || stored === "compact") {
      setInternalViewMode(stored);
      onControlledViewModeChange?.(stored);
    }
  }, [isCustomView, viewContextKey, getViewModeKey, onControlledViewModeChange]);

  const setViewMode = React.useCallback(
    (mode: BookmarkTableViewMode) => {
      setInternalViewMode(mode);
      onControlledViewModeChange?.(mode);
      setStorageString(getViewModeKey(isCustomView), mode);
      if (!isCustomView) setStorageString(STORAGE_KEYS.tableViewMode, mode);
    },
    [isCustomView, getViewModeKey, onControlledViewModeChange]
  );

  const handleToggleCustomSync = () => {
    const nextVal = !isCustomView;
    setIsCustomView(nextVal);
    setStorageBoolean(STORAGE_KEYS.isCustomView(viewContextKey), nextVal);
    if (nextVal) {
      setStorageString(STORAGE_KEYS.viewMode(viewContextKey), viewMode);
      setStorageJSON(getColStorageKey(viewMode, true), columnVisibility);
    }
  };

  const [editingBookmark, setEditingBookmark] = React.useState<BookmarkWithDetails | null>(null);
  const [copyingBookmark, setCopyingBookmark] = React.useState<BookmarkWithDetails | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [filterMenuOpen, setFilterMenuOpen] = React.useState(false);
  const [viewMenuOpen, setViewMenuOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; title: string } | null>(null);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false);

  const filteredData = React.useMemo(
    () =>
      applyBookmarkTableFilters({
        data,
        allBookmarks,
        folders,
        statusFilter,
        activeChartFilter,
        columnFilters,
        globalFilter,
      }),
    [data, allBookmarks, folders, statusFilter, activeChartFilter, columnFilters, globalFilter]
  );

  const kanbanColumns = React.useMemo<KanbanColumnData[]>(() => {
    const folderMap = new Map<string, KanbanColumnData>();
    for (const f of folders) {
      folderMap.set(f.id, {
        id: f.id,
        name: f.name,
        icon: f.icon || "folder",
        color: f.color || DEFAULT_FOLDER_COLOR,
        bookmarks: [],
      });
    }
    folderMap.set("unsorted", {
      id: "unsorted",
      name: "Unsorted (Inbox)",
      icon: "inbox",
      color: DEFAULT_TAG_COLOR,
      bookmarks: [],
    });

    for (const bm of filteredData) {
      const target = bm.folderId && folderMap.has(bm.folderId) ? folderMap.get(bm.folderId)! : folderMap.get("unsorted")!;
      target.bookmarks.push(bm);
    }
    return Array.from(folderMap.values()).filter((c) => c.bookmarks.length > 0 || c.id === "unsorted");
  }, [folders, filteredData]);

  const recordVisit = React.useCallback(
    (bm: BookmarkWithDetails) => {
      if (onRecordVisit) {
        onRecordVisit(bm);
        return;
      }
      bm.visitCount = (bm.visitCount || 0) + 1;
      const now = Date.now();
      bm.lastVisitedAt = now;
      bm.lastClickedAt = now;
      bookmarksApi.recordVisit(bm.id).catch(() => {});
    },
    [onRecordVisit]
  );

  const handleToggleFavorite = React.useCallback(
    async (bookmark: BookmarkWithDetails) => {
      if (onToggleFavorite) {
        onToggleFavorite(bookmark);
        return;
      }
      try {
        await bookmarksApi.update(bookmark.id, { isFavorite: !bookmark.isFavorite });
        onRefreshData();
      } catch (e) {
        clientLog.error("Toggle favorite error", e);
      }
    },
    [onToggleFavorite, onRefreshData]
  );

  const handleCopyLink = React.useCallback((url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }, []);

  const handleDelete = React.useCallback(
    (id: string, title?: string) => {
      const bm = data.find((b) => b.id === id);
      setDeleteTarget({ id, title: title || bm?.title || "this bookmark" });
    },
    [data]
  );

  React.useEffect(() => {
    const handleTableKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (filteredData.length === 0) return;

      const stepFocus = (delta: 1 | -1) => {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next =
            delta === 1
              ? prev === null || prev >= filteredData.length - 1 ? 0 : prev + 1
              : prev === null || prev <= 0 ? filteredData.length - 1 : prev - 1;
          setTimeout(() => {
            document.querySelector(`[data-bookmark-index="${next}"]`)?.scrollIntoView({
              block: "nearest",
              behavior: "smooth",
            });
          }, 10);
          return next;
        });
      };

      if (e.key === "j" || e.key === "ArrowDown") return stepFocus(1);
      if (e.key === "k" || e.key === "ArrowUp") return stepFocus(-1);

      const activeBm = focusedIndex !== null && filteredData[focusedIndex] ? filteredData[focusedIndex] : null;
      if (!activeBm) return;

      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpenPreview?.(activeBm);
      } else if (e.key === "o" || e.key === "O") {
        e.preventDefault();
        window.open(activeBm.url, "_blank");
        recordVisit(activeBm);
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        handleToggleFavorite(activeBm);
      } else if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        setEditingBookmark(activeBm);
      } else if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        handleCopyLink(activeBm.url, activeBm.id);
      } else if (e.key === "d" || e.key === "D" || e.key === "Delete") {
        e.preventDefault();
        handleDelete(activeBm.id, activeBm.title);
      } else if (e.key === "Escape") {
        setFocusedIndex(null);
      }
    };

    window.addEventListener("keydown", handleTableKeys);
    return () => window.removeEventListener("keydown", handleTableKeys);
  }, [filteredData, focusedIndex, onOpenPreview, recordVisit, handleToggleFavorite, handleCopyLink, handleDelete]);

  const confirmSingleDelete = async () => {
    if (!deleteTarget) return;
    const { id: targetId, title: targetTitle } = deleteTarget;
    setDeleteTarget(null);
    if (onDeleteBookmark) {
      onDeleteBookmark(targetId, targetTitle);
      return;
    }
    try {
      await bookmarksApi.remove(targetId);
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
      onRefreshData();
    } catch (e) {
      clientLog.error("Delete bookmark error", e);
    }
  };

  const selectedIds = React.useMemo(
    () => Object.keys(rowSelection).filter((id) => Boolean(rowSelection[id])),
    [rowSelection]
  );

  const runTableBulkAction = async (
    label: string,
    eventName: string,
    apiCall: () => Promise<unknown>
  ) => {
    try {
      await apiCall();
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(eventName));
      onRefreshData();
    } catch (e) {
      clientLog.error(`${label} error`, e);
    }
  };

  const confirmBulkDelete = async () => {
    const ids = [...selectedIds];
    setIsBulkDeleteOpen(false);
    setRowSelection({});
    if (onBulkDeleteBookmarks) return onBulkDeleteBookmarks(ids);
    await runTableBulkAction("Bulk delete", "markly-recycle-bin-updated", () =>
      bookmarksApi.bulkAction({ action: "delete", ids })
    );
  };

  const handleSaveEdit = async (id: string, updates: EditBookmarkUpdates) => {
    try {
      await bookmarksApi.update(id, updates);
      onRefreshData();
    } catch (e) {
      clientLog.error("Save edit error", e);
    }
  };

  const handleToggleArchive = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      if (onToggleArchive) return onToggleArchive(bm);
      try {
        await bookmarksApi.update(bm.id, { isArchived: !bm.isArchived });
        if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        onRefreshData();
      } catch (e) {
        clientLog.error("Toggle archive error", e);
      }
    },
    [onToggleArchive, onRefreshData]
  );

  const handleBookmarkDragStart = React.useCallback(
    (e: React.DragEvent, bookmarkId: string) => {
      const ids = selectedIds.includes(bookmarkId) && selectedIds.length > 1 ? selectedIds : [bookmarkId];
      e.dataTransfer.setData("application/x-markly-bookmarks", JSON.stringify(ids));
      e.dataTransfer.effectAllowed = "move";
    },
    [selectedIds]
  );

  const handleBulkMove = async (folderId: string | null, explicitIds?: string[]) => {
    const ids = explicitIds ?? [...selectedIds];
    if (ids.length === 0) return;
    if (!explicitIds) setRowSelection({});
    if (onBulkMoveBookmarks) return onBulkMoveBookmarks(ids, folderId);
    await runTableBulkAction("Bulk move", "markly-workspace-updated", () =>
      bookmarksApi.bulkAction({ action: "move", ids, folderId })
    );
  };

  const handleBulkCopy = async (targetFolderId: string | null) => {
    const ids = [...selectedIds];
    setRowSelection({});
    if (onBulkCopyBookmarks) return onBulkCopyBookmarks(ids, targetFolderId);
    await runTableBulkAction("Bulk copy", "markly-workspace-updated", () =>
      bookmarksApi.bulkCopy({ ids, targetFolderId })
    );
  };

  const handleBulkFavorite = async (isFavorite: boolean) => {
    const ids = [...selectedIds];
    setRowSelection({});
    if (onBulkFavoriteBookmarks) return onBulkFavoriteBookmarks(ids, isFavorite);
    await runTableBulkAction("Bulk favorite", "markly-workspace-updated", () =>
      bookmarksApi.bulkAction({ action: "favorite", ids, isFavorite })
    );
  };

  const handleBulkArchive = async (isArchived: boolean) => {
    const ids = [...selectedIds];
    setRowSelection({});
    if (onBulkArchiveBookmarks) return onBulkArchiveBookmarks(ids, isArchived);
    await runTableBulkAction("Bulk archive", "markly-workspace-updated", () =>
      bookmarksApi.bulkAction({ action: "archive", ids, isArchived })
    );
  };

  const handleBulkExport = (format: "json" | "csv") => {
    const itemsToExport = data.filter((b) => selectedIds.includes(b.id));
    if (format === "json") {
      const blob = new Blob([JSON.stringify(itemsToExport, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `markly-bookmarks-${Date.now()}.json`;
      a.click();
    }
  };

  const getParentFolderInfo = React.useCallback(
    (bm: BookmarkWithDetails) => getParentFolderInfoForBookmark(bm, folders),
    [folders]
  );

  return {
    sorting,
    handleSortingChange,
    globalFilter,
    setGlobalFilter,
    dropTargetColumn,
    setDropTargetColumn,
    statusFilter,
    setStatusFilter,
    rowSelection,
    setRowSelection,
    isCustomView,
    columnVisibility,
    setColumnVisibility,
    columnFilters,
    handleSaveColumnFilters,
    focusedIndex,
    setFocusedIndex,
    cardFallbackMode,
    setCardFallback,
    activeChartFilter,
    setActiveChartFilter,
    viewMode,
    handleToggleColumn,
    setViewMode,
    handleToggleCustomSync,
    editingBookmark,
    setEditingBookmark,
    copyingBookmark,
    setCopyingBookmark,
    copiedId,
    filterMenuOpen,
    setFilterMenuOpen,
    viewMenuOpen,
    setViewMenuOpen,
    deleteTarget,
    setDeleteTarget,
    isBulkDeleteOpen,
    setIsBulkDeleteOpen,
    filteredData,
    kanbanColumns,
    selectedIds,
    recordVisit,
    handleToggleFavorite,
    handleCopyLink,
    handleDelete,
    confirmSingleDelete,
    confirmBulkDelete,
    handleSaveEdit,
    handleToggleArchive,
    handleBookmarkDragStart,
    handleBulkMove,
    handleBulkCopy,
    handleBulkFavorite,
    handleBulkArchive,
    handleBulkExport,
    getParentFolderInfo,
  };
}
