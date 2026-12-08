"use client";

import * as React from "react";
import { PageHeader, PageHeaderContent, PageTitle, PageDescription } from "@/components/ui/page-layout";
import { ChartErrorBoundary } from "@/components/ui/chart-error-boundary";
import { BookmarkTable } from "@/components/table/bookmark-table";
import { WorkspaceHome } from "@/components/home/workspace-home";
import { FolderCollectionsView } from "@/components/collections/folder-collections-view";
import { FolderPagePanel } from "@/components/folders/folder-page-panel";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { DomainInsightsView } from "@/components/domain/domain-insights-view";
import { LibraryInsightsView } from "@/components/insights/library-insights-view";
import { ProfileView } from "@/components/profile/profile-view";
import { RecycleBinView } from "@/components/trash/recycle-bin-view";
import { FeedbackView } from "@/components/feedback/feedback-view";
import { SharedLinksView } from "@/components/shared/shared-links-view";
import { SmartCollectionsView } from "@/components/collections/smart-collections-view";
import { SessionsView } from "@/components/sessions/sessions-view";
import { VisualsPageView } from "@/components/viz/visuals-page-view";
import { SearchResultsView } from "@/components/search/search-results-view";
import { bookmarksApi } from "@/lib/api";
import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import { WorkspaceKpiStrip, RecentActivityBanner } from "./recent-activity-banner";
import {
  getFolderParentId,
  type FolderViewMode,
  type SearchSnapshotPayload,
  type WorkspaceStats,
  type WorkspaceView,
} from "./workspace-types";

interface PaginatedBookmarksState {
  data?: { pages?: Array<{ bookmarks: BookmarkWithDetails[]; totalCount?: number }> };
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  fetchNextPage: () => unknown;
}

interface WorkspaceViewRouterProps {
  hasUser: boolean;
  folders: FolderType[];
  folderTree: FolderTreeNode[];
  bookmarks: BookmarkWithDetails[];
  filteredBookmarks: BookmarkWithDetails[];
  stats: WorkspaceStats;
  activeDomain: string | null;
  setActiveDomain: (d: string | null) => void;
  activeView: WorkspaceView;
  setActiveView: (v: WorkspaceView) => void;
  activeFolderId: string | null;
  setActiveFolderId: (id: string | null) => void;
  includeSubfolders: boolean;
  setIncludeSubfolders: (inc: boolean) => void;
  setActiveDomainFilter: (d: string | null) => void;
  setActiveTagFilter: (t: string | null) => void;
  recentDays: number;
  setRecentDays: (days: number) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeSearchSnapshot: SearchSnapshotPayload | null;
  folderViewMode: FolderViewMode;
  setFolderViewMode: (m: FolderViewMode) => void;
  paginatedBookmarksQuery: PaginatedBookmarksState;
  refreshData: () => Promise<void>;
  openAddModal: (folderIdOrUrl?: unknown, urlToPrefill?: unknown) => void;
  setEditingBookmark: (bm: BookmarkWithDetails | null) => void;
  setSitePreviewBookmark: (bm: BookmarkWithDetails | null) => void;
  setApiKeyModalOpen: (open: boolean) => void;
  setCleanupWizardOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setStashTabsOpen: (open: boolean) => void;
  setSharingFolder: (f: FolderType | null) => void;
  setPanelAddFolderParentId: (id: string | null) => void;
  setPanelAddFolderModalOpen: (open: boolean) => void;
  setPanelCustomizeFolder: (f: FolderType | null) => void;
  setPanelMoveFolder: (f: FolderType | null) => void;
  setPanelCopyFolder: (f: FolderType | null) => void;
  setPanelDeleteFolder: (f: FolderType | null) => void;
  handleBookmarkVisit: (bm: BookmarkWithDetails) => Promise<void>;
  handleRenameFolderOptimistic: (folderId: string, newName: string) => Promise<void>;
  handleSaveCollectionOptimistic: (
    folderId: string,
    updates: { name: string; icon: string; color: string; parentId?: string | null }
  ) => Promise<void>;
  handleDeleteBookmarkOptimistic: (id: string) => Promise<void>;
  handleBulkDeleteBookmarksOptimistic: (ids: string[]) => Promise<void>;
  handleBulkMoveBookmarksOptimistic: (ids: string[], folderId: string | null) => Promise<void>;
  handleBulkFavoriteBookmarksOptimistic: (ids: string[], isFavorite: boolean) => Promise<void>;
  handleBulkArchiveBookmarksOptimistic: (ids: string[], isArchived: boolean) => Promise<void>;
  handleToggleFavoriteOptimistic: (bm: BookmarkWithDetails) => Promise<void>;
  handleToggleArchiveOptimistic: (bm: BookmarkWithDetails) => Promise<void>;
  handleMoveBookmarkOptimistic: (bookmarkId: string, folderId: string | null) => Promise<void>;
}

export function WorkspaceViewRouter(props: WorkspaceViewRouterProps) {
  const {
    hasUser,
    folders,
    folderTree,
    bookmarks,
    filteredBookmarks,
    stats,
    activeDomain,
    setActiveDomain,
    activeView,
    setActiveView,
    activeFolderId,
    setActiveFolderId,
    includeSubfolders,
    setIncludeSubfolders,
    setActiveDomainFilter,
    setActiveTagFilter,
    recentDays,
    setRecentDays,
    globalSearch,
    setGlobalSearch,
    searchQuery,
    setSearchQuery,
    activeSearchSnapshot,
    folderViewMode,
    setFolderViewMode,
    paginatedBookmarksQuery,
    refreshData,
    openAddModal,
    setEditingBookmark,
    setSitePreviewBookmark,
    setApiKeyModalOpen,
    setCleanupWizardOpen,
    setShortcutsModalOpen,
    setStashTabsOpen,
    setSharingFolder,
    setPanelAddFolderParentId,
    setPanelAddFolderModalOpen,
    setPanelCustomizeFolder,
    setPanelMoveFolder,
    setPanelCopyFolder,
    setPanelDeleteFolder,
    handleBookmarkVisit,
    handleRenameFolderOptimistic,
    handleSaveCollectionOptimistic,
    handleDeleteBookmarkOptimistic,
    handleBulkDeleteBookmarksOptimistic,
    handleBulkMoveBookmarksOptimistic,
    handleBulkFavoriteBookmarksOptimistic,
    handleBulkArchiveBookmarksOptimistic,
    handleToggleFavoriteOptimistic,
    handleToggleArchiveOptimistic,
    handleMoveBookmarkOptimistic,
  } = props;

  if (activeDomain) {
    return (
      <ChartErrorBoundary title="Domain insights unavailable">
        <DomainInsightsView
          domain={activeDomain}
          folders={folders}
          onBack={() => setActiveDomain(null)}
          onSelectFolder={(fId) => {
            setActiveFolderId(fId);
            setActiveDomain(null);
            setActiveView("all");
          }}
          onEditBookmark={(bm) => setEditingBookmark(bm)}
          onToggleFavorite={async (bm) => {
            await bookmarksApi.update(bm.id, { isFavorite: !bm.isFavorite });
            refreshData();
          }}
        />
      </ChartErrorBoundary>
    );
  }

  if (activeView === "graph" && !activeFolderId) {
    return (
      <div className="flex-1 flex flex-col h-full min-h-0 gap-4">
        <PageHeader bordered={false}>
          <PageHeaderContent>
            <PageTitle>Knowledge graph</PageTitle>
            <PageDescription>
              A force-directed map of domains, collections, bookmarks and shared tags.
            </PageDescription>
          </PageHeaderContent>
        </PageHeader>
        <div className="flex-1 w-full h-[calc(100vh-13rem)] min-h-136">
          <ChartErrorBoundary title="Knowledge graph failed to render">
            <KnowledgeGraph
              mode="global"
              onSelectDomain={(dom) => {
                setActiveDomainFilter(dom);
                setActiveView("all");
                setActiveFolderId(null);
              }}
              onSelectFolder={(fId) => {
                setActiveFolderId(fId);
                setActiveView("all");
              }}
              onEditBookmark={(bm) => setEditingBookmark(bm)}
              onToggleFavorite={async (bm) => {
                await bookmarksApi.update(bm.id, { isFavorite: !bm.isFavorite });
                refreshData();
              }}
            />
          </ChartErrorBoundary>
        </div>
      </div>
    );
  }

  if (activeView === "insights" && !activeFolderId) {
    return (
      <ChartErrorBoundary title="Library insights failed to render">
        <LibraryInsightsView
          bookmarks={bookmarks}
          folders={folders}
          folderTree={folderTree}
          onSelectFolder={(fId) => {
            setActiveFolderId(fId);
            setActiveView("all");
          }}
          onSelectTag={(tag) => {
            setActiveTagFilter(tag);
            setActiveView("all");
          }}
          onSelectDomain={(dom) => {
            setActiveDomainFilter(dom);
            setActiveView("all");
          }}
          onEditBookmark={(bm) => setEditingBookmark(bm)}
          onRefreshData={refreshData}
          onRecordVisit={handleBookmarkVisit}
        />
      </ChartErrorBoundary>
    );
  }

  if (activeView === "profile") {
    return (
      <ProfileView
        totalBookmarks={stats.totalBookmarks}
        totalFolders={stats.totalFolders}
        onRefreshData={refreshData}
        onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
        onNavigateHome={() => {
          setActiveView("home");
          setActiveFolderId(null);
        }}
      />
    );
  }

  if (activeView === "home" && !activeFolderId) {
    return (
      <WorkspaceHome
        bookmarks={bookmarks}
        folders={folders}
        folderTree={folderTree}
        onSelectFolder={(id, isParent) => {
          setActiveFolderId(id);
          setActiveView("all");
          setIncludeSubfolders(Boolean(isParent));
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
        onSelectDomain={(dom) => {
          setActiveDomainFilter(dom);
          setActiveView("all");
          setActiveFolderId(null);
        }}
        onSelectTag={(tag) => {
          setActiveTagFilter(tag);
          setActiveView("all");
          setActiveFolderId(null);
        }}
        onOpenAddModal={() => openAddModal()}
        onRecordVisit={handleBookmarkVisit}
        onEditBookmark={(bm) => setEditingBookmark(bm)}
        onToggleFavorite={handleToggleFavoriteOptimistic}
        onToggleArchive={handleToggleArchiveOptimistic}
        onRefreshData={refreshData}
        onDeleteBookmark={handleDeleteBookmarkOptimistic}
        onOpenPreview={(bm) => setSitePreviewBookmark(bm)}
        onSearchJump={(q) => {
          setActiveView("all");
          setActiveFolderId(null);
          setActiveDomain(null);
          setActiveDomainFilter(null);
          setActiveTagFilter(null);
          setGlobalSearch(q);
        }}
        onOpenCleanupWizard={() => setCleanupWizardOpen(true)}
        onOpenShortcuts={() => setShortcutsModalOpen(true)}
      />
    );
  }

  if (activeView === "collections" && !activeFolderId) {
    return (
      <FolderCollectionsView
        folders={folders}
        folderTree={folderTree}
        onNavigateHome={() => {
          setActiveView("home");
          setActiveFolderId(null);
        }}
        onSelectFolder={(id) => {
          setActiveFolderId(id);
          setActiveView("all");
          setIncludeSubfolders(true);
          setActiveDomain(null);
          setActiveDomainFilter(null);
          setActiveTagFilter(null);
        }}
        onOpenAddFolder={() => {
          setPanelAddFolderParentId(null);
          setPanelAddFolderModalOpen(true);
        }}
        onNewSubfolder={(parentId) => {
          setPanelAddFolderParentId(parentId);
          setPanelAddFolderModalOpen(true);
        }}
        onRenameFolder={handleRenameFolderOptimistic}
        onCustomizeFolder={(f) => setPanelCustomizeFolder(f)}
        onMoveFolder={(f) => setPanelMoveFolder(f)}
        onCopyFolder={(f) => setPanelCopyFolder(f)}
        onDeleteFolder={(f) => setPanelDeleteFolder(f)}
        onSaveCollection={handleSaveCollectionOptimistic}
        onShareFolder={(f) => setSharingFolder(f)}
        unsortedCount={bookmarks.filter((b) => !b.isArchived && !b.folderId).length}
        onSelectView={(v) => {
          setActiveView(v);
          setActiveFolderId(null);
        }}
        onOpenAddBookmarkToFolder={(fId) => openAddModal(fId)}
      />
    );
  }

  if (activeView === "visuals" && !activeFolderId) {
    return (
      <ChartErrorBoundary title="Visuals studio failed to render">
        <VisualsPageView
          bookmarks={bookmarks}
          folders={folders}
          onOpenPreview={(bm) => setSitePreviewBookmark(bm)}
          onSelectDomain={(domain) => {
            setActiveDomainFilter(domain);
            setActiveView("all");
            setActiveFolderId(null);
          }}
          onSelectTag={(tag) => {
            setActiveTagFilter(tag);
            setActiveView("all");
            setActiveFolderId(null);
          }}
          onSelectFolder={(fId) => {
            setActiveFolderId(fId);
            setActiveView("all");
          }}
          onNavigateHome={() => {
            setActiveView("home");
            setActiveFolderId(null);
          }}
        />
      </ChartErrorBoundary>
    );
  }

  if (activeView === "trash" && !activeFolderId) {
    return (
      <RecycleBinView
        onRefreshWorkspace={refreshData}
        onNavigateView={(view) => {
          setActiveView(view);
          setActiveFolderId(null);
        }}
      />
    );
  }

  if (activeView === "feedback" && !activeFolderId) {
    return (
      <FeedbackView
        onNavigateHome={() => {
          setActiveView("home");
          setActiveFolderId(null);
        }}
      />
    );
  }

  if (activeView === "shared" && !activeFolderId) {
    return (
      <SharedLinksView
        folders={folders}
        bookmarks={bookmarks}
        onOpenShareModal={(f) => setSharingFolder(f)}
        onRefreshData={refreshData}
        onSelectFolder={(fId) => {
          setActiveFolderId(fId);
          setActiveView("all");
        }}
      />
    );
  }

  if (activeView === "smart-collections" && !activeFolderId) {
    return (
      <SmartCollectionsView
        bookmarks={bookmarks}
        onOpenPreview={(bm) => setSitePreviewBookmark(bm)}
        onNavigateHome={() => {
          setActiveView("home");
          setActiveFolderId(null);
        }}
        onSelectFolder={(fId) => {
          setActiveFolderId(fId);
          setActiveView("collections");
        }}
        onSelectView={(v) => setActiveView(v)}
      />
    );
  }

  if (activeView === "sessions" && !activeFolderId) {
    return (
      <SessionsView
        folders={folders}
        bookmarks={bookmarks}
        onRefreshData={refreshData}
        onOpenPreview={(bm) => setSitePreviewBookmark(bm)}
        onSelectFolder={(fId) => {
          setActiveFolderId(fId);
          setActiveView("all");
        }}
        onOpenStashModal={() => setStashTabsOpen(true)}
      />
    );
  }

  if (activeView === "search") {
    return (
      <SearchResultsView
        query={searchQuery}
        onQueryChange={setSearchQuery}
        bookmarks={bookmarks}
        folders={folders}
        initialSnapshot={activeSearchSnapshot ?? undefined}
        onOpenPreview={(bm) => setSitePreviewBookmark(bm)}
        onToggleFavorite={handleToggleFavoriteOptimistic}
        onToggleArchive={handleToggleArchiveOptimistic}
        onDeleteBookmark={handleDeleteBookmarkOptimistic}
        onRecordVisit={handleBookmarkVisit}
        onOpenAddModal={() => openAddModal()}
        onSelectFolder={(fid) => {
          setActiveFolderId(fid);
          setActiveView("all");
        }}
        onNavigateHome={() => {
          setActiveFolderId(null);
          setActiveView("home");
        }}
      />
    );
  }

  const currentFolder = activeFolderId ? folders.find((f) => f.id === activeFolderId) : null;
  let folderPanel: React.ReactNode = null;
  if (currentFolder && activeFolderId) {
    const childFolders = folders.filter((f) => getFolderParentId(f) === activeFolderId);
    const directBookmarksCount = bookmarks.filter((b) => !b.isArchived && b.folderId === activeFolderId).length;
    const getDescendants = (parentId: string): string[] => {
      const kids = folders.filter((f) => getFolderParentId(f) === parentId).map((f) => f.id);
      return [parentId, ...kids.flatMap(getDescendants)];
    };
    const descendantIds = new Set(getDescendants(activeFolderId));
    const totalDescendantBookmarksCount = bookmarks.filter(
      (b) => !b.isArchived && b.folderId && descendantIds.has(b.folderId)
    ).length;
    const bookmarksCountMap = bookmarks.reduce<Record<string, number>>((acc, bm) => {
      if (bm.folderId) acc[bm.folderId] = (acc[bm.folderId] || 0) + 1;
      return acc;
    }, {});

    folderPanel = (
      <FolderPagePanel
        currentFolder={currentFolder}
        folders={folders}
        directBookmarksCount={directBookmarksCount}
        totalDescendantBookmarksCount={totalDescendantBookmarksCount}
        childFolders={childFolders}
        bookmarksCountMap={bookmarksCountMap}
        includeSubfolders={includeSubfolders}
        onToggleIncludeSubfolders={setIncludeSubfolders}
        onSelectFolder={(fId) => {
          if (fId) {
            setActiveFolderId(fId);
            setIncludeSubfolders(true);
          } else {
            setActiveFolderId(null);
            setActiveView("collections");
          }
        }}
        onNavigateHome={() => {
          setActiveFolderId(null);
          setActiveView("home");
        }}
        onNewSubfolder={(parentId) => {
          setPanelAddFolderParentId(parentId);
          setPanelAddFolderModalOpen(true);
        }}
        onRenameFolder={handleRenameFolderOptimistic}
        onCustomizeFolder={(folder) => setPanelCustomizeFolder(folder)}
        onMoveFolder={(folder) => setPanelMoveFolder(folder)}
        onCopyFolder={(folder) => setPanelCopyFolder(folder)}
        onDeleteFolder={(folder) => setPanelDeleteFolder(folder)}
        onAddBookmarkToFolder={(fId) => openAddModal(fId)}
        bookmarks={bookmarks}
      />
    );
  }

  return (
    <>
      {folderPanel}
      {!activeFolderId && <WorkspaceKpiStrip stats={stats} />}
      {activeView === "recent" && !activeFolderId && (
        <RecentActivityBanner
          filteredBookmarks={filteredBookmarks}
          totalBookmarksCount={bookmarks.length}
          recentDays={recentDays}
          onChangeRecentDays={setRecentDays}
        />
      )}
      <BookmarkTable
        data={
          hasUser && activeView !== "recent" && paginatedBookmarksQuery.data?.pages
            ? paginatedBookmarksQuery.data.pages.flatMap((p) => p.bookmarks)
            : filteredBookmarks
        }
        allBookmarks={bookmarks}
        folders={folders}
        onRefreshData={refreshData}
        onOpenAddModal={activeView === "recent" ? undefined : () => openAddModal()}
        onRecordVisit={handleBookmarkVisit}
        externalSearchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
        onDeleteBookmark={handleDeleteBookmarkOptimistic}
        onBulkDeleteBookmarks={handleBulkDeleteBookmarksOptimistic}
        onBulkMoveBookmarks={handleBulkMoveBookmarksOptimistic}
        onBulkFavoriteBookmarks={handleBulkFavoriteBookmarksOptimistic}
        onBulkArchiveBookmarks={handleBulkArchiveBookmarksOptimistic}
        onToggleFavorite={handleToggleFavoriteOptimistic}
        onToggleArchive={handleToggleArchiveOptimistic}
        onMoveBookmark={handleMoveBookmarkOptimistic}
        onOpenPreview={(bm) => setSitePreviewBookmark(bm)}
        controlledViewMode={folderViewMode}
        onControlledViewModeChange={setFolderViewMode}
        activeFolderId={activeFolderId}
        activeView={activeView}
        hasMore={Boolean(hasUser && activeView !== "recent" && paginatedBookmarksQuery.hasNextPage)}
        isLoadingMore={Boolean(paginatedBookmarksQuery.isFetchingNextPage)}
        totalCount={
          hasUser && activeView !== "recent"
            ? paginatedBookmarksQuery.data?.pages?.[0]?.totalCount
            : undefined
        }
        onLoadMore={() => {
          if (paginatedBookmarksQuery.hasNextPage) {
            paginatedBookmarksQuery.fetchNextPage();
          }
        }}
      />
    </>
  );
}
