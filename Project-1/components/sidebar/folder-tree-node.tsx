"use client";

import * as React from "react";
import { ChevronRight, ChevronDown, MoreHorizontal, Plus, Edit2, Palette, Copy, Trash2, GripVertical, FolderInput, Share2 } from "lucide-react";
import type { FolderTreeNode } from "@/server/db/schema";
import { bookmarksApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";

interface FolderTreeNodeProps {
  node: FolderTreeNode;
  depth?: number;
  activeFolderId: string | null;
  forceExpanded?: boolean | null;
  onSelect: (folderId: string, isParent?: boolean) => void;
  onNewSubfolder: (parentId: string) => void;
  onAddBookmarkToFolder?: (folderId: string) => void;
  onRename: (folderId: string, newName: string) => void;
  onCustomize: (node: FolderTreeNode) => void;
  onDuplicate: (folderId: string) => void;
  onDelete: (node: FolderTreeNode) => void;
  onMove?: (node: FolderTreeNode) => void;
  onCopy?: (node: FolderTreeNode) => void;
  onShare?: (node: FolderTreeNode) => void;
  onDropFolder: (draggedFolderId: string, targetFolderId: string, position: "inside" | "before" | "after") => void;
}

export function FolderTreeNodeComponent({
  node,
  depth = 0,
  activeFolderId,
  forceExpanded,
  onSelect,
  onNewSubfolder,
  onAddBookmarkToFolder,
  onRename,
  onCustomize,
  onDuplicate,
  onDelete,
  onMove,
  onCopy,
  onShare,
  onDropFolder,
}: FolderTreeNodeProps) {
  const [expanded, setExpanded] = React.useState(true);

  React.useEffect(() => {
    if (forceExpanded !== undefined && forceExpanded !== null) {
      setExpanded(forceExpanded);
    }
  }, [forceExpanded]);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editName, setEditName] = React.useState(node.name);
  const [dropIndicator, setDropIndicator] = React.useState<"inside" | "before" | "after" | null>(null);

  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleRenameSubmit = () => {
    if (editName.trim() && editName.trim() !== node.name) {
      onRename(node.id, editName.trim());
    } else {
      setEditName(node.name);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleRenameSubmit();
    } else if (e.key === "Escape") {
      setEditName(node.name);
      setIsEditing(false);
    }
  };

  // Drag and drop events using HTML5 DnD (lightweight, zero bundle friction)
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("text/plain", node.id);
    e.dataTransfer.setData("application/x-markly-folder", node.id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.dataTransfer.types.includes("application/x-markly-bookmarks")) {
      setDropIndicator("inside");
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;

    if (y < height * 0.25) {
      setDropIndicator("before");
    } else if (y > height * 0.75) {
      setDropIndicator("after");
    } else {
      setDropIndicator("inside");
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDropIndicator(null);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const pos = dropIndicator || "inside";
    setDropIndicator(null);

    // 4.3: Batch move bookmarks into folder
    const bookmarksJson = e.dataTransfer.getData("application/x-markly-bookmarks");
    if (bookmarksJson) {
      try {
        const ids = JSON.parse(bookmarksJson);
        if (Array.isArray(ids) && ids.length > 0) {
          const data = await bookmarksApi.bulkAction({
            action: "move",
            ids,
            folderId: node.id,
          });
          if (data.success) {
            window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
          }
        }
      } catch (err) {
        clientLog.error("Failed to move bookmarks via drag and drop:", err);
      }
      return;
    }

    const draggedFolderId =
      e.dataTransfer.getData("application/x-markly-folder") || e.dataTransfer.getData("text/plain");
    if (!draggedFolderId || draggedFolderId === node.id) return;

    onDropFolder(draggedFolderId, node.id, pos);
  };

  const isActive = activeFolderId === node.id;
  const hasChildren = node.children && node.children.length > 0;

  const renderFolderMenu = (
    GroupComp: typeof DropdownMenuGroup | typeof ContextMenuGroup,
    ItemComp: typeof DropdownMenuItem | typeof ContextMenuItem,
    SepComp: typeof DropdownMenuSeparator | typeof ContextMenuSeparator
  ) => (
    <>
      <GroupComp>
        {onAddBookmarkToFolder && (
          <ItemComp onClick={() => onAddBookmarkToFolder(node.id)}>
            <Plus className="h-4 w-4 text-muted-foreground" />
            <span>Add bookmark</span>
          </ItemComp>
        )}
        <ItemComp onClick={() => onNewSubfolder(node.id)}>
          <Plus className="h-4 w-4 text-muted-foreground" />
          <span>New subfolder</span>
        </ItemComp>
        <ItemComp onClick={() => setIsEditing(true)}>
          <Edit2 className="h-4 w-4 text-muted-foreground" />
          <span>Rename</span>
        </ItemComp>
        <ItemComp onClick={() => onMove?.(node)}>
          <FolderInput className="h-4 w-4 text-muted-foreground" />
          <span>Move folder</span>
        </ItemComp>
        {onCopy && (
          <ItemComp onClick={() => onCopy(node)}>
            <Copy className="h-4 w-4 text-muted-foreground" />
            <span>Copy to...</span>
          </ItemComp>
        )}
        <ItemComp onClick={() => onCustomize(node)}>
          <Palette className="h-4 w-4 text-muted-foreground" />
          <span>Change icon &amp; color</span>
        </ItemComp>
        <ItemComp onClick={() => onDuplicate(node.id)}>
          <Copy className="h-4 w-4 text-muted-foreground" />
          <span>Duplicate folder</span>
        </ItemComp>
        {onShare && (
          <ItemComp onClick={() => onShare(node)}>
            <Share2 className="h-4 w-4 text-primary" />
            <span>Share Public Collection</span>
          </ItemComp>
        )}
      </GroupComp>
      <SepComp />
      <GroupComp>
        <ItemComp variant="destructive" onClick={() => onDelete(node)}>
          <Trash2 className="h-4 w-4" />
          <span>Delete folder</span>
        </ItemComp>
      </GroupComp>
    </>
  );

  return (
    <div className="space-y-0.5 select-none">
      <ContextMenu>
        <ContextMenuTrigger
          render={
            <div
              draggable={!isEditing}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              style={{ paddingLeft: `${depth * 14 + 6}px` }}
              className={`group relative flex items-center gap-1.5 py-1 pr-2 rounded-md transition-colors duration-150 ease-out text-xs ${
                isActive
                  ? "bg-accent font-medium text-accent-foreground"
                  : "hover:bg-accent/70 text-muted-foreground hover:text-foreground"
              } ${
                dropIndicator === "inside"
                  ? "ring-1 ring-primary bg-primary/10"
                  : dropIndicator === "before"
                  ? "border-t border-primary"
                  : dropIndicator === "after"
                  ? "border-b border-primary"
                  : ""
              }`}
            />
          }
        >
        {/* Expand / Collapse Chevron */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          aria-label={expanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
          aria-expanded={expanded}
          className={`relative z-10 h-4 w-4 rounded flex items-center justify-center hover:bg-background/60 text-muted-foreground transition-opacity ${
            hasChildren ? "opacity-100" : "opacity-0 group-hover:opacity-30 cursor-default"
          }`}
        >
          {hasChildren ? (
            expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )
          ) : (
            <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
          )}
        </button>

        {/* Folder Icon / Emoji */}
        <FolderIconRenderer icon={node.icon} className="h-3.5 w-3.5" color={node.color} />

        {/* Folder Name / Inline Editor */}
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleRenameSubmit}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex-1 bg-background border border-primary px-1.5 py-0.5 text-xs rounded text-foreground focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => onSelect(node.id, hasChildren)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setIsEditing(true);
            }}
            className="truncate flex-1 font-medium text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate">{node.name}</span>
          </button>
        )}

        {/* Bookmark Count badge */}
        {!isEditing && (
          <span className="text-xs text-muted-foreground opacity-60 group-hover:opacity-100 font-mono tabular-nums">
            {node.totalDescendantBookmarkCount}
          </span>
        )}

        {/* Action Menu Trigger (...) & Quick Add Bookmark */}
        {!isEditing && (
          <div className="relative z-10 flex items-center gap-0.5">
            {onAddBookmarkToFolder && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddBookmarkToFolder(node.id);
                }}
                title={`Add Bookmark to ${node.name}`}
                className="h-5 w-5 rounded flex items-center justify-center hover:bg-background/70 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger
                asChild
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  aria-label={`Actions for ${node.name}`}
                  className="h-5 w-5 rounded flex items-center justify-center hover:bg-background/70 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100 transition-opacity text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                sideOffset={4}
                className="w-52"
                onClick={(e) => e.stopPropagation()}
              >
                {renderFolderMenu(DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        </ContextMenuTrigger>
        <ContextMenuContent className="w-52" onClick={(e) => e.stopPropagation()}>
          {renderFolderMenu(ContextMenuGroup, ContextMenuItem, ContextMenuSeparator)}
        </ContextMenuContent>
      </ContextMenu>

      {/* Nested Subfolders Render */}
      {hasChildren && expanded && (
        <div className="space-y-0.5">
          {node.children.map((child) => (
            <FolderTreeNodeComponent
              key={child.id}
              node={child}
              depth={depth + 1}
              activeFolderId={activeFolderId}
              forceExpanded={forceExpanded}
              onSelect={onSelect}
              onNewSubfolder={onNewSubfolder}
              onAddBookmarkToFolder={onAddBookmarkToFolder}
              onRename={onRename}
              onCustomize={onCustomize}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              onMove={onMove}
              onCopy={onCopy}
              onShare={onShare}
              onDropFolder={onDropFolder}
            />
          ))}
        </div>
      )}
    </div>
  );
}

