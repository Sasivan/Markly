"use client";

import * as React from "react";
import { ChevronsDownUp, ChevronsUpDown, Edit2, Folder, Plus, Search, X } from "lucide-react";
import { DEFAULT_UNSORTED_COLOR } from "@/lib/theme/palettes";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { FolderTreeNodeComponent } from "./folder-tree-node";
import type { Folder as FolderType, FolderTreeNode } from "@/server/db/schema";
import type { WorkspaceView } from "@/components/workspace/workspace-types";

export function SidebarFolderPage({
  folders,
  filteredFolderTree,
  activeFolderId,
  activeView,
  unsortedCount,
  isAllFoldersExpanded,
  globalForceExpanded,
  folderFilterQuery,
  isRootDragOver,
  onFilterChange,
  onToggleAllFolders,
  onNewRootFolder,
  onNewSubfolder,
  onSelectFolder,
  onSelectView,
  onAddBookmarkToFolder,
  onRenameFolder,
  onCustomizeFolder,
  onDuplicateFolder,
  onDeleteFolder,
  onMoveFolder,
  onCopyFolder,
  onShareFolder,
  onDropFolder,
  onRootDragOver,
  onRootDragLeave,
  onRootDrop,
}: {
  folders: FolderType[];
  filteredFolderTree: FolderTreeNode[];
  activeFolderId: string | null;
  activeView: WorkspaceView;
  unsortedCount?: number;
  isAllFoldersExpanded: boolean;
  globalForceExpanded: boolean | null;
  folderFilterQuery: string;
  isRootDragOver: boolean;
  onFilterChange: (q: string) => void;
  onToggleAllFolders: () => void;
  onNewRootFolder: () => void;
  onNewSubfolder: (parentId: string) => void;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onSelectView: (view: WorkspaceView) => void;
  onAddBookmarkToFolder?: (folderId: string) => void;
  onRenameFolder: (folderId: string, newName: string) => Promise<void>;
  onCustomizeFolder: (folder: FolderType) => void;
  onDuplicateFolder: (folderId: string) => Promise<void>;
  onDeleteFolder: (folder: FolderType) => void;
  onMoveFolder: (node: FolderTreeNode) => void;
  onCopyFolder: (node: FolderTreeNode) => void;
  onShareFolder?: (node: FolderTreeNode) => void;
  onDropFolder: (draggedId: string, targetId: string, pos: "inside" | "before" | "after" | "root") => Promise<void>;
  onRootDragOver: (e: React.DragEvent) => void;
  onRootDragLeave: () => void;
  onRootDrop: (e: React.DragEvent) => Promise<void>;
}) {
  const unsortedFolder = folders.find((f) => f.id === "__UNSORTED__" || f.id.startsWith("fld_unsorted_"));
  const unsortedName = unsortedFolder?.name || "Unsorted";
  const unsortedIcon = unsortedFolder?.icon || "Inbox";
  const unsortedColor = unsortedFolder?.color || DEFAULT_UNSORTED_COLOR;

  return (
    <div className="flex-1 overflow-y-auto mk-scroll min-h-0 p-2 select-none space-y-0.5">
      <div
        onDragOver={onRootDragOver}
        onDragLeave={onRootDragLeave}
        onDrop={onRootDrop}
        className={`flex items-center justify-between px-2 py-1 text-xs font-medium text-muted-foreground rounded-md transition-colors ${
          isRootDragOver ? "bg-primary/10 text-primary ring-1 ring-primary/40" : ""
        }`}
      >
        <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
          <Folder className="h-3.5 w-3.5" />
          <span className="mk-eyebrow">Folders</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleAllFolders}
            title={isAllFoldersExpanded ? "Collapse all folders" : "Expand all folders"}
            aria-label={isAllFoldersExpanded ? "Collapse all folders" : "Expand all folders"}
            aria-expanded={isAllFoldersExpanded}
            className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-accent text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
          >
            {isAllFoldersExpanded ? <ChevronsDownUp className="h-3.5 w-3.5" /> : <ChevronsUpDown className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onNewRootFolder}
            title="Add New Folder"
            aria-label="Add new folder"
            className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-accent text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-0.5 mt-1">
        <div className="px-1 py-1 mb-1">
          <div className="relative flex items-center">
            <Search className="absolute left-2 h-3 w-3 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={folderFilterQuery}
              onChange={(e) => onFilterChange(e.target.value)}
              placeholder="Filter folders..."
              className="w-full h-7 pl-6 pr-5 rounded-md bg-card/60 border border-sidebar-border text-2xs text-foreground placeholder:text-muted-foreground hover:border-border-strong focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/20 transition-colors"
            />
            {folderFilterQuery && (
              <button
                type="button"
                onClick={() => onFilterChange("")}
                className="absolute right-1 text-muted-foreground hover:text-foreground cursor-pointer"
                title="Clear folder filter"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div
          className={`relative group flex items-center justify-between gap-1.5 py-1.5 px-2 rounded-lg transition-colors text-xs ${
            activeView === "unsorted" && !activeFolderId
              ? "bg-accent font-medium text-accent-foreground"
              : "hover:bg-accent/70 text-muted-foreground hover:text-foreground"
          }`}
          title="Permanent folder for uncategorized bookmarks"
        >
          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("unsorted");
            }}
            className="flex items-center gap-1.5 truncate flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FolderIconRenderer icon={unsortedIcon} color={unsortedColor} className="h-4 w-4 flex-shrink-0" />
            <span className="truncate font-medium">{unsortedName}</span>
          </button>
          <div className="relative z-10 flex items-center gap-1">
            {unsortedCount !== undefined && unsortedCount > 0 && (
              <span className="text-xs text-muted-foreground font-mono tabular-nums">{unsortedCount}</span>
            )}
            <button
              type="button"
              aria-label="Edit unsorted collection"
              onClick={() => {
                if (unsortedFolder) onCustomizeFolder(unsortedFolder);
              }}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-opacity"
              title="Edit Unsorted Name & Icon"
            >
              <Edit2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {filteredFolderTree.map((node) => (
          <FolderTreeNodeComponent
            key={node.id}
            node={node}
            depth={0}
            activeFolderId={activeFolderId}
            forceExpanded={Boolean(folderFilterQuery.trim()) || globalForceExpanded}
            onSelect={(id, isParent) => onSelectFolder(id, isParent)}
            onNewSubfolder={onNewSubfolder}
            onAddBookmarkToFolder={onAddBookmarkToFolder}
            onRename={onRenameFolder}
            onCustomize={onCustomizeFolder}
            onDuplicate={onDuplicateFolder}
            onDelete={onDeleteFolder}
            onMove={onMoveFolder}
            onCopy={onCopyFolder}
            onShare={(n) => onShareFolder?.(n)}
            onDropFolder={onDropFolder}
          />
        ))}

        {folderFilterQuery.trim() && filteredFolderTree.length === 0 && (
          <div className="py-2 px-3 text-center text-2xs text-muted-foreground font-mono">No matching folders</div>
        )}

        <div
          onDragOver={onRootDragOver}
          onDragLeave={onRootDragLeave}
          onDrop={onRootDrop}
          className={`transition-colors rounded-md ${
            isRootDragOver
              ? "h-6 my-1 border border-dashed border-primary/50 bg-primary/10 flex items-center justify-center text-xs text-primary font-medium"
              : "h-2"
          }`}
        >
          {isRootDragOver ? "Drop for Root Level" : null}
        </div>
      </div>
    </div>
  );
}
