"use client";

import * as React from "react";
import { Calendar, ChevronDown, ChevronRight, Clock, ExternalLink, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";

export interface RecycleBinItem {
  id: string;
  userId: string;
  itemType: "folder" | "bookmark";
  itemId: string;
  title: string;
  originalFolderId: string | null;
  originalFolderName: string | null;
  icon: string | null;
  color: string | null;
  itemData: string;
  deletedAt: number;
  retentionDays: number;
  expiresInDays: number;
  expiresInHours: number;
}

interface ParsedRecycleData {
  url?: string;
  domain?: string;
  iconUrl?: string;
  bookmarks?: Array<{
    id: string;
    title: string;
    url?: string;
    domain?: string;
    iconUrl?: string;
    icon_url?: string;
  }>;
}

function getExpirationInfo(deletedAt: number, currentRetention: number) {
  if (currentRetention === 0) return { label: "Never expires", isExpiringSoon: false };
  const totalMs = currentRetention * 24 * 60 * 60 * 1000;
  const remainingMs = Math.max(0, totalMs - (Date.now() - (deletedAt || Date.now())));
  const remainingHours = Math.max(1, Math.ceil(remainingMs / (1000 * 60 * 60)));
  const remainingDays = Math.ceil(remainingMs / (1000 * 60 * 60 * 24));
  if (currentRetention === 1 || remainingDays <= 1) return { label: `Expires in ${remainingHours}h`, isExpiringSoon: true };
  return { label: `Expires in ${remainingDays}d`, isExpiringSoon: false };
}

export function RecycleBinItemRow({
  item,
  retentionDays,
  isOperating,
  isExpanded,
  onToggleExpand,
  onRestore,
  onPermanentDelete,
}: {
  item: RecycleBinItem;
  retentionDays: number;
  isOperating: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onRestore: () => void;
  onPermanentDelete: () => void;
}) {
  const isFolder = item.itemType === "folder";
  let parsedData: ParsedRecycleData = {};
  try {
    parsedData = JSON.parse(item.itemData) as ParsedRecycleData;
  } catch {}

  const insideBookmarks = isFolder && Array.isArray(parsedData.bookmarks) ? parsedData.bookmarks : [];
  const { label, isExpiringSoon } = getExpirationInfo(item.deletedAt, retentionDays);

  return (
    <div className="rounded-md border border-border bg-card hover:border-border/80 transition-colors text-xs overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-3.5">
        <div
          role={isFolder ? "button" : undefined}
          tabIndex={isFolder ? 0 : undefined}
          aria-expanded={isFolder ? isExpanded : undefined}
          className={`flex items-center gap-3 min-w-0 flex-1 ${isFolder ? "cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" : ""}`}
          onClick={() => isFolder && onToggleExpand()}
          onKeyDown={(e) => {
            if (isFolder && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              onToggleExpand();
            }
          }}
        >
          <div className="h-9 w-9 rounded-md bg-secondary flex items-center justify-center flex-shrink-0 border border-border">
            {isFolder ? (
              <FolderIconRenderer icon={item.icon} color={item.color || DEFAULT_FOLDER_COLOR} className="h-4 w-4" />
            ) : (
              <BookmarkIcon
                src={parsedData.iconUrl || item.icon}
                domain={parsedData.domain || ""}
                alt={item.title}
                className="h-4 w-4 rounded-sm object-contain flex-shrink-0"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground truncate text-xs sm:text-sm">{item.title}</span>
              <Badge variant="secondary" className="text-xs font-mono px-1.5 py-0 font-medium">
                {isFolder ? "Folder" : "Website"}
              </Badge>
              {isFolder && (
                <Badge variant="outline" className="text-xs font-mono px-1.5 py-0 border-border text-muted-foreground flex items-center gap-1">
                  <span>
                    {insideBookmarks.length} site{insideBookmarks.length !== 1 ? "s" : ""}
                  </span>
                  {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted-foreground mt-0.5">
              {isFolder ? (
                <span>Click to {isExpanded ? "collapse" : "view contained sites"}</span>
              ) : (
                <span className="truncate max-w-xs">{parsedData.url || "No link"}</span>
              )}
              <span>•</span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                <span>Deleted {new Date(item.deletedAt).toLocaleDateString()}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Badge
            variant="outline"
            className={`text-xs font-mono px-2 py-0.5 border rounded-sm ${
              isExpiringSoon
                ? "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                : retentionDays === 0
                ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                : "border-border text-muted-foreground bg-secondary"
            }`}
          >
            <Clock className="h-3 w-3 mr-1" />
            <span>{label}</span>
          </Badge>

          <Button
            variant="outline"
            size="sm"
            disabled={isOperating}
            onClick={onRestore}
            className="h-8 px-2.5 text-xs font-medium cursor-pointer border border-border bg-card hover:bg-secondary text-foreground flex items-center gap-1 transition-colors rounded-md"
            title={isFolder ? "Restore Folder and all contained websites" : "Restore website"}
          >
            {isOperating ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
            <span>Restore{isFolder ? " All" : ""}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            disabled={isOperating}
            onClick={onPermanentDelete}
            aria-label={`Delete ${item.title} permanently`}
            className="h-8 w-8 p-0 text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer rounded-md"
            title="Delete permanently right now"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {isFolder && isExpanded && (
        <div className="border-t border-border/60 bg-secondary/30 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-muted-foreground pb-1 border-b border-border/40">
            <span>Websites inside this deleted folder ({insideBookmarks.length})</span>
            <span>Restoring the folder restores all these sites</span>
          </div>

          {insideBookmarks.length === 0 ? (
            <p className="text-xs font-mono text-muted-foreground py-2 italic">This folder had no bookmarks when deleted.</p>
          ) : (
            <div className="space-y-1.5">
              {insideBookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-2.5 p-2 rounded-md bg-card border border-border/60 hover:border-border transition-colors text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <BookmarkIcon
                      src={bm.icon_url || bm.iconUrl}
                      domain={bm.domain || ""}
                      alt={bm.title}
                      className="h-4 w-4 rounded-sm object-contain flex-shrink-0"
                    />
                    <span className="font-medium text-foreground truncate max-w-sm">{bm.title}</span>
                    <span className="text-xs font-mono text-muted-foreground truncate hidden sm:inline">{bm.domain}</span>
                  </div>
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground hover:text-foreground p-1 flex items-center gap-1 text-xs"
                    title="Open URL in new tab"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
