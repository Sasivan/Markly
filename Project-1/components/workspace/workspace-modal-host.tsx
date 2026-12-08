"use client";

import * as React from "react";
import { AddBookmarkModal } from "@/components/add-bookmark-modal";
import { CommandPalette } from "@/components/command-palette";
import { GlobalPasteListener } from "@/components/global-paste-listener";
import { ImportExportModal } from "@/components/import-export-modal";
import { AddFolderModal } from "@/components/sidebar/add-folder-modal";
import { FolderCustomizeModal } from "@/components/sidebar/folder-customize-modal";
import { DeleteFolderModal } from "@/components/sidebar/delete-folder-modal";
import { MoveFolderModal } from "@/components/sidebar/move-folder-modal";
import { CopyFolderModal } from "@/components/sidebar/copy-folder-modal";
import { EditBookmarkModal } from "@/components/table/edit-bookmark-modal";
import { SitePreviewModal } from "@/components/modals/site-preview-modal";
import { ApiKeyModal } from "@/components/ai/api-key-modal";
import { KeyboardShortcutsModal } from "@/components/modals/keyboard-shortcuts-modal";
import { LibraryCleanupWizard } from "@/components/modals/library-cleanup-wizard";
import { ShareCollectionModal } from "@/components/folders/share-collection-modal";
import { ChromeExtensionModal } from "@/components/modals/chrome-extension-modal";
import { StashTabsModal } from "@/components/modals/stash-tabs-modal";
import { bookmarksApi } from "@/lib/api";
import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import { buildTreeFromFolders, type SearchSnapshotPayload, type WorkspaceView } from "./workspace-types";

interface WorkspaceModalHostProps {
  folders: FolderType[];
  folderTree: FolderTreeNode[];
  bookmarks: BookmarkWithDetails[];
  setFolders: React.Dispatch<React.SetStateAction<FolderType[]>>;
  setFolderTree: React.Dispatch<React.SetStateAction<FolderTreeNode[]>>;
  setBookmarks: React.Dispatch<React.SetStateAction<BookmarkWithDetails[]>>;
  addModalOpen: boolean;
  setAddModalOpen: (open: boolean) => void;
  prefillUrl: string;
  defaultFolderForAdd: string | null;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  importExportOpen: boolean;
  setImportExportOpen: (open: boolean) => void;
  apiKeyModalOpen: boolean;
  setApiKeyModalOpen: (open: boolean) => void;
  editingBookmark: BookmarkWithDetails | null;
  setEditingBookmark: (bm: BookmarkWithDetails | null) => void;
  panelAddFolderModalOpen: boolean;
  setPanelAddFolderModalOpen: (open: boolean) => void;
  panelAddFolderParentId: string | null;
  panelCustomizeFolder: FolderType | null;
  setPanelCustomizeFolder: (f: FolderType | null) => void;
  panelDeleteFolder: FolderType | null;
  setPanelDeleteFolder: (f: FolderType | null) => void;
  panelMoveFolder: FolderType | null;
  setPanelMoveFolder: (f: FolderType | null) => void;
  panelCopyFolder: FolderType | null;
  setPanelCopyFolder: (f: FolderType | null) => void;
  sitePreviewBookmark: BookmarkWithDetails | null;
  setSitePreviewBookmark: (bm: BookmarkWithDetails | null) => void;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;
  sharingFolder: FolderType | null;
  setSharingFolder: (f: FolderType | null) => void;
  cleanupWizardOpen: boolean;
  setCleanupWizardOpen: (open: boolean) => void;
  chromeExtensionOpen: boolean;
  setChromeExtensionOpen: (open: boolean) => void;
  stashTabsOpen: boolean;
  setStashTabsOpen: (open: boolean) => void;
  setActiveFolderId: (id: string | null) => void;
  setActiveView: (view: WorkspaceView) => void;
  setIncludeSubfolders: (inc: boolean) => void;
  setActiveDomain: (d: string | null) => void;
  setActiveDomainFilter: (d: string | null) => void;
  setActiveTagFilter: (t: string | null) => void;
  handleGlobalPaste: (url: string) => void;
  handleOpenSearchResults: (q: string, snapshot?: SearchSnapshotPayload | null) => void;
  openAddModal: (folderIdOrUrl?: unknown, urlToPrefill?: unknown) => void;
  handleBookmarkAdded: (bm: BookmarkWithDetails) => void;
  refreshData: () => Promise<void>;
  handleCreateFolderOptimistic: (name: string, icon: string, color: string, parentId?: string | null) => Promise<void>;
  handleDeleteFolderOptimistic: (folderId: string, mode?: "move_up" | "delete_all") => Promise<void>;
  handleCustomizeFolderOptimistic: (folderId: string, updates: { name: string; icon: string; color: string }) => Promise<void>;
  handleMoveFolderOptimistic: (folderId: string, newParentId: string | null) => Promise<void>;
  handleCopyFolder: (folderId: string, targetParentId: string | null, customName?: string) => Promise<void>;
  handleBookmarkVisit: (bm: BookmarkWithDetails) => Promise<void>;
  handleToggleFavoriteOptimistic: (bm: BookmarkWithDetails) => Promise<void>;
  handleToggleArchiveOptimistic: (bm: BookmarkWithDetails) => Promise<void>;
  handleDeleteBookmarkOptimistic: (id: string) => Promise<void>;
  handleMoveBookmarkOptimistic: (bmId: string, folderId: string | null) => Promise<void>;
}

export function WorkspaceModalHost({
  folders,
  folderTree,
  bookmarks,
  setFolders,
  setFolderTree,
  setBookmarks,
  addModalOpen,
  setAddModalOpen,
  prefillUrl,
  defaultFolderForAdd,
  commandPaletteOpen,
  setCommandPaletteOpen,
  importExportOpen,
  setImportExportOpen,
  apiKeyModalOpen,
  setApiKeyModalOpen,
  editingBookmark,
  setEditingBookmark,
  panelAddFolderModalOpen,
  setPanelAddFolderModalOpen,
  panelAddFolderParentId,
  panelCustomizeFolder,
  setPanelCustomizeFolder,
  panelDeleteFolder,
  setPanelDeleteFolder,
  panelMoveFolder,
  setPanelMoveFolder,
  panelCopyFolder,
  setPanelCopyFolder,
  sitePreviewBookmark,
  setSitePreviewBookmark,
  shortcutsModalOpen,
  setShortcutsModalOpen,
  sharingFolder,
  setSharingFolder,
  cleanupWizardOpen,
  setCleanupWizardOpen,
  chromeExtensionOpen,
  setChromeExtensionOpen,
  stashTabsOpen,
  setStashTabsOpen,
  setActiveFolderId,
  setActiveView,
  setIncludeSubfolders,
  setActiveDomain,
  setActiveDomainFilter,
  setActiveTagFilter,
  handleGlobalPaste,
  handleOpenSearchResults,
  openAddModal,
  handleBookmarkAdded,
  refreshData,
  handleCreateFolderOptimistic,
  handleDeleteFolderOptimistic,
  handleCustomizeFolderOptimistic,
  handleMoveFolderOptimistic,
  handleCopyFolder,
  handleBookmarkVisit,
  handleToggleFavoriteOptimistic,
  handleToggleArchiveOptimistic,
  handleDeleteBookmarkOptimistic,
  handleMoveBookmarkOptimistic,
}: WorkspaceModalHostProps) {
  return (
    <>
      <GlobalPasteListener onUrlPasted={handleGlobalPaste} />

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        folders={folders}
        bookmarks={bookmarks}
        onOpenSearchResults={handleOpenSearchResults}
        onSelectFolder={(id) => {
          setActiveFolderId(id);
          setActiveView("all");
          setIncludeSubfolders(true);
          setActiveDomain(null);
          setActiveDomainFilter(null);
          setActiveTagFilter(null);
        }}
        onSelectView={(view) => {
          setActiveView(view);
          setActiveFolderId(null);
          setActiveDomain(null);
          setActiveDomainFilter(null);
          setActiveTagFilter(null);
        }}
        onOpenAddModal={openAddModal}
      />

      <AddBookmarkModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        folders={folders}
        folderTree={folderTree}
        initialUrl={prefillUrl}
        defaultFolderId={defaultFolderForAdd}
        onBookmarkAdded={handleBookmarkAdded}
        onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
        onFolderCreated={(newFolder) => {
          setFolders((prev) => {
            const next = [...prev, newFolder];
            setFolderTree(buildTreeFromFolders(next, bookmarks));
            return next;
          });
          refreshData();
        }}
      />

      <ImportExportModal
        open={importExportOpen}
        onOpenChange={setImportExportOpen}
        onRefreshData={refreshData}
        onOpenSearch={() => setCommandPaletteOpen(true)}
      />

      <ApiKeyModal open={apiKeyModalOpen} onOpenChange={setApiKeyModalOpen} />

      <EditBookmarkModal
        bookmark={editingBookmark}
        folders={folders}
        open={Boolean(editingBookmark)}
        onOpenChange={(open) => !open && setEditingBookmark(null)}
        onSave={async (id, updates) => {
          await bookmarksApi.update(id, updates);
          setEditingBookmark(null);
          refreshData();
        }}
      />

      <AddFolderModal
        parentId={panelAddFolderParentId}
        parentFolder={panelAddFolderParentId ? folders.find((f) => f.id === panelAddFolderParentId) : null}
        open={panelAddFolderModalOpen}
        onOpenChange={setPanelAddFolderModalOpen}
        onConfirm={handleCreateFolderOptimistic}
      />

      <DeleteFolderModal
        folder={panelDeleteFolder}
        open={Boolean(panelDeleteFolder)}
        onOpenChange={(open) => !open && setPanelDeleteFolder(null)}
        onConfirmDelete={handleDeleteFolderOptimistic}
      />

      <FolderCustomizeModal
        folder={panelCustomizeFolder}
        open={Boolean(panelCustomizeFolder)}
        onOpenChange={(open) => !open && setPanelCustomizeFolder(null)}
        onSave={async (folderId, updates) => {
          await handleCustomizeFolderOptimistic(folderId, updates);
          setPanelCustomizeFolder(null);
        }}
      />

      <MoveFolderModal
        folder={panelMoveFolder}
        isOpen={Boolean(panelMoveFolder)}
        onClose={() => setPanelMoveFolder(null)}
        folders={folders}
        folderTree={folderTree}
        onMoveFolder={handleMoveFolderOptimistic}
      />

      <CopyFolderModal
        folder={panelCopyFolder}
        isOpen={Boolean(panelCopyFolder)}
        onClose={() => setPanelCopyFolder(null)}
        folders={folders}
        folderTree={folderTree}
        onCopyFolder={handleCopyFolder}
      />

      <SitePreviewModal
        bookmark={sitePreviewBookmark}
        folders={folders}
        open={Boolean(sitePreviewBookmark)}
        onOpenChange={(open) => !open && setSitePreviewBookmark(null)}
        onRecordVisit={handleBookmarkVisit}
        onToggleFavorite={handleToggleFavoriteOptimistic}
        onToggleArchive={handleToggleArchiveOptimistic}
        onEditBookmark={(bm) => setEditingBookmark(bm)}
        onDeleteBookmark={handleDeleteBookmarkOptimistic}
        onMoveBookmark={(bmId, fId) => handleMoveBookmarkOptimistic(bmId, fId)}
        onUpdateBookmark={(updated) => {
          setBookmarks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          setSitePreviewBookmark(updated);
        }}
      />

      <KeyboardShortcutsModal open={shortcutsModalOpen} onOpenChange={setShortcutsModalOpen} />

      <ShareCollectionModal
        folder={sharingFolder}
        bookmarks={bookmarks}
        open={Boolean(sharingFolder)}
        onOpenChange={(open) => !open && setSharingFolder(null)}
      />

      <LibraryCleanupWizard
        open={cleanupWizardOpen}
        onOpenChange={setCleanupWizardOpen}
        bookmarks={bookmarks}
        folders={folders}
        onRefreshData={refreshData}
      />

      <ChromeExtensionModal open={chromeExtensionOpen} onOpenChange={setChromeExtensionOpen} />

      <StashTabsModal
        isOpen={stashTabsOpen}
        onClose={() => setStashTabsOpen(false)}
        onSuccess={refreshData}
      />
    </>
  );
}
