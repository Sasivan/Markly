"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  MoreHorizontal,
  Star,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { BookmarkWithDetails } from "@/server/db/schema";
import { formatDate, formatDateTime } from "@/lib/utils";

export function buildBookmarkTableColumns({
  copiedId,
  getParentFolderInfo,
  handleToggleFavorite,
  onOpenPreview,
  recordVisit,
  handleCopyLink,
  setEditingBookmark,
  renderBookmarkMenuItems,
}: {
  copiedId: string | null;
  getParentFolderInfo: (bm: BookmarkWithDetails) => {
    name: string;
    icon: string;
    color: string;
  };
  handleToggleFavorite: (bm: BookmarkWithDetails) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  recordVisit: (bm: BookmarkWithDetails) => void;
  handleCopyLink: (url: string, id: string) => void;
  setEditingBookmark: (bm: BookmarkWithDetails) => void;
  renderBookmarkMenuItems: (
    bm: BookmarkWithDetails,
    GroupComp: typeof DropdownMenuGroup,
    ItemComp: typeof DropdownMenuItem,
    SepComp: typeof DropdownMenuSeparator
  ) => React.ReactNode;
}): ColumnDef<BookmarkWithDetails>[] {
  return [
    {
      id: "select",
      header: ({ table }) => (
        <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-center">
          <input
            type="checkbox"
            aria-label="Select all loaded bookmarks"
            checked={table.getIsAllRowsSelected()}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => table.toggleAllRowsSelected(e.target.checked)}
            className="rounded text-primary h-3.5 w-3.5 cursor-pointer"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-center">
          <input
            type="checkbox"
            aria-label={`Select ${row.original.title}`}
            checked={row.getIsSelected()}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => row.toggleSelected(e.target.checked)}
            className="rounded text-primary h-3.5 w-3.5 cursor-pointer"
          />
        </div>
      ),
      size: 32,
      enableSorting: false,
    },
    {
      id: "favorite",
      header: "★",
      cell: ({ row }) => {
        const bm = row.original;
        return (
          <button
            type="button"
            aria-label={bm.isFavorite ? `Remove ${bm.title} from favorites` : `Add ${bm.title} to favorites`}
            onClick={(e) => {
              e.stopPropagation();
              handleToggleFavorite(bm);
            }}
            className="hover:text-foreground transition-colors cursor-pointer p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title={bm.isFavorite ? "Unfavorite" : "Favorite"}
          >
            {bm.isFavorite ? (
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
            ) : (
              <Star className="h-3.5 w-3.5 text-muted-foreground/30 hover:text-muted-foreground" />
            )}
          </button>
        );
      },
      size: 32,
      enableSorting: true,
      sortingFn: (rowA, rowB) =>
        rowA.original.isFavorite === rowB.original.isFavorite
          ? 0
          : rowA.original.isFavorite
          ? 1
          : -1,
    },
    {
      accessorKey: "title",
      header: ({ column }) => (
        <button
          type="button"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="flex items-center gap-1 hover:text-foreground font-medium"
        >
          <span>Title</span>
          <ArrowUpDown className="hidden h-3 w-3 xl:inline" />
        </button>
      ),
      cell: ({ row }) => {
        const bm = row.original;
        return (
          <div className="flex items-center gap-2.5 max-w-[17rem] min-w-0 group/title 2xl:max-w-md">
            <BookmarkIcon
              src={bm.iconUrl}
              alt={bm.title}
              domain={bm.domain}
              className="h-5 w-5 rounded object-contain bg-background flex-shrink-0 border border-border/40"
            />
            <div className="truncate flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  if (onOpenPreview) {
                    e.stopPropagation();
                    onOpenPreview(bm);
                  }
                }}
                className="font-medium hover:underline text-foreground truncate block text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                title="Click to preview site details"
              >
                {bm.title}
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
                className="text-muted-foreground hover:text-primary opacity-0 group-hover/title:opacity-100 focus-visible:opacity-100 transition-opacity flex-shrink-0"
                title="Open site in new tab"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        );
      },
    },
    {
      id: "domain",
      accessorKey: "domain",
      header: ({ column }) => (
        <button
          type="button"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="flex items-center gap-1 hover:text-foreground font-medium"
        >
          <span>Domain</span>
          <ArrowUpDown className="hidden h-3 w-3 xl:inline" />
        </button>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground truncate max-w-28 block 2xl:max-w-36">
          {row.original.domain}
        </span>
      ),
    },
    {
      id: "folder",
      accessorFn: (row) => getParentFolderInfo(row).name,
      header: "Folder",
      cell: ({ row }) => {
        const parentInfo = getParentFolderInfo(row.original);
        return (
          <span
            className="inline-flex max-w-full min-w-0 items-center gap-1.5 px-1.5 py-0.5 rounded text-xs font-medium border border-border/40"
            style={{
              backgroundColor: `${parentInfo.color}14`,
              color: parentInfo.color,
            }}
            title={`Parent folder: ${parentInfo.name}`}
          >
            <FolderIconRenderer
              icon={parentInfo.icon}
              color={parentInfo.color}
              className="h-3.5 w-3.5 shrink-0"
            />
            <span className="truncate">{parentInfo.name}</span>
          </span>
        );
      },
    },
    {
      id: "tags",
      header: "Tags",
      cell: ({ row }) => {
        const tags = row.original.tags;
        if (!tags || tags.length === 0) return <span className="text-muted-foreground/40">-</span>;
        return (
          <div
            className="flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden"
            title={tags.map((tag) => `#${tag.name}`).join(" ")}
          >
            <span
              className="min-w-0 truncate px-1.5 py-0.5 rounded text-xs font-medium"
              style={{
                backgroundColor: `${tags[0].color}15`,
                color: tags[0].color,
              }}
            >
              #{tags[0].name}
            </span>
            {tags.length > 1 && (
              <span className="shrink-0 text-xs text-muted-foreground font-mono">
                +{tags.length - 1}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Health",
      cell: ({ row }) => {
        const status = row.original.status;
        return (
          <span
            className={`inline-flex max-w-full min-w-0 items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${
              status === "dead"
                ? "bg-destructive/10 text-destructive"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            }`}
            title={status === "dead" ? "Broken link" : "Reachable"}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                status === "dead" ? "bg-destructive" : "bg-emerald-500"
              }`}
            />
            <span className="truncate">{status === "dead" ? "Broken" : "Reachable"}</span>
          </span>
        );
      },
    },
    {
      id: "lastClicked",
      accessorFn: (row) => row.lastClickedAt || row.lastVisitedAt || 0,
      header: ({ column }) => (
        <button
          type="button"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="flex items-center gap-1 hover:text-foreground font-medium"
        >
          <span>Last visit</span>
          <ArrowUpDown className="hidden h-3 w-3 xl:inline" />
        </button>
      ),
      cell: ({ row }) => {
        const lastTime = row.original.lastClickedAt || row.original.lastVisitedAt;
        if (!lastTime) {
          return <span className="text-muted-foreground/40 font-mono text-xs">- Never -</span>;
        }
        return (
          <span
            className="block truncate text-foreground/90 font-mono tabular-nums text-xs"
            title={new Date(lastTime).toLocaleString()}
          >
            {formatDateTime(lastTime)}
          </span>
        );
      },
    },
    {
      accessorKey: "visitCount",
      header: ({ column }) => (
        <button
          type="button"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="flex items-center gap-1 hover:text-foreground font-medium"
        >
          <span>Visits</span>
          <ArrowUpDown className="hidden h-3 w-3 xl:inline" />
        </button>
      ),
      cell: ({ row }) => (
        <span className="font-mono tabular-nums text-muted-foreground">
          {row.original.visitCount}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <button
          type="button"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="flex items-center gap-1 hover:text-foreground font-medium"
        >
          <span>Added</span>
          <ArrowUpDown className="hidden h-3 w-3 xl:inline" />
        </button>
      ),
      cell: ({ row }) => (
        <span
          className="block truncate text-muted-foreground font-mono tabular-nums text-xs"
          title={formatDateTime(row.original.createdAt)}
        >
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const bm = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              aria-label={`Copy link for ${bm.title}`}
              onClick={() => handleCopyLink(bm.url, bm.id)}
              className="h-6 w-6 rounded flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Copy Link"
            >
              {copiedId === bm.id ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              aria-label={`Edit details for ${bm.title}`}
              onClick={() => setEditingBookmark(bm)}
              className="h-6 w-6 rounded flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Edit Details"
            >
              <Edit2 className="h-3 w-3" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Actions for ${bm.title}`}
                  title="More bookmark actions"
                  className="h-6 w-6 rounded flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={4} className="w-48">
                {renderBookmarkMenuItems(
                  bm,
                  DropdownMenuGroup,
                  DropdownMenuItem,
                  DropdownMenuSeparator
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];
}
