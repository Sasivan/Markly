"use client";

import * as React from "react";
import { Folder as FolderIcon, X, Search, Check, FolderInput, Home, ChevronRight, ChevronDown } from "lucide-react";
import type { Folder, FolderTreeNode } from "@/server/db/schema";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { getFolderParentId } from "@/components/workspace/workspace-types";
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

interface MoveFolderModalProps {
  folder: FolderTreeNode | Folder | null;
  isOpen: boolean;
  onClose: () => void;
  folders: Folder[];
  folderTree: FolderTreeNode[];
  onMoveFolder: (folderId: string, newParentId: string | null) => Promise<void> | void;
}

export function MoveFolderModal({
  folder,
  isOpen,
  onClose,
  folders,
  folderTree,
  onMoveFolder,
}: MoveFolderModalProps) {
  const [selectedParentId, setSelectedParentId] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());

  // Initialize selected parent whenever folder changes
  React.useEffect(() => {
    if (folder) {
      setSelectedParentId(getFolderParentId(folder));
      setSearchQuery("");
      // Expand all nodes by default
      const allIds = new Set<string>();
      const collectIds = (nodes: FolderTreeNode[]) => {
        for (const n of nodes) {
          allIds.add(n.id);
          if (n.children) collectIds(n.children);
        }
      };
      collectIds(folderTree);
      setExpandedIds(allIds);
    }
  }, [folder, folderTree, isOpen]);

  if (!folder) return null;

  // Collect all descendant IDs of the current folder so they cannot be selected (prevents cyclic graphs)
  const forbiddenIds = new Set<string>();
  forbiddenIds.add(folder.id);
  const markDescendants = (parentId: string) => {
    for (const f of folders) {
      const pid = getFolderParentId(f);
      if (pid === parentId && !forbiddenIds.has(f.id)) {
        forbiddenIds.add(f.id);
        markDescendants(f.id);
      }
    }
  };
  markDescendants(folder.id);

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = async () => {
    if (!folder) return;
    const currentPid = getFolderParentId(folder);
    if (selectedParentId === currentPid) {
      onClose();
      return;
    }
    setIsSubmitting(true);
    try {
      await onMoveFolder(folder.id, selectedParentId);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render tree node recursively
  const renderNode = (node: FolderTreeNode, depth: number = 0) => {
    const isForbidden = forbiddenIds.has(node.id);
    const isSelected = selectedParentId === node.id;
    const isExpanded = expandedIds.has(node.id);
    const hasChildren = node.children && node.children.some((c) => !forbiddenIds.has(c.id));

    // Filter by search query if present
    if (
      searchQuery.trim() &&
      !node.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !node.children?.some((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    ) {
      return null;
    }

    return (
      <div key={node.id} className="select-none">
        <div
          style={{ paddingLeft: `${depth * 18 + 12}px` }}
          className={`relative flex items-center justify-between py-2 pr-3 rounded-lg text-xs transition-colors ${
            isForbidden
              ? "opacity-35 cursor-not-allowed bg-muted/20 text-muted-foreground"
              : isSelected
              ? "bg-primary/10 text-primary font-semibold ring-1 ring-primary/40"
              : "hover:bg-accent/70 text-foreground"
          }`}
        >
          <div className="flex items-center gap-2 truncate flex-1">
            {hasChildren ? (
              <button
                type="button"
                aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
                aria-expanded={isExpanded}
                onClick={(e) => toggleExpand(node.id, e)}
                className="relative z-10 h-4 w-4 rounded flex items-center justify-center hover:bg-muted text-muted-foreground"
              >
                {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </button>
            ) : (
              <span className="w-4" />
            )}

            <button
              type="button"
              disabled={isForbidden}
              onClick={() => !isForbidden && setSelectedParentId(node.id)}
              className="flex items-center gap-2 truncate flex-1 text-left cursor-pointer disabled:cursor-not-allowed rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <FolderIconRenderer icon={node.icon} color={node.color} className="h-3.5 w-3.5" />
              <span className="truncate">{node.name}</span>
              {node.id === folder.id && (
                <span className="text-3xs px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 font-mono">
                  Current
                </span>
              )}
              {isForbidden && node.id !== folder.id && (
                <span className="text-3xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                  Subfolder
                </span>
              )}
            </button>
          </div>

          {isSelected && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-0.5 mt-0.5">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton className="max-w-md p-5">
        {/* Header */}
        <DialogHeader className="pb-3 mb-0">
          <div className="flex items-center gap-2.5 pr-7">
            <div className="h-8 w-8 rounded-lg bg-secondary text-foreground flex items-center justify-center shrink-0">
              <FolderInput className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <DialogTitle className="font-medium text-sm text-foreground">Move folder</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Select where to place <span className="font-medium text-foreground">&quot;{folder.name}&quot;</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Search */}
        <div className="mt-3 relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search destination folders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-3 bg-background"
          />
        </div>

        {/* Target Options List */}
        <div className="mt-3 max-h-60 overflow-y-auto space-y-1 pr-1 border border-border rounded-xl p-2 bg-muted/20 mk-scroll">
          {/* Root Level Option */}
          <button
            type="button"
            onClick={() => setSelectedParentId(null)}
            className={`w-full text-left flex items-center justify-between py-2 px-3 rounded-lg text-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              selectedParentId === null
                ? "bg-primary/10 text-primary font-semibold ring-1 ring-primary/40"
                : "hover:bg-accent/70 text-foreground"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="h-5 w-5 rounded bg-primary/10 text-primary flex items-center justify-center">
                <Home className="h-3 w-3" />
              </span>
              <span>
                <span className="font-medium">Root level</span>
                <span className="text-xs text-muted-foreground ml-2 font-mono">(Top-level folder)</span>
              </span>
            </span>
            {selectedParentId === null && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
          </button>

          <div className="h-px bg-border my-1.5" />

          {/* Folder Hierarchy */}
          {folderTree.map((rootNode) => renderNode(rootNode, 0))}
        </div>

        {/* Footer Actions */}
        <DialogFooter className="mt-4 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            loading={isSubmitting}
            onClick={handleConfirm}
          >
            {isSubmitting ? "Moving..." : "Move folder"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
