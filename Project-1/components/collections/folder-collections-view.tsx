"use client";

import * as React from "react";
import { Folder as FolderIcon, FolderTree, LayoutGrid, Plus, Rows3, Table as TableIcon } from "lucide-react";
import { DEFAULT_UNSORTED_COLOR } from "@/lib/theme/palettes";
import { Button } from "@/components/ui/button";
import { PageActions, PageDescription, PageHeader, PageHeaderContent, PageTitle } from "@/components/ui/page-layout";
import { STORAGE_KEYS, getStorageString, setStorageString } from "@/lib/storage";
import type { WorkspaceView } from "@/components/workspace/workspace-types";
import { EditCollectionModal } from "./edit-collection-modal";
import {
  CollectionCardsView,
  CollectionCompactView,
  CollectionTableView,
  CollectionTreeView,
} from "./folder-collection-views";
import type { Folder, FolderTreeNode } from "@/server/db/schema";

interface FolderCollectionsViewProps {
  folders: Folder[];
  folderTree: FolderTreeNode[];
  onSelectFolder: (folderId: string, isParent?: boolean) => void;
  onOpenAddFolder?: () => void;
  onNavigateHome?: () => void;
  onNewSubfolder?: (parentId: string) => void;
  onRenameFolder?: (folderId: string, newName: string) => void;
  onCustomizeFolder?: (folder: Folder) => void;
  onMoveFolder?: (folder: Folder) => void;
  onCopyFolder?: (folder: Folder) => void;
  onDeleteFolder?: (folder: Folder) => void;
  onShareFolder?: (folder: Folder) => void;
  onSaveCollection?: (
    folderId: string,
    updates: { name: string; icon: string; color: string; parentId?: string | null }
  ) => Promise<void> | void;
  unsortedCount?: number;
  onSelectView?: (view: WorkspaceView) => void;
  onOpenAddBookmarkToFolder?: (folderId: string) => void;
}

type CollectionsViewMode = "cards" | "tree" | "table" | "compact";

export function FolderCollectionsView({
  folders,
  folderTree,
  onSelectFolder,
  onOpenAddFolder,
  onNewSubfolder,
  onRenameFolder,
  onCustomizeFolder,
  onCopyFolder,
  onDeleteFolder,
  onShareFolder,
  onSaveCollection,
  unsortedCount = 0,
  onSelectView,
  onOpenAddBookmarkToFolder,
}: FolderCollectionsViewProps) {
  const [editingCollection, setEditingCollection] = React.useState<Folder | null>(null);
  const [viewMode, setViewMode] = React.useState<CollectionsViewMode>(() => {
    const saved = getStorageString(STORAGE_KEYS.collectionsViewMode);
    if (saved === "cards" || saved === "tree" || saved === "table" || saved === "compact") return saved;
    return "cards";
  });

  const handleSetViewMode = (mode: CollectionsViewMode) => {
    setViewMode(mode);
    setStorageString(STORAGE_KEYS.collectionsViewMode, mode);
  };

  const unsortedFolder: Folder = React.useMemo(
    () =>
      folders.find((f) => f.id === "__UNSORTED__" || f.id.startsWith("fld_unsorted_")) || {
        id: "__UNSORTED__",
        userId: "",
        parentId: null,
        name: "Inbox / Needs Organization",
        icon: "inbox",
        color: DEFAULT_UNSORTED_COLOR,
        position: -9999,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    [folders]
  );

  const handleSaveCollection = async (
    folderId: string,
    updates: { name: string; icon: string; color: string; parentId?: string | null }
  ) => {
    if (onSaveCollection) {
      await onSaveCollection(folderId, updates);
      return;
    }
    if (onRenameFolder) onRenameFolder(folderId, updates.name);
    if (onCustomizeFolder) {
      const existing = folders.find((f) => f.id === folderId);
      if (existing) onCustomizeFolder({ ...existing, ...updates });
    }
  };

  const sharedViewProps = {
    folderTree,
    unsortedFolder,
    unsortedCount,
    onSelectFolder,
    onEditCollection: setEditingCollection,
    onShareFolder,
    onSelectView,
    onOpenAddBookmarkToFolder,
    onNewSubfolder,
  };

  return (
    <div className="mk-fade-in space-y-5 pb-12">
      <PageHeader className="pb-5">
        <PageHeaderContent className="space-y-2">
          <div className="flex items-center gap-2 mk-eyebrow">
            <FolderIcon className="h-3 w-3" />
            <span>Collections directory</span>
            <span className="h-1 w-1 rounded-full bg-border-strong" aria-hidden="true" />
            <span className="font-mono text-2xs normal-case tracking-normal">{folderTree.length} root collections</span>
          </div>
          <PageTitle>Folder collections</PageTitle>
          <PageDescription>Browse and organize your bookmark folders and nested subfolder trees.</PageDescription>
        </PageHeaderContent>

        <PageActions>
          <div className="flex items-center bg-secondary p-0.5 rounded-lg border border-border">
            {[
              { id: "cards", icon: LayoutGrid, title: "Cards View (Default)" },
              { id: "tree", icon: FolderTree, title: "Parent & Child Tree View (Hierarchical)" },
              { id: "table", icon: TableIcon, title: "Table View" },
              { id: "compact", icon: Rows3, title: "Compact View" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSetViewMode(item.id as CollectionsViewMode)}
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === item.id ? "bg-card text-foreground shadow-surface font-medium" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title={item.title}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          {onOpenAddFolder && (
            <Button type="button" onClick={onOpenAddFolder} className="h-8 px-3 rounded-md text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>New Collection</span>
            </Button>
          )}
        </PageActions>
      </PageHeader>

      {viewMode === "cards" && <CollectionCardsView {...sharedViewProps} />}
      {viewMode === "tree" && <CollectionTreeView {...sharedViewProps} />}
      {viewMode === "table" && <CollectionTableView {...sharedViewProps} />}
      {viewMode === "compact" && <CollectionCompactView {...sharedViewProps} />}

      <EditCollectionModal
        folder={editingCollection}
        folders={folders}
        folderTree={folderTree}
        open={Boolean(editingCollection)}
        onOpenChange={(open) => !open && setEditingCollection(null)}
        onSave={handleSaveCollection}
        onNewSubfolder={(parentId) => {
          setEditingCollection(null);
          onNewSubfolder?.(parentId);
        }}
        onCopyFolder={(f) => {
          setEditingCollection(null);
          onCopyFolder?.(f);
        }}
        onDeleteFolder={(f) => {
          setEditingCollection(null);
          onDeleteFolder?.(f);
        }}
      />
    </div>
  );
}
