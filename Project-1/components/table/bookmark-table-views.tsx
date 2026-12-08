"use client";

import * as React from "react";
import { Archive, ArchiveRestore, Check, Copy, Edit2, ExternalLink, FolderPlus, Star } from "lucide-react";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { BookmarkWithDetails } from "@/server/db/schema";
import type { SharedBookmarkItemHandlers } from "./bookmark-kanban-view";

export { BookmarkKanbanView, type KanbanColumnData } from "./bookmark-kanban-view";
export { BookmarkCardsView } from "./bookmark-cards-view";

export function BookmarkListView({
  filteredData,
  copiedId,
  focusedIndex,
  setFocusedIndex,
  getParentFolderInfo,
  onOpenPreview,
  recordVisit,
  handleToggleFavorite,
  handleCopyLink,
  setCopyingBookmark,
  setEditingBookmark,
  handleToggleArchive,
  handleBookmarkDragStart,
}: SharedBookmarkItemHandlers & { filteredData: BookmarkWithDetails[] }) {
  return (
    <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
      {filteredData.map((bm, index) => {
        const parentInfo = getParentFolderInfo(bm);
        return (
          <div
            key={bm.id}
            data-bookmark-index={index}
            draggable={true}
            onDragStart={(e) => handleBookmarkDragStart(e, bm.id)}
            className={`relative flex items-center justify-between px-3.5 py-2.5 hover:bg-accent/45 text-xs group transition-colors ${
              focusedIndex === index ? "bg-accent/50 shadow-[inset_2px_0_0_var(--primary)]" : ""
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
              <button
                type="button"
                aria-label={bm.isFavorite ? `Remove ${bm.title} from favorites` : `Add ${bm.title} to favorites`}
                onClick={() => handleToggleFavorite(bm)}
                className="relative z-10 cursor-pointer flex-shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Star
                  className={`h-4 w-4 ${
                    bm.isFavorite ? "text-amber-500 fill-amber-500" : "text-muted-foreground/25 group-hover:text-muted-foreground"
                  }`}
                />
              </button>

              <BookmarkIcon
                src={bm.iconUrl}
                alt={bm.title}
                domain={bm.domain}
                className="h-4.5 w-4.5 rounded object-contain flex-shrink-0"
              />

              <button
                type="button"
                onClick={() => {
                  setFocusedIndex(index);
                  if (onOpenPreview) onOpenPreview(bm);
                  else recordVisit(bm);
                }}
                className="font-semibold text-xs text-foreground group-hover:underline truncate cursor-pointer text-left after:absolute after:inset-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {bm.title}
              </button>

              <span className="text-xs text-muted-foreground px-1.5 py-0.5 rounded bg-muted/40 font-mono hidden md:inline truncate">
                {bm.domain}
              </span>

              {bm.tags && bm.tags.length > 0 && (
                <div className="hidden lg:flex items-center gap-1">
                  {bm.tags.slice(0, 3).map((t) => (
                    <span
                      key={t.id}
                      className="text-xs px-1.5 py-0.5 rounded font-medium"
                      style={{ backgroundColor: `${t.color}15`, color: t.color }}
                    >
                      #{t.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="relative z-10 flex items-center gap-3 text-muted-foreground text-xs flex-shrink-0">
              <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                <FolderIconRenderer icon={parentInfo.icon} color={parentInfo.color} className="h-3.5 w-3.5" />
                <span className="truncate max-w-28 hidden sm:inline">{parentInfo.name}</span>
              </span>

              <span className="font-mono tabular-nums hidden sm:inline">{bm.visitCount} visits</span>

              <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  aria-label={`Copy link for ${bm.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyLink(bm.url, bm.id);
                  }}
                  className="p-1 hover:text-foreground rounded cursor-pointer"
                  title="Copy URL"
                >
                  {copiedId === bm.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label={`Copy ${bm.title} to folder`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCopyingBookmark(bm);
                  }}
                  className="p-1 hover:text-foreground rounded cursor-pointer"
                  title="Copy to folder"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                </button>
                <button
                  type="button"
                  aria-label={`Edit ${bm.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingBookmark(bm);
                  }}
                  className="p-1 hover:text-foreground rounded cursor-pointer"
                  title="Edit"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={bm.isArchived ? `Unarchive ${bm.title}` : `Archive ${bm.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleArchive(bm);
                  }}
                  className={`p-1 rounded cursor-pointer ${
                    bm.isArchived ? "text-primary hover:text-primary" : "hover:text-foreground"
                  }`}
                  title={bm.isArchived ? `Unarchive back to ${parentInfo.name}` : "Archive"}
                >
                  {bm.isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                </button>
                <a
                  href={bm.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${bm.title} in new tab`}
                  onClick={(e) => {
                    e.stopPropagation();
                    recordVisit(bm);
                  }}
                  className="p-1 hover:text-foreground rounded"
                  title="Open website"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BookmarkCompactView({
  filteredData,
  copiedId,
  focusedIndex,
  setFocusedIndex,
  getParentFolderInfo,
  onOpenPreview,
  recordVisit,
  handleToggleFavorite,
  handleCopyLink,
  setCopyingBookmark,
  handleToggleArchive,
  handleBookmarkDragStart,
}: Omit<SharedBookmarkItemHandlers, "setEditingBookmark"> & {
  filteredData: BookmarkWithDetails[];
}) {
  return (
    <div className="rounded-xl border border-border bg-card divide-y divide-border text-xs overflow-hidden">
      {filteredData.map((bm, index) => {
        const parentInfo = getParentFolderInfo(bm);
        return (
          <div
            key={bm.id}
            data-bookmark-index={index}
            draggable={true}
            onDragStart={(e) => handleBookmarkDragStart(e, bm.id)}
            className={`relative flex items-center justify-between px-2.5 py-1 hover:bg-accent/45 group transition-colors ${
              focusedIndex === index ? "bg-accent/50 shadow-[inset_2px_0_0_var(--primary)]" : ""
            }`}
          >
            <div className="flex items-center gap-2 truncate min-w-0 flex-1">
              <button
                type="button"
                aria-label={bm.isFavorite ? `Remove ${bm.title} from favorites` : `Add ${bm.title} to favorites`}
                onClick={() => handleToggleFavorite(bm)}
                className="relative z-10 cursor-pointer flex-shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Star
                  className={`h-3 w-3 ${
                    bm.isFavorite ? "text-amber-500 fill-amber-500" : "text-muted-foreground/20 group-hover:text-muted-foreground"
                  }`}
                />
              </button>

              <BookmarkIcon
                src={bm.iconUrl}
                alt={bm.title}
                domain={bm.domain}
                className="h-3.5 w-3.5 rounded object-contain flex-shrink-0"
              />

              <button
                type="button"
                onClick={() => {
                  setFocusedIndex(index);
                  if (onOpenPreview) onOpenPreview(bm);
                  else recordVisit(bm);
                }}
                className="font-medium group-hover:underline text-foreground truncate max-w-sm sm:max-w-md cursor-pointer text-left after:absolute after:inset-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {bm.title}
              </button>

              <span className="text-xs text-muted-foreground font-mono truncate hidden md:inline">{bm.domain}</span>
            </div>

            <div className="relative z-10 flex items-center gap-2 text-muted-foreground text-xs flex-shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1">
                <FolderIconRenderer icon={parentInfo.icon} color={parentInfo.color} className="h-3 w-3" />
                <span className="truncate max-w-24">{parentInfo.name}</span>
              </span>

              <button
                type="button"
                aria-label={`Copy link for ${bm.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyLink(bm.url, bm.id);
                }}
                className="p-0.5 hover:text-foreground cursor-pointer opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                title="Copy link"
              >
                {copiedId === bm.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              </button>

              <button
                type="button"
                aria-label={`Copy ${bm.title} to folder`}
                onClick={(e) => {
                  e.stopPropagation();
                  setCopyingBookmark(bm);
                }}
                className="p-0.5 hover:text-foreground cursor-pointer opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                title="Copy to folder"
              >
                <FolderPlus className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              </button>

              <button
                type="button"
                aria-label={bm.isArchived ? `Unarchive ${bm.title}` : `Archive ${bm.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleArchive(bm);
                }}
                className={`p-0.5 cursor-pointer opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 ${
                  bm.isArchived ? "text-primary hover:text-primary" : "hover:text-foreground"
                }`}
                title={bm.isArchived ? `Unarchive back to ${parentInfo.name}` : "Archive"}
              >
                {bm.isArchived ? <ArchiveRestore className="h-3 w-3" /> : <Archive className="h-3 w-3" />}
              </button>

              <a
                href={bm.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${bm.title} in new tab`}
                onClick={(e) => {
                  e.stopPropagation();
                  recordVisit(bm);
                }}
                className="hover:text-foreground p-0.5 inline-flex items-center"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
