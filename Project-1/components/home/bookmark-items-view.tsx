"use client";

import * as React from "react";
import { Archive, Bookmark, ExternalLink, Star } from "lucide-react";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import type { BookmarkWithDetails } from "@/server/db/schema";
import {
  getDomainGradient,
  type CardCoverStyle,
  type WidgetItemLimit,
  type WidgetViewMode,
  WidgetBoxContext,
} from "./widget-box-types";

export interface BookmarkItemsViewProps {
  items: BookmarkWithDetails[];
  mode: WidgetViewMode;
  cardCoverStyle?: CardCoverStyle;
  emptyMessage?: string;
  limit?: WidgetItemLimit;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: ((id: string, title?: string) => void) | ((bm: BookmarkWithDetails) => void);
  handleSiteVisit?: (bm: BookmarkWithDetails) => void;
  formatTimeAgo?: (timestamp: string | number | Date | null | undefined) => string;
  getParentName?: (bm: BookmarkWithDetails) => string;
}

function defaultSiteVisit(bm: BookmarkWithDetails) {
  try {
    window.open(bm.url, "_blank");
  } catch {}
}

function defaultFormatTimeAgo(ts: string | number | Date | null | undefined): string {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export function BookmarkItemsView({
  items,
  mode,
  cardCoverStyle: propCardCoverStyle,
  emptyMessage = "No bookmarks in this view yet",
  limit = "auto",
  onOpenPreview,
  onEditBookmark,
  onToggleFavorite,
  onToggleArchive,
  handleSiteVisit = defaultSiteVisit,
  formatTimeAgo = defaultFormatTimeAgo,
  getParentName = (bm) => bm.domain || "Workspace",
}: BookmarkItemsViewProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(0);
  const [containerHeight, setContainerHeight] = React.useState<number>(0);
  const boxCtx = React.useContext(WidgetBoxContext);

  React.useEffect(() => {
    if (!containerRef.current) return;
    const target = containerRef.current.parentElement || containerRef.current;
    const updateSize = () => {
      const rect = target.getBoundingClientRect();
      if (rect.width > 20) setContainerWidth(Math.floor(rect.width));
      if (rect.height > 20) setContainerHeight(Math.floor(rect.height));
    };
    updateSize();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 20) setContainerWidth(Math.floor(entry.contentRect.width));
        if (entry.contentRect.height > 20) setContainerHeight(Math.floor(entry.contentRect.height));
      }
    });
    ro.observe(target);
    return () => ro.disconnect();
  }, []);

  const adaptiveCount = React.useMemo(() => {
    if (typeof limit === "number") return limit;
    if (limit === "all") return items.length;

    const availableHeight =
      containerHeight > 40
        ? containerHeight
        : boxCtx.boxHeight
        ? boxCtx.boxHeight - 44
        : boxCtx.rowSpan === 2
        ? 380
        : 180;

    if (mode === "grid") {
      const cols = containerWidth >= 1000 ? 4 : containerWidth >= 680 ? 3 : containerWidth >= 400 ? 2 : 1;
      const rows = Math.max(1, Math.floor((availableHeight - 16) / 60));
      return Math.max(cols, cols * rows);
    }

    if (mode === "cards") {
      const cols = containerWidth >= 1100 ? 4 : containerWidth >= 750 ? 3 : containerWidth >= 480 ? 2 : 1;
      const rows = Math.max(1, Math.floor((availableHeight - 16) / 190));
      return Math.max(cols, cols * rows);
    }

    if (mode === "compact") {
      const cols = containerWidth >= 750 ? 3 : containerWidth >= 480 ? 2 : 1;
      const rows = Math.max(1, Math.floor((availableHeight - 16) / 36));
      return Math.max(cols, cols * rows);
    }

    return Math.max(1, Math.floor((availableHeight - 12) / 44));
  }, [limit, items.length, mode, containerWidth, containerHeight, boxCtx.boxHeight, boxCtx.rowSpan]);

  const displayItems =
    limit === "all" ? items : typeof limit === "number" ? items.slice(0, limit) : items.slice(0, adaptiveCount);

  const handleItemClick = (bm: BookmarkWithDetails) => {
    if (onOpenPreview) {
      onOpenPreview(bm);
      return;
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("markly-open-preview", { detail: bm }));
    }
    if (onEditBookmark) {
      onEditBookmark(bm);
    }
  };

  if (displayItems.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-muted-foreground flex flex-col items-center justify-center gap-2">
        <Bookmark className="h-5 w-5 text-muted-foreground/30" />
        <span>{emptyMessage}</span>
      </div>
    );
  }

  if (mode === "grid") {
    return (
      <div
        ref={containerRef}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2 p-2.5 min-h-0 w-full"
      >
        {displayItems.map((bm) => (
          <div
            key={bm.id}
            className="relative h-13 min-h-13 max-h-13 rounded-xl border border-border bg-card hover:bg-secondary/30 px-2.5 py-1.5 shadow-surface hover:border-border-strong transition-colors flex items-center justify-between gap-2 group overflow-hidden"
          >
            <button
              type="button"
              onClick={() => handleItemClick(bm)}
              className="flex items-center gap-2 truncate min-w-0 flex-1 text-left cursor-pointer rounded-md after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookmarkIcon
                src={bm.iconUrl}
                alt={bm.title}
                domain={bm.domain}
                className="h-6 w-6 rounded object-contain bg-background flex-shrink-0 border border-border/40"
              />
              <span className="block truncate min-w-0 flex-1">
                <span className="text-xs font-medium group-hover:underline text-foreground truncate block">
                  {bm.title}
                </span>
                <span className="flex items-center gap-1.5 text-2xs text-muted-foreground font-mono">
                  <span className="truncate max-w-28">{bm.domain}</span>
                  <span>•</span>
                  <span className="tabular-nums">
                    {bm.visitCount ? `${bm.visitCount} visits` : formatTimeAgo(bm.createdAt)}
                  </span>
                </span>
              </span>
            </button>

            <div className="relative z-10 flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
              {onToggleFavorite && (
                <button
                  type="button"
                  aria-label={bm.isFavorite ? `Unstar ${bm.title}` : `Star ${bm.title}`}
                  onClick={() => onToggleFavorite(bm)}
                  className={`h-6 w-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                    bm.isFavorite ? "text-amber-500" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title={bm.isFavorite ? "Unstar" : "Star"}
                >
                  <Star className={`h-3 w-3 ${bm.isFavorite ? "fill-amber-500" : ""}`} />
                </button>
              )}
              {onToggleArchive && (
                <button
                  type="button"
                  aria-label={`Archive ${bm.title}`}
                  onClick={() => onToggleArchive(bm)}
                  className="h-6 w-6 rounded hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                  title="Archive"
                >
                  <Archive className="h-3 w-3" />
                </button>
              )}
              <a
                href={bm.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${bm.title} in new tab`}
                onClick={() => handleSiteVisit(bm)}
                className="h-6 w-6 rounded bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
                title="Launch site"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (mode === "list") {
    return (
      <div ref={containerRef} className="divide-y divide-border min-h-0 w-full">
        {displayItems.map((bm) => {
          const timeAgo = formatTimeAgo(bm.lastClickedAt || bm.lastVisitedAt || bm.createdAt);
          return (
            <div
              key={bm.id}
              className="relative h-10.5 min-h-10.5 px-3.5 py-1.5 flex items-center justify-between gap-2.5 hover:bg-muted/40 transition-colors group text-xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() => handleItemClick(bm)}
                className="flex items-center gap-2.5 min-w-0 flex-1 truncate text-left cursor-pointer rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <BookmarkIcon
                  src={bm.iconUrl}
                  alt={bm.title}
                  domain={bm.domain}
                  className="h-5 w-5 rounded object-contain flex-shrink-0 border border-border/40"
                />
                <span className="block truncate min-w-0">
                  <span className="block font-medium group-hover:underline text-foreground truncate leading-tight">
                    {bm.title}
                  </span>
                  <span className="flex items-center gap-1.5 text-3xs text-muted-foreground font-mono">
                    <span className="truncate max-w-32">{bm.domain}</span>
                    <span>•</span>
                    <span className="truncate max-w-28 text-muted-foreground/80">{getParentName(bm)}</span>
                    <span>•</span>
                    <span>{timeAgo}</span>
                  </span>
                </span>
              </button>

              <div className="relative z-10 flex items-center gap-1 flex-shrink-0">
                {onToggleFavorite && (
                  <button
                    type="button"
                    aria-label={bm.isFavorite ? `Unstar ${bm.title}` : `Star ${bm.title}`}
                    onClick={() => onToggleFavorite(bm)}
                    className={`h-6 w-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                      bm.isFavorite ? "text-amber-500" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title={bm.isFavorite ? "Unstar" : "Star"}
                  >
                    <Star className={`h-3 w-3 ${bm.isFavorite ? "fill-amber-500" : ""}`} />
                  </button>
                )}
                {onToggleArchive && (
                  <button
                    type="button"
                    aria-label={`Archive ${bm.title}`}
                    onClick={() => onToggleArchive(bm)}
                    className="h-6 w-6 rounded hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    title="Archive"
                  >
                    <Archive className="h-3 w-3" />
                  </button>
                )}
                <a
                  href={bm.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${bm.title} in new tab`}
                  onClick={() => handleSiteVisit(bm)}
                  className="h-6 w-6 rounded bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                  title="Launch site"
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

  if (mode === "table") {
    return (
      <div ref={containerRef} className="w-full overflow-x-auto min-h-0 text-xs">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/70 bg-muted/40 mk-eyebrow">
              <th className="py-2 px-3">Title &amp; Link</th>
              <th className="py-2 px-2.5">Domain</th>
              <th className="py-2 px-2.5 text-center">Visits</th>
              <th className="py-2 px-2.5 text-right">Added</th>
              <th className="py-2 px-2.5 text-right">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {displayItems.map((bm) => (
              <tr
                key={bm.id}
                tabIndex={0}
                onClick={() => handleItemClick(bm)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleItemClick(bm);
                  }
                }}
                className="hover:bg-muted/30 transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <td className="py-2 px-3 max-w-64 truncate">
                  <div className="flex items-center gap-2 truncate">
                    <BookmarkIcon
                      src={bm.iconUrl}
                      alt={bm.title}
                      domain={bm.domain}
                      className="h-4 w-4 rounded object-contain shrink-0"
                    />
                    <span className="font-medium text-foreground truncate group-hover:text-primary">{bm.title}</span>
                  </div>
                </td>
                <td className="py-2 px-2.5 text-muted-foreground font-mono text-2xs truncate max-w-36">{bm.domain}</td>
                <td className="py-2 px-2.5 text-center font-mono text-2xs tabular-nums text-foreground/80">
                  {bm.visitCount || 0}
                </td>
                <td className="py-2 px-2.5 text-right font-mono text-3xs text-muted-foreground tabular-nums whitespace-nowrap">
                  {formatTimeAgo(bm.createdAt)}
                </td>
                <td className="py-2 px-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(bm)}
                        className={`h-5 w-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
                          bm.isFavorite ? "text-amber-500" : "text-muted-foreground/30 hover:text-muted-foreground"
                        }`}
                      >
                        <Star className={`h-2.5 w-2.5 ${bm.isFavorite ? "fill-amber-500" : ""}`} />
                      </button>
                    )}
                    <a
                      href={bm.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => handleSiteVisit(bm)}
                      className="h-5 w-5 rounded bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                      title="Open in new tab"
                    >
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (mode === "cards") {
    const cover = propCardCoverStyle || boxCtx.cardCoverStyle || "thumbnail";
    return (
      <div
        ref={containerRef}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3 p-2.5 min-h-0 w-full"
      >
        {displayItems.map((bm) => {
          const gradientBg = getDomainGradient(bm.domain || bm.title || "markly");
          return (
            <div
              key={bm.id}
              className="relative rounded-xl border border-border bg-card overflow-hidden shadow-surface hover:border-border-strong hover:shadow-surface transition-colors flex flex-col justify-between group"
            >
              <div className="relative h-28 w-full bg-secondary overflow-hidden border-b border-border/60">
                {cover === "monogram" ? (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-3 relative select-none"
                    style={{ background: gradientBg }}
                  >
                    <div className="p-2 rounded-xl bg-black/30 border border-white/15 mb-1 flex items-center justify-center">
                      <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-6 w-6 rounded object-contain" />
                    </div>
                    <div className="text-xs font-semibold text-white/95 truncate max-w-[85%] text-center">{bm.title}</div>
                    <div className="text-3xs font-mono text-white/60 truncate max-w-[80%] text-center">{bm.domain}</div>
                  </div>
                ) : cover === "icon" ? (
                  <div className="h-full w-full bg-muted/30 flex flex-col items-center justify-center gap-1.5 p-3">
                    <div className="p-2.5 rounded-xl bg-card border border-border shadow-surface">
                      <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-7 w-7 rounded object-contain" />
                    </div>
                    <span className="text-2xs font-mono text-muted-foreground truncate max-w-[80%]">{bm.domain}</span>
                  </div>
                ) : (
                  <div className="relative w-full h-full bg-secondary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        bm.imageUrl && !bm.imageUrl.includes("avatar-") && !bm.imageUrl.includes("thum.io")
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
                          target.src = `https://api.microlink.io/?url=${encodeURIComponent(bm.url)}&screenshot=true&meta=false&embed=screenshot.url`;
                        } else {
                          target.style.display = "none";
                        }
                      }}
                    />
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-3 select-none"
                      style={{ background: gradientBg }}
                    >
                      <div className="p-2 rounded-xl bg-black/30 border border-white/15 mb-1 flex items-center justify-center">
                        <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-6 w-6 rounded object-contain" />
                      </div>
                      <span className="text-xs font-semibold text-white truncate max-w-[85%]">{bm.title}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleItemClick(bm)}
                  className="flex items-center gap-2 truncate min-w-0 flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-4 w-4 rounded object-contain flex-shrink-0" />
                  <span className="block truncate min-w-0">
                    <span className="block text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors">{bm.title}</span>
                    <span className="block text-3xs text-muted-foreground font-mono truncate">{bm.domain}</span>
                  </span>
                </button>
                <div className="relative z-10 flex items-center gap-1 shrink-0">
                  {onToggleFavorite && (
                    <button
                      type="button"
                      aria-label={bm.isFavorite ? `Unstar ${bm.title}` : `Star ${bm.title}`}
                      onClick={() => onToggleFavorite(bm)}
                      className={`h-6 w-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                        bm.isFavorite ? "text-amber-500" : "text-muted-foreground hover:text-foreground"
                      }`}
                      title={bm.isFavorite ? "Unstar" : "Star"}
                    >
                      <Star className={`h-3 w-3 ${bm.isFavorite ? "fill-amber-500" : ""}`} />
                    </button>
                  )}
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${bm.title} in new tab`}
                    onClick={() => handleSiteVisit(bm)}
                    className="h-6 w-6 rounded bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                    title="Launch site"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="divide-y divide-border/60 min-h-0 w-full">
      {displayItems.map((bm) => (
        <div
          key={bm.id}
          className="relative h-8.5 min-h-8.5 px-3.5 py-1 flex items-center justify-between gap-2.5 hover:bg-muted/30 transition-colors group text-xs overflow-hidden"
        >
          <button
            type="button"
            onClick={() => handleItemClick(bm)}
            className="flex items-center gap-2 truncate min-w-0 flex-1 text-left cursor-pointer rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-4 w-4 rounded object-contain flex-shrink-0" />
            <span className="font-medium text-foreground truncate group-hover:text-primary">{bm.title}</span>
            <span className="text-2xs text-muted-foreground font-mono truncate hidden sm:inline">({bm.domain})</span>
          </button>
          <div className="relative z-10 flex items-center gap-1.5 flex-shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                aria-label={bm.isFavorite ? `Unstar ${bm.title}` : `Star ${bm.title}`}
                onClick={() => onToggleFavorite(bm)}
                className={`cursor-pointer ${bm.isFavorite ? "text-amber-500" : "text-muted-foreground/30 hover:text-muted-foreground"}`}
              >
                <Star className={`h-3 w-3 ${bm.isFavorite ? "fill-amber-500" : ""}`} />
              </button>
            )}
            <a
              href={bm.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${bm.title} in new tab`}
              onClick={() => handleSiteVisit(bm)}
              className="text-muted-foreground hover:text-foreground p-0.5"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}
