"use client";

import * as React from "react";
import { Folder, Star, Archive, ArchiveRestore, Trash2, Download, X, Search, ChevronRight, ChevronDown, Copy, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { Folder as FolderType } from "@/server/db/schema";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import { getFolderParentId } from "@/components/workspace/workspace-types";

type BulkFolderNode = FolderType & { children: BulkFolderNode[] };

interface BulkActionBarProps {
  selectedCount: number;
  folders: FolderType[];
  onClearSelection: () => void;
  onBulkMove: (folderId: string | null) => void;
  onBulkCopy?: (folderId: string | null) => void;
  onBulkFavorite: (isFavorite: boolean) => void;
  onBulkArchive: (isArchived: boolean) => void;
  onBulkDelete: () => void;
  onBulkExport: (format: "json" | "csv") => void;
  isArchiveView?: boolean;
}

export function BulkActionBar({
  selectedCount,
  folders,
  onClearSelection,
  onBulkMove,
  onBulkCopy,
  onBulkFavorite,
  onBulkArchive,
  onBulkDelete,
  onBulkExport,
  isArchiveView = false,
}: BulkActionBarProps) {
  const [moveDropdownOpen, setMoveDropdownOpen] = React.useState(false);
  const [copyDropdownOpen, setCopyDropdownOpen] = React.useState(false);
  const [folderSearch, setFolderSearch] = React.useState("");
  const [copyFolderSearch, setCopyFolderSearch] = React.useState("");
  const [expandedFolderIds, setExpandedFolderIds] = React.useState<Set<string>>(new Set());

  // Hierarchical folder tree
  const folderTree = React.useMemo(() => {
    const map = new Map<string, BulkFolderNode>();
    folders.forEach((f) => map.set(f.id, { ...f, children: [] }));
    const roots: BulkFolderNode[] = [];
    folders.forEach((f) => {
      const node = map.get(f.id)!;
      const pid = getFolderParentId(f);
      if (pid && map.has(pid)) {
        map.get(pid)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }, [folders]);

  // Initially expand all folders
  React.useEffect(() => {
    setExpandedFolderIds(new Set(folders.map((f) => f.id)));
  }, [folders]);

  if (selectedCount === 0) return null;

  const renderFolderItem = (
    node: BulkFolderNode,
    depth: number,
    onSelect: (folderId: string | null) => void,
    searchVal: string
  ): React.ReactNode => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedFolderIds.has(node.id);

    return (
      <div key={node.id} className="relative">
        <div
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-accent cursor-pointer text-xs group transition-colors ${
            depth > 0 ? "border-l-2 border-border ml-2.5" : ""
          }`}
          style={{ paddingLeft: `${Math.max(6, depth * 12)}px` }}
          onClick={() => onSelect(node.id)}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedFolderIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(node.id)) next.delete(node.id);
                  else next.add(node.id);
                  return next;
                });
              }}
              className="h-4 w-4 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
            >
              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          ) : (
            <span className="w-4" />
          )}

          <div
            className="h-5 w-5 rounded flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${node.color || DEFAULT_FOLDER_COLOR}20` }}
          >
            <FolderIconRenderer icon={node.icon} color={node.color} className="h-3.5 w-3.5" />
          </div>

          <span className="truncate flex-1 font-medium text-foreground">
            {node.name}
          </span>
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-0.5 mt-0.5">
            {node.children.map((child) => renderFolderItem(child, depth + 1, onSelect, searchVal))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-card border border-border px-3.5 py-2 rounded-xl shadow-raised flex items-center gap-2 text-xs mk-fade-in text-foreground">
      <div className="flex items-center gap-2 pr-2 border-r border-border">
        <span className="font-medium bg-secondary text-secondary-foreground px-2 py-0.5 rounded-md text-xs font-mono tabular-nums border border-border">
          {selectedCount} selected
        </span>
        <button
          type="button"
          onClick={onClearSelection}
          aria-label="Clear selection"
          className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-secondary cursor-pointer transition-colors"
          title="Clear selection"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        {/* Move to folder thread popover */}
        <Popover open={moveDropdownOpen} onOpenChange={setMoveDropdownOpen}>
          <PopoverTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7 gap-1"
            >
              <Folder className="h-3 w-3 text-muted-foreground" />
              <span>Move to...</span>
            </Button>
          </PopoverTrigger>

          <PopoverContent side="top" align="start" sideOffset={8} className="w-64 p-2 text-xs flex flex-col gap-2">
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                autoFocus
                placeholder="Search destination folder..."
                value={folderSearch}
                onChange={(e) => setFolderSearch(e.target.value)}
                className="w-full pl-7 pr-6 py-1 text-xs rounded-md bg-secondary border-none text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
              {folderSearch && (
                <button
                  type="button"
                  onClick={() => setFolderSearch("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Scrollable Tree Container */}
            <div className="overflow-y-auto max-h-56 space-y-0.5 pr-1">
              {/* Unsorted (Inbox) Option */}
              <button
                type="button"
                onClick={() => {
                  setMoveDropdownOpen(false);
                  onBulkMove(null);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted text-left cursor-pointer transition-colors"
              >
                <Inbox className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium text-foreground">
                  Unsorted (Inbox)
                </span>
              </button>

              <div className="h-px bg-border my-1" />

              {/* Folder Thread Nodes */}
              {folderTree.map((root) =>
                renderFolderItem(root, 0, (folderId) => {
                  setMoveDropdownOpen(false);
                  onBulkMove(folderId);
                }, folderSearch)
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Copy to folder thread popover */}
        {onBulkCopy && (
          <Popover open={copyDropdownOpen} onOpenChange={setCopyDropdownOpen}>
            <PopoverTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="text-xs h-7 gap-1"
              >
                <Copy className="h-3 w-3 text-muted-foreground" />
                <span>Copy to...</span>
              </Button>
            </PopoverTrigger>

            <PopoverContent side="top" align="start" sideOffset={8} className="w-64 p-2 text-xs flex flex-col gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Copy to destination folder..."
                  value={copyFolderSearch}
                  onChange={(e) => setCopyFolderSearch(e.target.value)}
                  className="w-full pl-7 pr-6 py-1 text-xs rounded-md bg-secondary border-none text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
                {copyFolderSearch && (
                  <button
                    type="button"
                    onClick={() => setCopyFolderSearch("")}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="overflow-y-auto max-h-56 space-y-0.5 pr-1">
                <button
                  type="button"
                  onClick={() => {
                    setCopyDropdownOpen(false);
                    onBulkCopy(null);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted text-left cursor-pointer transition-colors"
                >
                  <Inbox className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-foreground">
                    Unsorted (Inbox)
                  </span>
                </button>

                <div className="h-px bg-border my-1" />

                {folderTree.map((root) =>
                  renderFolderItem(root, 0, (folderId) => {
                    setCopyDropdownOpen(false);
                    onBulkCopy(folderId);
                  }, copyFolderSearch)
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}

        {/* Favorite */}
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7 gap-1"
          onClick={() => onBulkFavorite(true)}
        >
          <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
          <span>Favorite</span>
        </Button>

        {/* Archive / Unarchive */}
        {isArchiveView ? (
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-7 gap-1"
            onClick={() => onBulkArchive(false)}
          >
            <ArchiveRestore className="h-3 w-3 text-primary" />
            <span>Unarchive</span>
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-7 gap-1"
            onClick={() => onBulkArchive(true)}
          >
            <Archive className="h-3 w-3 text-muted-foreground" />
            <span>Archive</span>
          </Button>
        )}

        {/* Export JSON */}
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7 gap-1"
          onClick={() => onBulkExport("json")}
        >
          <Download className="h-3 w-3" />
          <span>Export</span>
        </Button>

        {/* Delete */}
        <Button
          size="sm"
          variant="destructive"
          className="text-xs h-7 gap-1"
          onClick={onBulkDelete}
        >
          <Trash2 className="h-3 w-3" />
          <span>Delete</span>
        </Button>
      </div>
    </div>
  );
}
