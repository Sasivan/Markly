"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Sidebar } from "@/components/sidebar/sidebar";
import { Breadcrumbs } from "@/components/breadcrumbs";
import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import { useWorkspaceData } from "./workspace/use-workspace-data";
import { WorkspaceModalHost } from "./workspace/workspace-modal-host";
import { WorkspaceViewRouter } from "./workspace/workspace-view-router";
import type { WorkspaceStats, WorkspaceView } from "./workspace/workspace-types";

interface MarklyWorkspaceProps {
  initialFolderTree: FolderTreeNode[];
  initialFolders: FolderType[];
  initialBookmarks: BookmarkWithDetails[];
  initialStats: WorkspaceStats;
  initialView?: WorkspaceView;
  initialFolderId?: string | null;
  initialSidebarCollapsed?: boolean;
}

export function MarklyWorkspace({
  initialFolderTree,
  initialFolders,
  initialBookmarks,
  initialStats,
  initialView = "home",
  initialFolderId = null,
}: MarklyWorkspaceProps) {
  const ws = useWorkspaceData({
    initialFolderTree,
    initialFolders,
    initialBookmarks,
    initialStats,
    initialView,
    initialFolderId,
  });

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground font-sans">
      <WorkspaceModalHost
        folders={ws.folders}
        folderTree={ws.folderTree}
        bookmarks={ws.bookmarks}
        setFolders={ws.setFolders}
        setFolderTree={ws.setFolderTree}
        setBookmarks={ws.setBookmarks}
        addModalOpen={ws.addModalOpen}
        setAddModalOpen={ws.setAddModalOpen}
        prefillUrl={ws.prefillUrl}
        defaultFolderForAdd={ws.defaultFolderForAdd}
        commandPaletteOpen={ws.commandPaletteOpen}
        setCommandPaletteOpen={ws.setCommandPaletteOpen}
        importExportOpen={ws.importExportOpen}
        setImportExportOpen={ws.setImportExportOpen}
        apiKeyModalOpen={ws.apiKeyModalOpen}
        setApiKeyModalOpen={ws.setApiKeyModalOpen}
        editingBookmark={ws.editingBookmark}
        setEditingBookmark={ws.setEditingBookmark}
        panelAddFolderModalOpen={ws.panelAddFolderModalOpen}
        setPanelAddFolderModalOpen={ws.setPanelAddFolderModalOpen}
        panelAddFolderParentId={ws.panelAddFolderParentId}
        panelCustomizeFolder={ws.panelCustomizeFolder}
        setPanelCustomizeFolder={ws.setPanelCustomizeFolder}
        panelDeleteFolder={ws.panelDeleteFolder}
        setPanelDeleteFolder={ws.setPanelDeleteFolder}
        panelMoveFolder={ws.panelMoveFolder}
        setPanelMoveFolder={ws.setPanelMoveFolder}
        panelCopyFolder={ws.panelCopyFolder}
        setPanelCopyFolder={ws.setPanelCopyFolder}
        sitePreviewBookmark={ws.sitePreviewBookmark}
        setSitePreviewBookmark={ws.setSitePreviewBookmark}
        shortcutsModalOpen={ws.shortcutsModalOpen}
        setShortcutsModalOpen={ws.setShortcutsModalOpen}
        sharingFolder={ws.sharingFolder}
        setSharingFolder={ws.setSharingFolder}
        cleanupWizardOpen={ws.cleanupWizardOpen}
        setCleanupWizardOpen={ws.setCleanupWizardOpen}
        chromeExtensionOpen={ws.chromeExtensionOpen}
        setChromeExtensionOpen={ws.setChromeExtensionOpen}
        stashTabsOpen={ws.stashTabsOpen}
        setStashTabsOpen={ws.setStashTabsOpen}
        setActiveFolderId={ws.setActiveFolderId}
        setActiveView={ws.setActiveView}
        setIncludeSubfolders={ws.setIncludeSubfolders}
        setActiveDomain={ws.setActiveDomain}
        setActiveDomainFilter={ws.setActiveDomainFilter}
        setActiveTagFilter={ws.setActiveTagFilter}
        handleGlobalPaste={ws.handleGlobalPaste}
        handleOpenSearchResults={ws.handleOpenSearchResults}
        openAddModal={ws.openAddModal}
        handleBookmarkAdded={ws.handleBookmarkAdded}
        refreshData={ws.refreshData}
        handleCreateFolderOptimistic={ws.handleCreateFolderOptimistic}
        handleDeleteFolderOptimistic={ws.handleDeleteFolderOptimistic}
        handleCustomizeFolderOptimistic={ws.handleCustomizeFolderOptimistic}
        handleMoveFolderOptimistic={ws.handleMoveFolderOptimistic}
        handleCopyFolder={ws.handleCopyFolder}
        handleBookmarkVisit={ws.handleBookmarkVisit}
        handleToggleFavoriteOptimistic={ws.handleToggleFavoriteOptimistic}
        handleToggleArchiveOptimistic={ws.handleToggleArchiveOptimistic}
        handleDeleteBookmarkOptimistic={ws.handleDeleteBookmarkOptimistic}
        handleMoveBookmarkOptimistic={ws.handleMoveBookmarkOptimistic}
      />

      <Sidebar
        folderTree={ws.folderTree}
        folders={ws.folders}
        activeFolderId={ws.activeFolderId}
        activeView={ws.activeView}
        totalBookmarksCount={ws.stats.totalBookmarks}
        unsortedCount={ws.bookmarks.filter((b) => !b.isArchived && !b.folderId).length}
        isCollapsed={ws.sidebarCollapsed}
        onToggleCollapse={ws.toggleSidebarCollapse}
        onCreateFolder={ws.handleCreateFolderOptimistic}
        onDeleteFolder={ws.handleDeleteFolderOptimistic}
        onRenameFolder={ws.handleRenameFolderOptimistic}
        onCustomizeFolder={ws.handleCustomizeFolderOptimistic}
        onShareFolder={(f) => ws.setSharingFolder(f as FolderType)}
        onSelectFolder={(id) => {
          ws.setActiveFolderId(id);
          ws.setActiveView("all");
          ws.setIncludeSubfolders(true);
          ws.setActiveDomain(null);
          ws.setActiveDomainFilter(null);
          ws.setActiveTagFilter(null);
        }}
        onSelectView={(view) => {
          ws.setActiveView(view);
          ws.setActiveFolderId(null);
          ws.setActiveDomain(null);
          ws.setActiveDomainFilter(null);
          ws.setActiveTagFilter(null);
        }}
        onRefreshData={ws.refreshData}
        onOpenSearch={() => ws.setCommandPaletteOpen(true)}
        onOpenAddBookmarkToFolder={(fId) => ws.openAddModal(fId)}
      />

      <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <button
          type="button"
          onClick={ws.toggleSidebarCollapse}
          className="absolute -left-3 top-16 z-30 h-6 w-6 rounded-full border border-border bg-card hover:border-border-strong hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center shadow-surface transition-colors cursor-pointer"
          title={ws.sidebarCollapsed ? "Expand sidebar panel (Ctrl+B)" : "Collapse sidebar panel (Ctrl+B)"}
        >
          {ws.sidebarCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>

        <AppHeader
          isSidebarCollapsed={ws.sidebarCollapsed}
          onToggleSidebar={ws.toggleSidebarCollapse}
          onOpenAddModal={() => ws.openAddModal()}
          onOpenImportExport={() => ws.setImportExportOpen(true)}
          onOpenChromeExtension={() => ws.setChromeExtensionOpen(true)}
          onOpenStashTabs={() => ws.setStashTabsOpen(true)}
          onOpenSearch={() => ws.setCommandPaletteOpen(true)}
          onOpenSearchResults={ws.handleOpenSearchResults}
          onOpenApiKeyModal={() => ws.setApiKeyModalOpen(true)}
          onOpenShortcuts={() => ws.setShortcutsModalOpen(true)}
          onOpenProfile={() => {
            ws.setActiveView("profile");
            ws.setActiveFolderId(null);
            ws.setActiveDomain(null);
            ws.setActiveDomainFilter(null);
            ws.setActiveTagFilter(null);
          }}
          onNavigateHome={() => {
            ws.setActiveView("home");
            ws.setActiveFolderId(null);
            ws.setActiveDomain(null);
            ws.setActiveDomainFilter(null);
            ws.setActiveTagFilter(null);
          }}
          activeView={ws.activeView}
          activeFolder={ws.activeFolderId ? ws.folders.find((f) => f.id === ws.activeFolderId) || null : null}
        />

        {ws.activeView !== "profile" && ws.activeView !== "trash" && ws.activeView !== "feedback" && (
          <Breadcrumbs
            activeFolderId={ws.activeFolderId}
            activeView={ws.activeView}
            folders={ws.folders}
            includeSubfolders={ws.includeSubfolders}
            onToggleIncludeSubfolders={ws.setIncludeSubfolders}
            onSelectFolder={(id) => {
              ws.setActiveFolderId(id);
              ws.setActiveDomainFilter(null);
              ws.setActiveTagFilter(null);
            }}
            onSelectView={(view) => {
              ws.setActiveView(view);
              ws.setActiveFolderId(null);
              ws.setActiveDomainFilter(null);
              ws.setActiveTagFilter(null);
            }}
            totalBookmarksCount={ws.filteredBookmarks.length}
            onOpenSearch={() => ws.setCommandPaletteOpen(true)}
            onShareFolder={(f) => ws.setSharingFolder(f)}
          />
        )}

        <div
          ref={ws.mainScrollRef}
          className={`flex-1 min-h-0 ${
            ws.activeView === "trash"
              ? "overflow-hidden p-0"
              : ws.activeView === "graph"
              ? "flex flex-col h-full overflow-hidden px-4 py-4 sm:px-6 sm:py-5"
              : "overflow-y-auto mk-scroll px-4 py-4 sm:px-6 sm:py-5 lg:px-8"
            }`}
        >
          <WorkspaceViewRouter
            hasUser={Boolean(ws.user)}
            folders={ws.folders}
            folderTree={ws.folderTree}
            bookmarks={ws.bookmarks}
            filteredBookmarks={ws.filteredBookmarks}
            stats={ws.stats}
            activeDomain={ws.activeDomain}
            setActiveDomain={ws.setActiveDomain}
            activeView={ws.activeView}
            setActiveView={ws.setActiveView}
            activeFolderId={ws.activeFolderId}
            setActiveFolderId={ws.setActiveFolderId}
            includeSubfolders={ws.includeSubfolders}
            setIncludeSubfolders={ws.setIncludeSubfolders}
            setActiveDomainFilter={ws.setActiveDomainFilter}
            setActiveTagFilter={ws.setActiveTagFilter}
            recentDays={ws.recentDays}
            setRecentDays={ws.setRecentDays}
            globalSearch={ws.globalSearch}
            setGlobalSearch={ws.setGlobalSearch}
            searchQuery={ws.searchQuery}
            setSearchQuery={ws.setSearchQuery}
            activeSearchSnapshot={ws.activeSearchSnapshot}
            folderViewMode={ws.folderViewMode}
            setFolderViewMode={ws.setFolderViewMode}
            paginatedBookmarksQuery={ws.paginatedBookmarksQuery}
            refreshData={ws.refreshData}
            openAddModal={ws.openAddModal}
            setEditingBookmark={ws.setEditingBookmark}
            setSitePreviewBookmark={ws.setSitePreviewBookmark}
            setApiKeyModalOpen={ws.setApiKeyModalOpen}
            setCleanupWizardOpen={ws.setCleanupWizardOpen}
            setShortcutsModalOpen={ws.setShortcutsModalOpen}
            setStashTabsOpen={ws.setStashTabsOpen}
            setSharingFolder={ws.setSharingFolder}
            setPanelAddFolderParentId={ws.setPanelAddFolderParentId}
            setPanelAddFolderModalOpen={ws.setPanelAddFolderModalOpen}
            setPanelCustomizeFolder={ws.setPanelCustomizeFolder}
            setPanelMoveFolder={ws.setPanelMoveFolder}
            setPanelCopyFolder={ws.setPanelCopyFolder}
            setPanelDeleteFolder={ws.setPanelDeleteFolder}
            handleBookmarkVisit={ws.handleBookmarkVisit}
            handleRenameFolderOptimistic={ws.handleRenameFolderOptimistic}
            handleSaveCollectionOptimistic={ws.handleSaveCollectionOptimistic}
            handleDeleteBookmarkOptimistic={ws.handleDeleteBookmarkOptimistic}
            handleBulkDeleteBookmarksOptimistic={ws.handleBulkDeleteBookmarksOptimistic}
            handleBulkMoveBookmarksOptimistic={ws.handleBulkMoveBookmarksOptimistic}
            handleBulkFavoriteBookmarksOptimistic={ws.handleBulkFavoriteBookmarksOptimistic}
            handleBulkArchiveBookmarksOptimistic={ws.handleBulkArchiveBookmarksOptimistic}
            handleToggleFavoriteOptimistic={ws.handleToggleFavoriteOptimistic}
            handleToggleArchiveOptimistic={ws.handleToggleArchiveOptimistic}
            handleMoveBookmarkOptimistic={ws.handleMoveBookmarkOptimistic}
          />
        </div>
      </main>
    </div>
  );
}
