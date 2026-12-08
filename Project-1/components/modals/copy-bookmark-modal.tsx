"use client";

import * as React from "react";
import { Folder as FolderIcon, X, Search, Check, Copy, ChevronRight, ChevronDown, Loader2 } from "lucide-react";
import type { BookmarkWithDetails, Folder, FolderTreeNode } from "@/server/db/schema";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { bookmarksApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import { getFolderParentId } from "@/components/workspace/workspace-types";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CopyBookmarkModalProps {
  bookmark: BookmarkWithDetails | null;
  isOpen: boolean;
  onClose: () => void;
  folders: Folder[];
  onSuccess?: () => void;
}

export function CopyBookmarkModal({
  bookmark,
  isOpen,
  onClose,
  folders,
  onSuccess,
}: CopyBookmarkModalProps) {
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());

  // Build hierarchical folder tree
  const folderTree = React.useMemo(() => {
    const map = new Map<string, FolderTreeNode>();
    folders.forEach((f) => {
      map.set(f.id, { ...f, children: [], bookmarkCount: 0, totalDescendantBookmarkCount: 0 });
    });

    const roots: FolderTreeNode[] = [];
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

  React.useEffect(() => {
    if (bookmark) {
      setSelectedFolderId(bookmark.folderId || null);
      setTitle(`${bookmark.title} (Copy)`);
      setSearchQuery("");
      const allIds = new Set<string>();
      const collect = (nodes: FolderTreeNode[]) => {
        for (const n of nodes) {
          allIds.add(n.id);
          if (n.children) collect(n.children);
        }
      };
      collect(folderTree);
      setExpandedIds(allIds);
    }
  }, [bookmark, folderTree, isOpen]);

  if (!bookmark) return null;

  const handleCopy = async () => {
    setIsSubmitting(true);
    try {
      const res = await bookmarksApi.copy(bookmark.id, {
        targetFolderId: selectedFolderId,
        customTitle: title.trim() || `${bookmark.title} (Copy)`,
      });
      if (!res.success) throw new Error("Copy bookmark failed");

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      }
      onSuccess?.();
      onClose();
    } catch (e) {
      clientLog.error("Copy bookmark error:", e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderFolderItem = (node: FolderTreeNode, depth: number = 0): React.ReactNode => {
    const matchesSearch =
      !searchQuery.trim() ||
      node.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedIds.has(node.id);
    const isSelected = selectedFolderId === node.id;

    return (
      <div key={node.id} className="relative">
        <div
          className={`flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer text-xs group transition-colors ${isSelected
            ? "bg-primary/10 text-primary font-medium border border-primary/20"
            : "hover:bg-secondary text-foreground"
            } ${depth > 0 ? "border-l border-border ml-2.5" : ""}`}
          style={{ paddingLeft: `${Math.max(8, depth * 14)}px` }}
          onClick={() => setSelectedFolderId(node.id)}
        >
          <div className="flex items-center gap-2 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(node.id)) next.delete(node.id);
                    else next.add(node.id);
                    return next;
                  });
                }}
                className="h-4 w-4 rounded flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </button>
            ) : (
              <span className="w-4" />
            )}

            <div
              className="h-5 w-5 rounded flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${node.color || DEFAULT_FOLDER_COLOR}20` }}
            >
              <FolderIconRenderer icon={node.icon} color={node.color} className="h-3.5 w-3.5" />
            </div>

            <span className="truncate text-xs">{node.name}</span>
          </div>

          {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-0.5 mt-0.5">
            {node.children.map((c) => renderFolderItem(c, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton className="max-w-md space-y-4 p-5">
        {/* Header */}
        <DialogHeader className="pb-3 mb-0">
          <div className="flex items-center gap-2.5 pr-7">
            <div className="h-8 w-8 rounded-md bg-secondary text-primary flex items-center justify-center shrink-0">
              <Copy className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm font-semibold">Copy Site to Folder</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground truncate max-w-70">
                {bookmark.title}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Copy Title Input */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            Copy Title
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Bookmark copy title"
            className="text-xs h-8"
          />
        </div>

        {/* Destination Folder Selector */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-foreground block">
            Select Destination Folder
          </label>

          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder="Search destination folders..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-7 bg-secondary"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear folder search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="max-h-52 overflow-y-auto rounded-md border border-border p-1.5 space-y-0.5 mk-scroll">
            {/* Unsorted Option */}
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className={`w-full text-left flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selectedFolderId === null
                ? "bg-primary/10 text-primary font-medium border border-primary/20"
                : "hover:bg-secondary text-foreground"
                }`}
            >
              <span className="flex items-center gap-2">
                <FolderIconRenderer icon="inbox" className="h-4 w-4" />
                <span>Unsorted (Inbox)</span>
              </span>
              {selectedFolderId === null && <Check className="h-3.5 w-3.5 text-primary" />}
            </button>

            <div className="h-px bg-border/60 my-1" />

            {/* Folder Hierarchy */}
            {folderTree.map((root) => renderFolderItem(root, 0))}
          </div>
        </div>

        {/* Footer Actions */}
        <DialogFooter className="mt-0 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-xs h-8 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            loading={isSubmitting}
            onClick={handleCopy}
            className="text-xs h-8 cursor-pointer gap-1.5"
          >
            {!isSubmitting && <Copy className="h-3.5 w-3.5" />}
            <span>Copy Bookmark</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
