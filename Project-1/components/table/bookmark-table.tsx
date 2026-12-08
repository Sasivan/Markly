"use client";

import * as React from "react";
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable } from "@tanstack/react-table";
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
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { BulkActionBar } from "./bulk-action-bar";
import { EditBookmarkModal } from "./edit-bookmark-modal";
import { CopyBookmarkModal } from "@/components/modals/copy-bookmark-modal";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { FolderVisualAnalytics } from "@/components/folder/folder-visual-analytics";
import type { BookmarkWithDetails } from "@/server/db/schema";
import { STORAGE_KEYS, setStorageJSON } from "@/lib/storage";
import {
  TABLE_COLUMN_WIDTHS,
  type BookmarkTableProps,
  type ColumnFilterField,
  type ColumnFilterOperator,
  type ColumnFilterRule,
} from "./bookmark-table-types";
import { buildBookmarkTableColumns } from "./bookmark-table-columns";
import { BookmarkTableToolbar } from "./bookmark-table-toolbar";
import { BookmarkCardsView, BookmarkCompactView, BookmarkKanbanView, BookmarkListView } from "./bookmark-table-views";
import { useBookmarkTableState } from "./use-bookmark-table-state";

export type { ColumnFilterField, ColumnFilterOperator, ColumnFilterRule };

export function BookmarkTable(props: BookmarkTableProps) {
  const {
    data,
    folders,
    onRefreshData,
    onSearchChange,
    onDeleteBookmark,
    onOpenPreview,
    activeFolderId,
    activeView,
    hasMore = false,
    isLoadingMore = false,
    totalCount,
    onLoadMore,
  } = props;

  const st = useBookmarkTableState(props);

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
          <ItemComp onClick={() => st.handleCopyLink(bm.url, bm.id)}>
            {st.copiedId === bm.id ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span>{st.copiedId === bm.id ? "Copied URL" : "Copy URL"}</span>
          </ItemComp>
        </GroupComp>
        <SepComp />
        <GroupComp>
          <ItemComp onClick={() => st.handleToggleFavorite(bm)}>
            <Star
              className={`h-3.5 w-3.5 ${
                bm.isFavorite ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
              }`}
            />
            <span>{bm.isFavorite ? "Remove from favorites" : "Add to favorites"}</span>
          </ItemComp>
          <ItemComp onClick={() => st.setEditingBookmark(bm)}>
            <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Edit bookmark</span>
          </ItemComp>
          <ItemComp onClick={() => st.setCopyingBookmark(bm)}>
            <FolderPlus className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Copy to folder...</span>
          </ItemComp>
          <ItemComp onClick={() => st.handleToggleArchive(bm)}>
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
          <ItemComp variant="destructive" onClick={() => st.handleDelete(bm.id, bm.title)}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete bookmark</span>
          </ItemComp>
        </GroupComp>
      </>
    ),
    [st, onOpenPreview]
  );

  const columns = React.useMemo(
    () =>
      buildBookmarkTableColumns({
        copiedId: st.copiedId,
        getParentFolderInfo: st.getParentFolderInfo,
        handleToggleFavorite: st.handleToggleFavorite,
        onOpenPreview,
        recordVisit: st.recordVisit,
        handleCopyLink: st.handleCopyLink,
        setEditingBookmark: st.setEditingBookmark,
        renderBookmarkMenuItems: renderBookmarkMenuItems as Parameters<
          typeof buildBookmarkTableColumns
        >[0]["renderBookmarkMenuItems"],
      }),
    [st, onOpenPreview, renderBookmarkMenuItems]
  );

  const table = useReactTable({
    data: st.filteredData,
    columns,
    getRowId: (row) => row.id,
    state: { sorting: st.sorting, rowSelection: st.rowSelection, columnVisibility: st.columnVisibility },
    onSortingChange: st.handleSortingChange,
    onRowSelectionChange: st.setRowSelection,
    onColumnVisibilityChange: (updaterOrValue) => {
      st.setColumnVisibility((prev) => {
        const next = typeof updaterOrValue === "function" ? updaterOrValue(prev) : updaterOrValue;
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
      if (el.scrollHeight - el.scrollTop - el.clientHeight < 240) onLoadMore();
    },
    [hasMore, isLoadingMore, onLoadMore]
  );

  const folderLabel = activeFolderId
    ? folders.find((f) => f.id === activeFolderId)?.name || "Current Folder"
    : activeView === "favorites"
    ? "Starred Favorites"
    : activeView === "recent"
    ? "Recently Visited"
    : activeView === "unsorted"
    ? "Inbox / Unsorted"
    : activeView === "archive"
    ? "Archive"
    : "All Sites";

  return (
    <div className="space-y-3">
      <EditBookmarkModal
        bookmark={st.editingBookmark}
        folders={folders}
        open={Boolean(st.editingBookmark)}
        onOpenChange={(open) => !open && st.setEditingBookmark(null)}
        onSave={st.handleSaveEdit}
      />

      <CopyBookmarkModal
        bookmark={st.copyingBookmark}
        isOpen={Boolean(st.copyingBookmark)}
        onClose={() => st.setCopyingBookmark(null)}
        folders={folders}
        onSuccess={onRefreshData}
      />

      <BulkActionBar
        selectedCount={st.selectedIds.length}
        folders={folders}
        onClearSelection={() => st.setRowSelection({})}
        onBulkMove={st.handleBulkMove}
        onBulkCopy={st.handleBulkCopy}
        onBulkFavorite={st.handleBulkFavorite}
        onBulkArchive={st.handleBulkArchive}
        onBulkDelete={() => {
          if (st.selectedIds.length > 0) st.setIsBulkDeleteOpen(true);
        }}
        onBulkExport={st.handleBulkExport}
        isArchiveView={st.filteredData.length > 0 && st.filteredData.every((b) => b.isArchived)}
      />

      <FolderVisualAnalytics
        folderId={activeFolderId || `page_${activeView || "all"}`}
        folderName={folderLabel}
        bookmarks={data}
        folders={folders}
        activeFilter={st.activeChartFilter}
        onFilterChange={st.setActiveChartFilter}
        onOpenPreview={onOpenPreview}
        onEditBookmark={st.setEditingBookmark}
        onToggleFavorite={st.handleToggleFavorite}
        onToggleArchive={st.handleToggleArchive}
        onDeleteBookmark={onDeleteBookmark}
      />

      <BookmarkTableToolbar
        globalFilter={st.globalFilter}
        onGlobalFilterChange={st.setGlobalFilter}
        onSearchChange={onSearchChange}
        filterMenuOpen={st.filterMenuOpen}
        onFilterMenuOpenChange={st.setFilterMenuOpen}
        viewMenuOpen={st.viewMenuOpen}
        onViewMenuOpenChange={st.setViewMenuOpen}
        columnFilters={st.columnFilters}
        onSaveColumnFilters={st.handleSaveColumnFilters}
        statusFilter={st.statusFilter}
        onStatusFilterChange={st.setStatusFilter}
        filteredCount={st.filteredData.length}
        folders={folders}
        sorting={st.sorting}
        onSortingChange={st.handleSortingChange}
        isCustomView={st.isCustomView}
        onToggleCustomSync={st.handleToggleCustomSync}
        viewMode={st.viewMode}
        onViewModeChange={st.setViewMode}
        cardFallbackMode={st.cardFallbackMode}
        onCardFallbackChange={st.setCardFallback}
        columnVisibility={st.columnVisibility}
        onToggleColumn={st.handleToggleColumn}
      />

      {st.viewMode === "table" ? (
        <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
          <div
            ref={tableContainerRef}
            onScroll={handleTableScroll}
            className="overflow-x-auto overflow-y-auto mk-scroll-x mk-scroll max-h-[75vh]"
          >
            <table className="w-full min-w-180 table-fixed text-left text-xs border-collapse lg:min-w-0">
              <thead className="sticky top-0 z-20 bg-card border-b border-border">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="bg-muted/50 text-muted-foreground font-medium">
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        style={{ width: TABLE_COLUMN_WIDTHS[header.column.id] }}
                        className="truncate py-2 px-1.5 select-none text-2xs tracking-wide whitespace-nowrap xl:px-2.5"
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-border">
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="py-16 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">No bookmarks here yet</span>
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
                        <td colSpan={columns.length} style={{ height: `${paddingTop}px`, padding: 0 }} />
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
                                onDragStart={(e) => st.handleBookmarkDragStart(e, row.original.id)}
                                onClick={() => {
                                  st.setFocusedIndex(index);
                                  onOpenPreview?.(row.original);
                                }}
                                className={`hover:bg-accent/45 transition-colors group cursor-pointer ${
                                  row.getIsSelected() ? "bg-primary/5" : ""
                                } ${
                                  st.focusedIndex === index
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
                        <td colSpan={columns.length} style={{ height: `${paddingBottom}px`, padding: 0 }} />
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
      ) : st.viewMode === "board" ? (
        <BookmarkKanbanView
          kanbanColumns={st.kanbanColumns}
          dropTargetColumn={st.dropTargetColumn}
          setDropTargetColumn={st.setDropTargetColumn}
          handleBulkMove={st.handleBulkMove}
          copiedId={st.copiedId}
          getParentFolderInfo={st.getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={st.recordVisit}
          handleToggleFavorite={st.handleToggleFavorite}
          handleCopyLink={st.handleCopyLink}
          setCopyingBookmark={st.setCopyingBookmark}
          setEditingBookmark={st.setEditingBookmark}
          handleToggleArchive={st.handleToggleArchive}
          handleBookmarkDragStart={st.handleBookmarkDragStart}
        />
      ) : st.viewMode === "cards" ? (
        <BookmarkCardsView
          filteredData={st.filteredData}
          cardFallbackMode={st.cardFallbackMode}
          copiedId={st.copiedId}
          focusedIndex={st.focusedIndex}
          setFocusedIndex={st.setFocusedIndex}
          getParentFolderInfo={st.getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={st.recordVisit}
          handleToggleFavorite={st.handleToggleFavorite}
          handleCopyLink={st.handleCopyLink}
          setCopyingBookmark={st.setCopyingBookmark}
          setEditingBookmark={st.setEditingBookmark}
          handleBookmarkDragStart={st.handleBookmarkDragStart}
        />
      ) : st.viewMode === "list" ? (
        <BookmarkListView
          filteredData={st.filteredData}
          copiedId={st.copiedId}
          focusedIndex={st.focusedIndex}
          setFocusedIndex={st.setFocusedIndex}
          getParentFolderInfo={st.getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={st.recordVisit}
          handleToggleFavorite={st.handleToggleFavorite}
          handleCopyLink={st.handleCopyLink}
          setCopyingBookmark={st.setCopyingBookmark}
          setEditingBookmark={st.setEditingBookmark}
          handleToggleArchive={st.handleToggleArchive}
          handleBookmarkDragStart={st.handleBookmarkDragStart}
        />
      ) : (
        <BookmarkCompactView
          filteredData={st.filteredData}
          copiedId={st.copiedId}
          focusedIndex={st.focusedIndex}
          setFocusedIndex={st.setFocusedIndex}
          getParentFolderInfo={st.getParentFolderInfo}
          onOpenPreview={onOpenPreview}
          recordVisit={st.recordVisit}
          handleToggleFavorite={st.handleToggleFavorite}
          handleCopyLink={st.handleCopyLink}
          setCopyingBookmark={st.setCopyingBookmark}
          handleToggleArchive={st.handleToggleArchive}
          handleBookmarkDragStart={st.handleBookmarkDragStart}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(st.deleteTarget)}
        onOpenChange={(open) => !open && st.setDeleteTarget(null)}
        onConfirm={st.confirmSingleDelete}
        title="Delete Bookmark"
        itemName={st.deleteTarget?.title}
      />

      <ConfirmDeleteModal
        open={st.isBulkDeleteOpen}
        onOpenChange={st.setIsBulkDeleteOpen}
        onConfirm={st.confirmBulkDelete}
        title="Delete Selected Bookmarks"
        isBulk={true}
        count={st.selectedIds.length}
      />
    </div>
  );
}
