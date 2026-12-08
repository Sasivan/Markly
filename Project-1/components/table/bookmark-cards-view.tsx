"use client";

import * as React from "react";
import { Check, Copy, Edit2, ExternalLink, FolderPlus, Star } from "lucide-react";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { BookmarkWithDetails } from "@/server/db/schema";
import { getDomainGradient, type CardFallbackMode } from "./bookmark-table-types";
import type { SharedBookmarkItemHandlers } from "./bookmark-kanban-view";

export function BookmarkCardsView({
  filteredData,
  cardFallbackMode,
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
  handleBookmarkDragStart,
}: Omit<SharedBookmarkItemHandlers, "handleToggleArchive"> & {
  filteredData: BookmarkWithDetails[];
  cardFallbackMode: CardFallbackMode;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {filteredData.map((bm, index) => {
        const gradientBg = getDomainGradient(bm.domain || bm.title || "markly");
        const parentInfo = getParentFolderInfo(bm);

        return (
          <div
            key={bm.id}
            data-bookmark-index={index}
            draggable={true}
            onDragStart={(e) => handleBookmarkDragStart(e, bm.id)}
            onClick={() => {
              setFocusedIndex(index);
              if (onOpenPreview) onOpenPreview(bm);
              else recordVisit(bm);
            }}
            className={`rounded-xl border border-border bg-card overflow-hidden hover:border-border-strong hover:shadow-raised transition-[border-color,box-shadow] flex flex-col justify-between group cursor-pointer ${
              focusedIndex === index ? "border-primary/60 shadow-raised" : ""
            }`}
          >
            <div className="relative h-36 w-full bg-secondary overflow-hidden border-b border-border">
              {cardFallbackMode === "monogram" ? (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-4 relative select-none"
                  style={{ background: gradientBg }}
                >
                  <svg className="absolute inset-0 w-full h-full opacity-15 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <pattern id={`pat-${bm.id}`} width="20" height="20" patternUnits="userSpaceOnUse">
                        <circle cx="2" cy="2" r="1" fill="white" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill={`url(#pat-${bm.id})`} />
                  </svg>
                  <div className="mb-1 flex items-center justify-center rounded-lg bg-black/45 p-2.5 shadow-raised">
                    <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-8 w-8 rounded object-contain" />
                  </div>
                  <div className="max-w-[85%] truncate text-center text-xs font-semibold tracking-[-0.01em] text-white/95">
                    {bm.title}
                  </div>
                  <div className="mt-0.5 max-w-[80%] truncate text-center font-mono text-2xs text-white/65">{bm.domain}</div>
                </div>
              ) : cardFallbackMode === "icon" ? (
                <div className="h-full w-full bg-muted/30 flex flex-col items-center justify-center gap-2">
                  <div className="p-3 rounded-lg bg-card border border-border">
                    <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-8 w-8 rounded object-contain" />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground truncate max-w-[80%]">{bm.domain}</span>
                </div>
              ) : (
                <div className="relative w-full h-full bg-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      bm.imageUrl && !bm.imageUrl.includes("avatar-")
                        ? bm.imageUrl
                        : `https://s0.wp.com/mshots/v1/${encodeURIComponent(bm.url)}?w=800`
                    }
                    alt={bm.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-top relative z-10"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      if (!target.dataset.fallbackTried) {
                        target.dataset.fallbackTried = "true";
                        target.src = `https://api.microlink.io/?url=${encodeURIComponent(
                          bm.url
                        )}&screenshot=true&meta=false&embed=screenshot.url`;
                      } else {
                        target.style.display = "none";
                      }
                    }}
                  />
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center p-4 select-none"
                    style={{ background: gradientBg }}
                  >
                    <div className="mb-1 flex items-center justify-center rounded-lg bg-black/45 p-2.5 shadow-raised">
                      <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-8 w-8 rounded object-contain" />
                    </div>
                    <div className="max-w-[85%] truncate text-center text-xs font-semibold tracking-[-0.01em] text-white/95">
                      {bm.title}
                    </div>
                    <div className="mt-0.5 max-w-[80%] truncate text-center font-mono text-2xs text-white/65">{bm.domain}</div>
                  </div>
                </div>
              )}
              <div className="absolute bottom-2 left-2.5 max-w-[80%] truncate rounded-sm bg-black/60 px-2 py-0.5 font-mono text-2xs text-white">
                {bm.domain}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleFavorite(bm);
                }}
                className="absolute right-2 top-2 rounded-md bg-black/45 p-1.5 text-white hover:bg-black/65 transition-colors cursor-pointer"
                title={bm.isFavorite ? "Remove from favorites" : "Add to favorites"}
              >
                {bm.isFavorite ? (
                  <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
                ) : (
                  <Star className="h-3.5 w-3.5 text-white/80 hover:text-white" />
                )}
              </button>
            </div>

            <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 truncate">
                  <BookmarkIcon
                    src={bm.iconUrl}
                    alt={bm.title}
                    domain={bm.domain}
                    className="h-5 w-5 rounded object-contain bg-background flex-shrink-0 border border-border/40"
                  />
                  <span className="font-medium text-sm hover:underline text-foreground block truncate cursor-pointer flex-1" title={bm.title}>
                    {bm.title}
                  </span>
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => {
                      e.stopPropagation();
                      recordVisit(bm);
                    }}
                    className="text-muted-foreground hover:text-primary p-0.5 shrink-0"
                    title="Open in new tab"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                {bm.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed font-sans">{bm.description}</p>
                )}

                {bm.tags && bm.tags.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap pt-0.5">
                    {bm.tags.map((t) => (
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
              </div>

              <div className="pt-2.5 mt-2 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-medium">
                  <FolderIconRenderer icon={parentInfo.icon} color={parentInfo.color} className="h-3.5 w-3.5" />
                  <span className="truncate max-w-32">{parentInfo.name}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyLink(bm.url, bm.id);
                    }}
                    className="hover:text-foreground cursor-pointer"
                    title="Copy Link"
                  >
                    {copiedId === bm.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCopyingBookmark(bm);
                    }}
                    className="hover:text-foreground cursor-pointer"
                    title="Copy to Folder..."
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingBookmark(bm);
                    }}
                    className="hover:text-foreground cursor-pointer"
                    title="Edit Details"
                  >
                    <Edit2 className="h-3.5 w-3.5 text-primary" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
