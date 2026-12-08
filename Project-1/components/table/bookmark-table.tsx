"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type RowSelectionState,
  type SortingState,
  type Updater,
  type VisibilityState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  FolderPlus,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { BulkActionBar } from "./bulk-action-bar";
import { EditBookmarkModal, type EditBookmarkUpdates } from "./edit-bookmark-modal";
import { CopyBookmarkModal } from "@/components/modals/copy-bookmark-modal";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { FolderVisualAnalytics, type FolderFilter } from "@/components/folder/folder-visual-analytics";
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
  TABLE_COLUMN_WIDTHS,
  applyBookmarkTableFilters,
  getParentFolderInfoForBookmark,
  type BookmarkTableProps,
  type BookmarkTableViewMode,
  type CardFallbackMode,
  type ColumnFilterField,
  type ColumnFilterOperator,
  type ColumnFilterRule,
} from "./bookmark-table-types";
import { buildBookmarkTableColumns } from "./bookmark-table-columns";
import { BookmarkTableToolbar } from "./bookmark-table-toolbar";
import {
  BookmarkCardsView,
  BookmarkCompactView,
  BookmarkKanbanView,
  BookmarkListView,
  type KanbanColumnData,
} from "./bookmark-table-views";

export type { ColumnFilterField, ColumnFilterOperator, ColumnFilterRule };

export function BookmarkTable({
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
  hasMore = false,
  isLoadingMore = false,
  totalCount,
  onLoadMore,
}: BookmarkTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>(() =>
    getStorageJSON<SortingState>(STORAGE_KEYS.tableSorting, [{ id: "createdAt", desc: true }])
  );

  const handleSortingChange = (updaterOrValue: Updater<SortingState>) => {
    setSorting((prev) => {
      const next =
        typeof updaterOrValue === "function" ? updaterOrValue(prev) : updaterOrValue;
      setStorageJSON(STORAGE_KEYS.tableSorting, next);
      return next;
    });
  };

  const [globalFilter, setGlobalFilter] = React.useState(externalSearchQuery || "");
  const [dropTargetColumn, setDropTargetColumn] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (externalSearchQuery !== undefined) {
      setGlobalFilter(externalSearchQuery);
    }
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
      const specificKey = getColStorageKey(mode, custom);
      const specific = getStorageJSON<VisibilityState | null>(specificKey, null);
      if (specific) return specific;
      return getStorageJSON<VisibilityState>(STORAGE_KEYS.tableColumns, {});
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
      if (detail?.rules && Array.isArray(detail.rules)) {
        setColumnFilters(detail.rules);
      }
    };
    window.addEventListener("markly-smart-collection-selected", handler);
    return () => window.removeEventListener("markly-smart-collection-selected", handler);
  }, []);

  const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);

  const [cardFallbackMode, setCardFallbackMode] = React.useState<CardFallbackMode>(() => {
    const stored = getStorageString(STORAGE_KEYS.cardFallback);
    if (stored === "thumbnail" || stored === "icon" || stored === "monogram") return stored;
    return "thumbnail";
  });

  const setCardFallback = (mode: CardFallbackMode) => {
    setCardFallbackMode(mode);
    setStorageString(STORAGE_KEYS.cardFallback, mode);
  };

  const [activeChartFilter, setActiveChartFilter] = React.useState<FolderFilter | null>(null);
  React.useEffect(() => {
    setActiveChartFilter(null);
  }, [activeFolderId]);

  const getViewModeKey = React.useCallback(
    (custom: boolean) =>
      custom ? STORAGE_KEYS.viewMode(viewContextKey) : STORAGE_KEYS.tableViewMode,
    [viewContextKey]
  );

  const [internalViewMode, setInternalViewMode] = React.useState<BookmarkTableViewMode>(() => {
    const key = isCustomView
      ? STORAGE_KEYS.viewMode(viewContextKey)
      : STORAGE_KEYS.tableViewMode;
    const stored = getStorageString(key);
    if (
      stored === "table" ||
      stored === "board" ||
      stored === "cards" ||
      stored === "list" ||
      stored === "compact"
    ) {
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
    if (
      stored === "table" ||
      stored === "board" ||
      stored === "cards" ||
      stored === "list" ||
      stored === "compact"
    ) {
      setInternalViewMode(stored);
      onControlledViewModeChange?.(stored);
    }
  }, [isCustomView, viewContextKey, getViewModeKey, onControlledViewModeChange]);

  const setViewMode = React.useCallback(
    (mode: BookmarkTableViewMode) => {
      setInternalViewMode(mode);
      onControlledViewModeChange?.(mode);
      setStorageString(getViewModeKey(isCustomView), mode);
      if (!isCustomView) {
        setStorageString(STORAGE_KEYS.tableViewMode, mode);
      }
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
      if (bm.folderId && folderMap.has(bm.folderId)) {
        folderMap.get(bm.folderId)!.bookmarks.push(bm);
      } else {
        folderMap.get("unsorted")!.bookmarks.push(bm);
      }
    }
    return Array.from(folderMap.values()).filter(
      (c) => c.bookmarks.length > 0 || c.id === "unsorted"
    );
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
      bookmarksApi.recordVisit(bm.id).catch(() => { });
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
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (filteredData.length === 0) return;

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = prev === null || prev >= filteredData.length - 1 ? 0 : prev + 1;
          setTimeout(() => {
            document.querySelector(`[data-bookmark-index="${next}"]`)?.scrollIntoView({
              block: "nearest",
              behavior: "smooth",
            });
          }, 10);
          return next;
        });
        return;
      }

      if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = prev === null || prev <= 0 ? filteredData.length - 1 : prev - 1;
          setTimeout(() => {
            document.querySelector(`[data-bookmark-index="${next}"]`)?.scrollIntoView({
              block: "nearest",
              behavior: "smooth",
            });
          }, 10);
          return next;
        });
        return;
      }

      const activeBm =
        focusedIndex !== null && filteredData[focusedIndex] ? filteredData[focusedIndex] : null;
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
    const targetId = deleteTarget.id;
    const targetTitle = deleteTarget.title;
    setDeleteTarget(null);
    if (onDeleteBookmark) {
      onDeleteBookmark(targetId, targetTitle);
    } else {
      try {
        await bookmarksApi.remove(targetId);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Delete bookmark error", e);
      }
    }
  };

  const selectedIds = React.useMemo(
    () => Object.keys(rowSelection).filter((id) => Boolean(rowSelection[id])),
    [rowSelection]
  );

  const confirmBulkDelete = async () => {
    const ids = [...selectedIds];
    setIsBulkDeleteOpen(false);
    setRowSelection({});
    if (onBulkDeleteBookmarks) {
      onBulkDeleteBookmarks(ids);
    } else {
      try {
        await bookmarksApi.bulkAction({ action: "delete", ids });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Bulk delete error", e);
      }
    }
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
      if (onToggleArchive) {
        onToggleArchive(bm);
        return;
      }
      try {
        await bookmarksApi.update(bm.id, { isArchived: !bm.isArchived });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Toggle archive error", e);
      }
    },
    [onToggleArchive, onRefreshData]
  );

  const handleBookmarkDragStart = React.useCallback(
    (e: React.DragEvent, bookmarkId: string) => {
      const ids =
        selectedIds.includes(bookmarkId) && selectedIds.length > 1
          ? selectedIds
          : [bookmarkId];
      e.dataTransfer.setData("application/x-markly-bookmarks", JSON.stringify(ids));
      e.dataTransfer.effectAllowed = "move";
    },
    [selectedIds]
  );

  const handleBulkMove = async (folderId: string | null, explicitIds?: string[]) => {
    const ids = explicitIds ?? [...selectedIds];
    if (ids.length === 0) return;
    if (!explicitIds) setRowSelection({});
    if (onBulkMoveBookmarks) {
      onBulkMoveBookmarks(ids, folderId);
    } else {
      try {
        await bookmarksApi.bulkAction({ action: "move", ids, folderId });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Bulk move error", e);
      }
    }
  };

  const handleBulkCopy = async (targetFolderId: string | null) => {
    const ids = [...selectedIds];
    setRowSelection({});
    if (onBulkCopyBookmarks) {
      onBulkCopyBookmarks(ids, targetFolderId);
    } else {
      try {
        await bookmarksApi.bulkCopy({ ids, targetFolderId });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Bulk copy error", e);
      }
    }
  };

  const handleBulkFavorite = async (isFavorite: boolean) => {
    const ids = [...selectedIds];
    setRowSelection({});
    if (onBulkFavoriteBookmarks) {
      onBulkFavoriteBookmarks(ids, isFavorite);
    } else {
      try {
        await bookmarksApi.bulkAction({ action: "favorite", ids, isFavorite });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Bulk favorite error", e);
      }
    }
  };

  const handleBulkArchive = async (isArchived: boolean) => {
    const ids = [...selectedIds];
    setRowSelection({});
    if (onBulkArchiveBookmarks) {
      onBulkArchiveBookmarks(ids, isArchived);
    } else {
      try {
        await bookmarksApi.bulkAction({ action: "archive", ids, isArchived });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
        onRefreshData();
      } catch (e) {
        clientLog.error("Bulk archive error", e);
      }
    }
  };

  const handleBulkExport = (format: "json" | "csv") => {
    const itemsToExport = data.filter((b) => selectedIds.includes(b.id));
    if (format === "json") {
      const blob = new Blob([JSON.stringify(itemsToExport, null, 2)], {
        type: "application/json",
      });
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

  const renderBookmarkMenuItems = React.useCallback(
    (
      bm: BookmarkWithDetails,
      GroupComp: typeof DropdownMenuGroup | typeof ContextMenuGroup,
      ItemComp: typeof DropdownMenuItem | typeof ContextMenuItem,
      SepComp: typeof DropdownMenuSeparator | typeof ContextMenuSeparator
    ) => (
      <>
        <GroupComp>
          <ItemComp onClick={() => window.open(bm.url, "_blank", "noopener,noreferrer")}>
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Open in new tab</span>
          </ItemComp>
          {onOpenPreview && (
            <ItemComp onClick={() => onOpenPreview(bm)}>
              <Eye className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Preview &amp; details</span>
            </ItemComp>
          )}
          <ItemComp onClick={() => handleCopyLink(bm.url, bm.id)}>
            {copiedId === bm.id ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span>{copiedId === bm.id ? "Copied URL" : "Copy URL"}</span>
          </ItemComp>
        </GroupComp>
        <SepComp />
        <GroupComp>
          <ItemComp onClick={() => handleToggleFavorite(bm)}>
            <Star
              className={`h-3.5 w-3.5 ${bm.isFavorite ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
                }`}
            />
            <span>{bm.isFavorite ? "Remove from favorites" : "Add to favorites"}</span>
          </ItemComp>
          <ItemComp onClick={() => setEditingBookmark(bm)}>
            <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Edit bookmark</span>
          </ItemComp>
          <ItemComp onClick={() => setCopyingBookmark(bm)}>
            <FolderPlus className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Copy to folder...</span>
          </ItemComp>
          <ItemComp onClick={() => handleToggleArchive(bm)}>
            {bm.isArchived ? (
              <>
                <ArchiveRestore className="h-3.5 w-3.5 text-primary" />
                <span>Unarchive site</span>
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Archive site</span>
              </>
            )}
          </ItemComp>
        </GroupComp>
        <SepComp />
        <GroupComp>
          <ItemComp variant="destructive" onClick={() => handleDelete(bm.id, bm.title)}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete bookmark</span>
          </ItemComp>
        </GroupComp>
      </>
    ),
    [copiedId, handleCopyLink, handleDelete, handleToggleArchive, handleToggleFavorite, onOpenPreview]
  );

  const columns = React.useMemo(
    () =>
      buildBookmarkTableColumns({
        copiedId,
        getParentFolderInfo,
        handleToggleFavorite,
        onOpenPreview,
        recordVisit,
        handleCopyLink,
        setEditingBookmark,
        renderBookmarkMenuItems: renderBookmarkMenuItems as Parameters<
          typeof buildBookmarkTableColumns
        >[0]["renderBookmarkMenuItems"],
      }),
    [
      copiedId,
      getParentFolderInfo,
      handleToggleFavorite,
      onOpenPreview,
      recordVisit,
      handleCopyLink,
      renderBookmarkMenuItems,
    ]
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    getRowId: (row) => row.id,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
    },
    onSortingChange: handleSortingChange,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (updaterOrValue) => {
      setColumnVisibility((prev) => {
        const next =
          typeof updaterOrValue === "function" ? updaterOrValue(prev) : updaterOrValue;
        setStorageJSON(STORAGE_KEYS.tableColumns, next);
        return next;
      });
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const tableRows = table.getRowModel().rows;
  const tableContainerRef = React.useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 46,
    overscan: 12,
    initialRect: { width: 1000, height: 600 },
  });
  const virtualRows = rowVirtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? Math.max(0, rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end)
      : 0;

  const handleTableScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!hasMore || isLoadingMore || !onLoadMore) return;
      const el = e.currentTarget;
      if (el.scrollHeight - el.scrollTop - el.clientHeight < 240) {
        onLoadMore();
      }
    },
    [hasMore, isLoadingMore, onLoadMore]
  );

  return (
    <div className="space-y-3">
      <EditBookmarkModal
        bookmark={editingBookmark}
        folders={folders}
        open={Boolean(editingBookmark)}
        onOpenChange={(open) => !open && setEditingBookmark(null)}
        onSave={handleSaveEdit}
      />

      <CopyBookmarkModal
        bookmark={copyingBookmark}
        isOpen={Boolean(copyingBookmark)}
        onClose={() => setCopyingBookmark(null)}
        folders={folders}
        onSuccess={onRefreshData}
      />

      <BulkActionBar
        selectedCount={selectedIds.length}
        folders={folders}
        onClearSelection={() => setRowSelection({})}
        onBulkMove={handleBulkMove}
        onBulkCopy={handleBulkCopy}
        onBulkFavorite={handleBulkFavorite}
        onBulkArchive={handleBulkArchive}
        onBulkDelete={() => {
          if (selectedIds.length > 0) setIsBulkDeleteOpen(true);
        }}
        onBulkExport={handleBulkExport}
        isArchiveView={filteredData.length > 0 && filteredData.every((b) => b.isArchived)}
      />

      <FolderVisualAnalytics
        folderId={activeFolderId || `page_${activeView || "all"}`}
        folderName={
          activeFolderId
            ? folders.find((f) => f.id === activeFolderId)?.name || "Current Folder"
            : activeView === "favorites"
              ? "Starred Favorites"
              : activeView === "recent"
                ? "Recently Visited"
                : activeView === "unsorted"
                  ? "Inbox / Unsorted"
                  : activeView === "archive"
                    ? "Archive"
                    : "All Sites"
        }
        bookmarks={data}
        folders={folders}
        activeFilter={activeChartFilter}
        onFilterChange={setActiveChartFilter}
        onOpenPreview={onOpenPreview}
        onEditBookmark={setEditingBookmark}
        onToggleFavorite={handleToggleFavorite}
        onToggleArchive={handleToggleArchive}
        onDeleteBookmark={onDeleteBookmark}
      />

      <BookmarkTableToolbar
        globalFilter={globalFilter}
        onGlobalFilterChange={setGlobalFilter}
        onSearchChange={onSearchChange}
        filterMenuOpen={filterMenuOpen}
        onFilterMenuOpenChange={setFilterMenuOpen}
        viewMenuOpen={viewMenuOpen}
        onViewMenuOpenChange={setViewMenuOpen}
        columnFilters={columnFilters}
        onSaveColumnFilters={handleSaveColumnFilters}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        filteredCount={filteredData.length}
        folders={folders}
        sorting={sorting}
        onSortingChange={handleSortingChange}
        isCustomView={isCustomView}
        onToggleCustomSync={handleToggleCustomSync}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        cardFallbackMode={cardFallbackMode}
        onCardFallbackChange={setCardFallback}
        columnVisibility={columnVisibility}
        onToggleColumn={handleToggleColumn}
      />

      {viewMode === "table" ? (
        <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
          <div
            ref={tableContainerRef}
            onScroll={handleTableScroll}
            className="overflow-x-auto overflow-y-auto mk-scroll-x mk-scroll max-h-[75vh]"
          >
            <table aria-label="Bookmarks table" className="w-full min-w-180 table-fixed text-left text-xs border-collapse lg:min-w-0">
              <thead className="sticky top-0 z-20 bg-card border-b border-border">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="bg-muted/50 text-muted-foreground font-medium">
                    {headerGroup.headers.map((header) => {
                      const sortState = header.column.getIsSorted();
                      const ariaSort = header.column.getCanSort()
                        ? sortState === "asc"
                          ? "ascending"
                          : sortState === "desc"
                          ? "descending"
                          : "none"
                        : undefined;
                      return (
                        <th
                          key={header.id}
                          scope="col"
                          aria-sort={ariaSort}
                          style={{ width: TABLE_COLUMN_WIDTHS[header.column.id] }}
                          className="truncate py-2 px-1.5 select-none text-2xs tracking-wide whitespace-nowrap xl:px-2.5"
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-border">
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="py-16 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">
                          No bookmarks here yet
                        </span>
                        <span className="text-2xs leading-4 text-muted-foreground">
                          Adjust your search or filters, or add a bookmark to this view.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <>
                    {paddingTop > 0 && (
                      <tr aria-hidden="true" className="border-0">
                        <td
                          colSpan={columns.length}
                          style={{ height: `${paddingTop}px`, padding: 0 }}
                        />
                      </tr>
                    )}
                    {virtualRows.map((virtualRow) => {
                      const row = tableRows[virtualRow.index];
                      if (!row) return null;
                      const index = virtualRow.index;
                      return (
                        <ContextMenu key={row.id}>
                          <ContextMenuTrigger
                            render={
                              <tr
                                data-index={virtualRow.index}
                                data-bookmark-index={index}
                                draggable={true}
                                onDragStart={(e) => handleBookmarkDragStart(e, row.original.id)}
                                onClick={() => {
                                  setFocusedIndex(index);
                                  onOpenPreview?.(row.original);
                                }}
                                className={`hover:bg-accent/45 transition-colors group cursor-pointer ${row.getIsSelected() ? "bg-primary/5" : ""
                                  } ${focusedIndex === index
                                    ? "bg-accent/50 shadow-[inset_2px_0_0_var(--primary)]"
                                    : ""
                                  }`}
                              />
                            }
                          >
                            {row.getVisibleCells().map((cell) => {
                              const isInteractiveCell =
                                cell.column.id === "select" ||
                                cell.column.id === "favorite" ||
                                cell.column.id === "actions";
                              return (
                                <td
                                  key={cell.id}
                                  className="overflow-hidden py-2 px-1.5 align-middle xl:px-2.5"
                                  onClick={(e) => {
                                    if (isInteractiveCell) e.stopPropagation();
                                  }}
                                >
                                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                              );
                            })}
                          </ContextMenuTrigger>
                          <ContextMenuContent className="w-48">
                            {renderBookmarkMenuItems(
                              row.original,
                              ContextMenuGroup,
                              ContextMenuItem,
                              ContextMenuSeparator
                            )}
                          </ContextMenuContent>
                        </ContextMenu>
                      );
                    })}
                    {paddingBottom > 0 && (
                      <tr aria-hidden="true" className="border-0">
                        <td
                          colSpan={columns.length}
                          style={{ height: `${paddingBottom}px`, padding: 0 }}
                        />
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>
          {(hasMore || (totalCount !== undefined && totalCount > tableRows.length)) && (
            <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              <span>
                Showing {tableRows.length}
                {totalCount !== undefined ? ` of ${totalCount}` : ""} bookmarks
              </span>
              {hasMore && onLoadMore && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isLoadingMore}
                  onClick={onLoadMore}
                  className="h-7 text-xs"
                >
                  {isLoadingMore ? "Loading..." : "Load more"}
                </Button>
              )}
            </div>
          )}
        </div>
      ) : viewMode === "board" ? (
        <BookmarkKanbanView
          kanbanColumns={kanbanColumns}
          dropTargetColumn={dropTargetColumn}
          setDropTargetColumn={setDropTargetColumn}
          handleBulkMove={handleBulkMove}
          copiedId={copiedId}
          getParentFolderInfo={getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={recordVisit}
          handleToggleFavorite={handleToggleFavorite}
          handleCopyLink={handleCopyLink}
          setCopyingBookmark={setCopyingBookmark}
          setEditingBookmark={setEditingBookmark}
          handleToggleArchive={handleToggleArchive}
          handleBookmarkDragStart={handleBookmarkDragStart}
        />
      ) : viewMode === "cards" ? (
        <BookmarkCardsView
          filteredData={filteredData}
          cardFallbackMode={cardFallbackMode}
          copiedId={copiedId}
          focusedIndex={focusedIndex}
          setFocusedIndex={setFocusedIndex}
          getParentFolderInfo={getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={recordVisit}
          handleToggleFavorite={handleToggleFavorite}
          handleCopyLink={handleCopyLink}
          setCopyingBookmark={setCopyingBookmark}
          setEditingBookmark={setEditingBookmark}
          handleBookmarkDragStart={handleBookmarkDragStart}
        />
      ) : viewMode === "list" ? (
        <BookmarkListView
          filteredData={filteredData}
          copiedId={copiedId}
          focusedIndex={focusedIndex}
          setFocusedIndex={setFocusedIndex}
          getParentFolderInfo={getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={recordVisit}
          handleToggleFavorite={handleToggleFavorite}
          handleCopyLink={handleCopyLink}
          setCopyingBookmark={setCopyingBookmark}
          setEditingBookmark={setEditingBookmark}
          handleToggleArchive={handleToggleArchive}
          handleBookmarkDragStart={handleBookmarkDragStart}
        />
      ) : (
        <BookmarkCompactView
          filteredData={filteredData}
          copiedId={copiedId}
          focusedIndex={focusedIndex}
          setFocusedIndex={setFocusedIndex}
          getParentFolderInfo={getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={recordVisit}
          handleToggleFavorite={handleToggleFavorite}
          handleCopyLink={handleCopyLink}
          setCopyingBookmark={setCopyingBookmark}
          handleToggleArchive={handleToggleArchive}
          handleBookmarkDragStart={handleBookmarkDragStart}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={confirmSingleDelete}
        title="Delete Bookmark"
        itemName={deleteTarget?.title}
      />

      <ConfirmDeleteModal
        open={isBulkDeleteOpen}
        onOpenChange={setIsBulkDeleteOpen}
        onConfirm={confirmBulkDelete}
        title="Delete Selected Bookmarks"
        isBulk={true}
        count={selectedIds.length}
      />
    </div>
  );
}
