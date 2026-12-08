"use client";

import * as React from "react";
import { Archive, ArchiveRestore, Check, Copy, Edit2, ExternalLink, FolderPlus, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { BookmarkWithDetails } from "@/server/db/schema";

export interface KanbanColumnData {
  id: string;
  name: string;
  icon: string;
  color: string;
  bookmarks: BookmarkWithDetails[];
}

export interface SharedBookmarkItemHandlers {
  copiedId: string | null;
  focusedIndex: number | null;
  setFocusedIndex: (idx: number) => void;
  getParentFolderInfo: (bm: BookmarkWithDetails) => {
    name: string;
    icon: string;
    color: string;
  };
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  recordVisit: (bm: BookmarkWithDetails) => void;
  handleToggleFavorite: (bm: BookmarkWithDetails) => void;
  handleCopyLink: (url: string, id: string) => void;
  setCopyingBookmark: (bm: BookmarkWithDetails) => void;
  setEditingBookmark: (bm: BookmarkWithDetails) => void;
  handleToggleArchive: (bm: BookmarkWithDetails) => void;
  handleBookmarkDragStart: (e: React.DragEvent, bookmarkId: string) => void;
}

export function BookmarkKanbanView({
  kanbanColumns,
  dropTargetColumn,
  setDropTargetColumn,
  handleBulkMove,
  copiedId,
  getParentFolderInfo,
  onOpenPreview,
  recordVisit,
  handleToggleFavorite,
  handleCopyLink,
  setCopyingBookmark,
  setEditingBookmark,
  handleToggleArchive,
  handleBookmarkDragStart,
}: Omit<SharedBookmarkItemHandlers, "focusedIndex" | "setFocusedIndex"> & {
  kanbanColumns: KanbanColumnData[];
  dropTargetColumn: string | null;
  setDropTargetColumn: (id: string | null) => void;
  handleBulkMove: (folderId: string | null, explicitIds?: string[]) => void;
}) {
  return (
    <div className="flex min-h-96 items-start gap-3 overflow-x-auto mk-scroll-x pb-4 pt-1">
      {kanbanColumns.map((col) => (
        <div
          key={col.id}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("application/x-markly-bookmarks")) {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "move";
              if (dropTargetColumn !== col.id) setDropTargetColumn(col.id);
            }
          }}
          onDragLeave={() => {
            if (dropTargetColumn === col.id) setDropTargetColumn(null);
          }}
          onDrop={(e) => {
            setDropTargetColumn(null);
            const bookmarksJson = e.dataTransfer.getData("application/x-markly-bookmarks");
            if (bookmarksJson) {
              e.preventDefault();
              e.stopPropagation();
              try {
                const ids = JSON.parse(bookmarksJson) as unknown;
                if (Array.isArray(ids) && ids.length > 0) {
                  handleBulkMove(col.id === "__UNSORTED__" ? null : col.id, ids as string[]);
                }
              } catch {}
            }
          }}
          className={`w-72 flex-shrink-0 rounded-xl border bg-card flex flex-col max-h-[75vh] transition-colors ${
            dropTargetColumn === col.id ? "border-primary bg-primary/5 ring-1 ring-primary/40" : "border-border"
          }`}
        >
          <div className="p-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2 truncate">
              <FolderIconRenderer icon={col.icon} color={col.color} className="h-4 w-4 flex-shrink-0" />
              <span className="font-semibold text-xs text-foreground truncate">{col.name}</span>
            </div>
            <Badge variant="secondary" className="text-xs px-1.5 py-0 font-mono">
              {col.bookmarks.length}
            </Badge>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto mk-scroll p-2">
            {col.bookmarks.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-xs border border-dashed border-border/60 rounded-lg">
                No items in this collection
              </div>
            ) : (
              col.bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  draggable={true}
                  onDragStart={(e) => handleBookmarkDragStart(e, bm.id)}
                  onClick={() => (onOpenPreview ? onOpenPreview(bm) : recordVisit(bm))}
                  className="group space-y-1.5 rounded-lg border border-border bg-background p-2.5 text-xs cursor-pointer transition-colors hover:border-border-strong"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <BookmarkIcon
                        src={bm.iconUrl}
                        domain={bm.domain}
                        alt={bm.title}
                        className="h-4 w-4 rounded object-contain flex-shrink-0"
                      />
                      <span className="font-medium text-xs text-foreground truncate hover:underline cursor-pointer">
                        {bm.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFavorite(bm);
                      }}
                      className="cursor-pointer text-muted-foreground/30 hover:text-amber-500 flex-shrink-0"
                    >
                      <Star className={`h-3.5 w-3.5 ${bm.isFavorite ? "text-amber-500 fill-amber-500" : ""}`} />
                    </button>
                  </div>

                  {bm.description && <p className="text-xs text-muted-foreground line-clamp-2">{bm.description}</p>}

                  {bm.tags && bm.tags.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      {bm.tags.slice(0, 2).map((t) => (
                        <span
                          key={t.id}
                          className="px-1.5 py-0.5 rounded text-xs font-medium"
                          style={{ backgroundColor: `${t.color}15`, color: t.color }}
                        >
                          #{t.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs text-muted-foreground">
                    <span className="truncate max-w-32 font-mono">{bm.domain}</span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyLink(bm.url, bm.id);
                        }}
                        className="hover:text-foreground cursor-pointer p-0.5"
                        title="Copy Link"
                      >
                        {copiedId === bm.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCopyingBookmark(bm);
                        }}
                        className="hover:text-foreground cursor-pointer p-0.5"
                        title="Copy to Folder..."
                      >
                        <FolderPlus className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingBookmark(bm);
                        }}
                        className="hover:text-foreground cursor-pointer p-0.5"
                        title="Edit"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleArchive(bm);
                        }}
                        className={`cursor-pointer p-0.5 ${
                          bm.isArchived ? "text-primary hover:text-primary" : "hover:text-foreground"
                        }`}
                        title={bm.isArchived ? `Unarchive back to ${getParentFolderInfo(bm).name}` : "Archive"}
                      >
                        {bm.isArchived ? <ArchiveRestore className="h-3 w-3" /> : <Archive className="h-3 w-3" />}
                      </button>
                      <a
                        href={bm.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          recordVisit(bm);
                        }}
                        className="hover:text-foreground inline-flex items-center p-0.5"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
