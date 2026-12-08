"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-context";
import { bookmarksApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import { STORAGE_KEYS, getStorageString, setStorageString } from "@/lib/storage";
import {
  queryKeys,
  useBootstrapQuery,
  useDebouncedValue,
  useInfiniteBookmarksQuery,
} from "@/lib/queries";
import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import {
  getFolderParentId,
  isFolderViewMode,
  isRestorableView,
  type FolderViewMode,
  type SearchSnapshotPayload,
  type WorkspaceStats,
  type WorkspaceView,
} from "./workspace-types";
import { useWorkspaceMutations } from "./use-workspace-mutations";

interface UseWorkspaceDataArgs {
  initialFolderTree: FolderTreeNode[];
  initialFolders: FolderType[];
  initialBookmarks: BookmarkWithDetails[];
  initialStats: WorkspaceStats;
  initialView: WorkspaceView;
  initialFolderId: string | null;
}

export function useWorkspaceData({
  initialFolderTree,
  initialFolders,
  initialBookmarks,
  initialStats,
  initialView,
  initialFolderId,
}: UseWorkspaceDataArgs) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [folderTree, setFolderTree] = React.useState<FolderTreeNode[]>(initialFolderTree);
  const [folders, setFolders] = React.useState<FolderType[]>(initialFolders);
  const [bookmarks, setBookmarks] = React.useState<BookmarkWithDetails[]>(initialBookmarks);
  const [stats, setStats] = React.useState<WorkspaceStats>(initialStats);

  const [activeFolderId, setActiveFolderId] = React.useState<string | null>(initialFolderId);
  const [activeView, setActiveView] = React.useState<WorkspaceView>(
    initialFolderId ? "all" : initialView || "home"
  );
  const [activeDomain, setActiveDomain] = React.useState<string | null>(null);
  const [includeSubfolders, setIncludeSubfolders] = React.useState(true);
  const [activeDomainFilter, setActiveDomainFilter] = React.useState<string | null>(null);
  const [activeTagFilter, setActiveTagFilter] = React.useState<string | null>(null);
  const [activeStatusFilter] = React.useState<"alive" | "dead" | null>(null);
  const [recentDays, setRecentDays] = React.useState<number>(30);

  const [sidebarCollapsed, setSidebarCollapsed] = React.useState<boolean>(() => {
    const stored = getStorageString(STORAGE_KEYS.sidebarCollapsed);
    return stored !== null ? stored === "true" : true;
  });

  React.useEffect(() => {
    const stored = getStorageString(STORAGE_KEYS.sidebarCollapsed);
    if (stored !== null) setSidebarCollapsed(stored === "true");
  }, []);

  const toggleSidebarCollapse = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      setStorageString(STORAGE_KEYS.sidebarCollapsed, String(next));
      try {
        document.cookie = `markly_sidebar_collapsed=${next}; path=/; max-age=2592000; SameSite=Lax`;
      } catch {}
      return next;
    });
  }, []);

  const mainScrollRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [activeView, activeFolderId, activeDomain]);

  const [globalSearch, setGlobalSearch] = React.useState("");
  const debouncedGlobalSearch = useDebouncedValue(globalSearch, 200);

  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [prefillUrl, setPrefillUrl] = React.useState("");
  const [defaultFolderForAdd, setDefaultFolderForAdd] = React.useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);
  const [importExportOpen, setImportExportOpen] = React.useState(false);
  const [apiKeyModalOpen, setApiKeyModalOpen] = React.useState(false);
  const [editingBookmark, setEditingBookmark] = React.useState<BookmarkWithDetails | null>(null);

  const [panelAddFolderModalOpen, setPanelAddFolderModalOpen] = React.useState(false);
  const [panelAddFolderParentId, setPanelAddFolderParentId] = React.useState<string | null>(null);
  const [panelCustomizeFolder, setPanelCustomizeFolder] = React.useState<FolderType | null>(null);
  const [panelDeleteFolder, setPanelDeleteFolder] = React.useState<FolderType | null>(null);
  const [panelMoveFolder, setPanelMoveFolder] = React.useState<FolderType | null>(null);
  const [panelCopyFolder, setPanelCopyFolder] = React.useState<FolderType | null>(null);

  const [sitePreviewBookmark, setSitePreviewBookmark] = React.useState<BookmarkWithDetails | null>(null);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [activeSearchSnapshot, setActiveSearchSnapshot] = React.useState<SearchSnapshotPayload | null>(null);

  const [shortcutsModalOpen, setShortcutsModalOpen] = React.useState(false);
  const [sharingFolder, setSharingFolder] = React.useState<FolderType | null>(null);
  const [cleanupWizardOpen, setCleanupWizardOpen] = React.useState(false);
  const [chromeExtensionOpen, setChromeExtensionOpen] = React.useState(false);
  const [stashTabsOpen, setStashTabsOpen] = React.useState(false);

  const [folderViewMode, setFolderViewMode] = React.useState<FolderViewMode>(() => {
    const stored = getStorageString(STORAGE_KEYS.tableViewMode);
    return isFolderViewMode(stored) ? stored : "table";
  });

  const handleOpenSearchResults = React.useCallback((q: string, snapshot?: SearchSnapshotPayload | null) => {
    setSearchQuery(q || "");
    setActiveSearchSnapshot(snapshot || null);
    setActiveView("search");
    setActiveFolderId(null);
    setActiveDomain(null);
    setActiveDomainFilter(null);
    setActiveTagFilter(null);
  }, []);

  React.useEffect(() => {
    const handleOpenPreview = (e: Event) => {
      const detail = (e as CustomEvent<BookmarkWithDetails>).detail;
      if (detail) setSitePreviewBookmark(detail);
    };
    window.addEventListener("markly-open-preview", handleOpenPreview);
    return () => window.removeEventListener("markly-open-preview", handleOpenPreview);
  }, []);

  const isHydratedRef = React.useRef(false);
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const incomingUrl = params.get("addUrl") || params.get("url");
    if (incomingUrl) {
      setPrefillUrl(incomingUrl);
      setAddModalOpen(true);
    }

    const urlView = params.get("view");
    const urlFolderId = params.get("folderId");
    const sessionView = sessionStorage.getItem("markly_active_view");
    const sessionFolderId = sessionStorage.getItem("markly_active_folder_id");

    const restoredFolderId = urlFolderId || sessionFolderId || null;
    const restoredView = isRestorableView(urlView)
      ? urlView
      : isRestorableView(sessionView)
      ? sessionView
      : null;

    if (restoredFolderId) {
      setActiveFolderId(restoredFolderId);
      setActiveView("all");
    } else if (restoredView) {
      setActiveView(restoredView);
    }
    isHydratedRef.current = true;
  }, []);

  const isNavigatingFromPopRef = React.useRef(false);
  const lastHistoryStateRef = React.useRef<{ view: WorkspaceView; folderId: string | null }>({
    view: "home",
    folderId: null,
  });

  React.useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view");
      const urlFolderId = params.get("folderId");

      const targetFolderId = urlFolderId || null;
      const targetView: WorkspaceView = isRestorableView(urlView) ? urlView : "home";

      isNavigatingFromPopRef.current = true;
      setActiveFolderId(targetFolderId);
      setActiveView(targetFolderId ? "all" : targetView);
      lastHistoryStateRef.current = { view: targetView, folderId: targetFolderId };

      if (targetFolderId) {
        sessionStorage.setItem("markly_active_folder_id", targetFolderId);
        sessionStorage.setItem("markly_active_view", "all");
      } else {
        sessionStorage.removeItem("markly_active_folder_id");
        sessionStorage.setItem("markly_active_view", targetView);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  React.useEffect(() => {
    if (!isHydratedRef.current || typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (activeFolderId) {
        sessionStorage.setItem("markly_active_folder_id", activeFolderId);
        sessionStorage.setItem("markly_active_view", "all");
        document.cookie = `markly_active_folder_id=${activeFolderId}; path=/; max-age=2592000; SameSite=Lax`;
        document.cookie = `markly_active_view=all; path=/; max-age=2592000; SameSite=Lax`;
        url.searchParams.set("folderId", activeFolderId);
        url.searchParams.delete("view");
      } else {
        sessionStorage.removeItem("markly_active_folder_id");
        sessionStorage.setItem("markly_active_view", activeView);
        document.cookie = `markly_active_folder_id=; path=/; max-age=0; SameSite=Lax`;
        document.cookie = `markly_active_view=${activeView}; path=/; max-age=2592000; SameSite=Lax`;
        url.searchParams.delete("folderId");
        if (activeView === "home") url.searchParams.delete("view");
        else url.searchParams.set("view", activeView);
      }

      if (isNavigatingFromPopRef.current) {
        isNavigatingFromPopRef.current = false;
        window.history.replaceState({ view: activeView, folderId: activeFolderId }, "", url.pathname + url.search);
      } else if (
        lastHistoryStateRef.current.view !== activeView ||
        lastHistoryStateRef.current.folderId !== activeFolderId
      ) {
        lastHistoryStateRef.current = { view: activeView, folderId: activeFolderId };
        window.history.pushState({ view: activeView, folderId: activeFolderId }, "", url.pathname + url.search);
      }
    } catch {}
  }, [activeView, activeFolderId]);

  const gPressedRef = React.useRef(false);
  const activeViewRef = React.useRef(activeView);
  activeViewRef.current = activeView;

  React.useEffect(() => {
    const viewShortcuts: Record<string, WorkspaceView> = {
      f: "favorites",
      a: "all",
      h: "home",
      r: "recent",
      u: "unsorted",
      c: "collections",
      k: "graph",
      b: "trash",
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if ((e.key === "n" || e.key === "N") && activeViewRef.current !== "database") {
        e.preventDefault();
        setPrefillUrl("");
        setAddModalOpen(true);
        return;
      }

      if (e.key === "/" && !e.shiftKey) {
        e.preventDefault();
        const searchInput = (document.getElementById("markly-global-search-input") ||
          document.getElementById("markly-home-search-input") ||
          document.querySelector('input[data-markly-search-input="true"]')) as HTMLInputElement | null;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        } else {
          setCommandPaletteOpen(true);
        }
        return;
      }

      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        setShortcutsModalOpen((prev) => !prev);
        return;
      }

      if (e.key === "g" || e.key === "G") {
        gPressedRef.current = true;
        setTimeout(() => {
          gPressedRef.current = false;
        }, 1200);
        return;
      }

      const shortcutView = gPressedRef.current ? viewShortcuts[e.key.toLowerCase()] : undefined;
      if (shortcutView) {
        e.preventDefault();
        setActiveView(shortcutView);
        setActiveFolderId(null);
        gPressedRef.current = false;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filteredBookmarks = React.useMemo(() => {
    let list = bookmarks.filter((b) => !b.isArchived);

    if (activeFolderId) {
      if (includeSubfolders) {
        const getDescendants = (parentId: string): string[] => {
          const children = folders.filter((f) => getFolderParentId(f) === parentId).map((f) => f.id);
          return [parentId, ...children.flatMap(getDescendants)];
        };
        const folderIds = new Set(getDescendants(activeFolderId));
        list = list.filter((b) => b.folderId && folderIds.has(b.folderId));
      } else {
        list = list.filter((b) => b.folderId === activeFolderId);
      }
    } else if (activeView === "favorites") {
      list = list.filter((b) => b.isFavorite);
    } else if (activeView === "unsorted") {
      list = list.filter((b) => !b.folderId);
    } else if (activeView === "recent") {
      const cutoff = Date.now() - recentDays * 24 * 60 * 60 * 1000;
      list = list
        .filter((b) => {
          const lastVisit = Math.max(b.lastClickedAt || 0, b.lastVisitedAt || 0);
          return lastVisit > 0 && lastVisit >= cutoff;
        })
        .sort((a, b) => Math.max(b.lastClickedAt || 0, b.lastVisitedAt || 0) - Math.max(a.lastClickedAt || 0, a.lastVisitedAt || 0));
    } else if (activeView === "archive") {
      list = bookmarks.filter((b) => b.isArchived);
    }

    if (activeDomainFilter) list = list.filter((b) => b.domain?.toLowerCase() === activeDomainFilter.toLowerCase());
    if (activeTagFilter) list = list.filter((b) => b.tags?.some((t) => t.name.toLowerCase() === activeTagFilter.toLowerCase()));
    if (activeStatusFilter) list = list.filter((b) => (activeStatusFilter === "dead" ? b.status === "dead" : b.status !== "dead"));

    return list;
  }, [bookmarks, folders, activeFolderId, includeSubfolders, activeView, activeDomainFilter, activeTagFilter, activeStatusFilter, recentDays]);

  React.useEffect(() => {
    if (activeFolderId && folders.length > 0 && !folders.some((f) => f.id === activeFolderId)) {
      setActiveFolderId(null);
      setActiveView("collections");
    }
  }, [activeFolderId, folders]);

  const bootstrapQuery = useBootstrapQuery(Boolean(user));
  React.useEffect(() => {
    const data = bootstrapQuery.data;
    if (user && data?.success) {
      setFolderTree(data.tree as FolderTreeNode[]);
      setFolders(data.folders);
      setBookmarks(data.bookmarks);
      setStats(data.stats);
    }
  }, [user, bootstrapQuery.data]);

  const isTableViewActive =
    !activeDomain &&
    (activeView === "all" ||
      activeView === "collections" ||
      activeView === "favorites" ||
      activeView === "recent" ||
      activeView === "unsorted" ||
      activeView === "archive");

  const paginatedBookmarksQuery = useInfiniteBookmarksQuery(
    {
      folderId: activeFolderId,
      includeSubfolders,
      includeArchived: activeView === "archive" || Boolean(activeFolderId),
      view: activeView === "collections" ? "all" : activeView,
      domain: activeDomainFilter || undefined,
      tag: activeTagFilter || undefined,
      status: activeStatusFilter || undefined,
      search: debouncedGlobalSearch || undefined,
      limit: 50,
    },
    Boolean(user) && isTableViewActive && activeView !== "recent"
  );

  const refreshData = React.useCallback(async () => {
    if (!user) return;
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.folders() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.stats() }),
        bootstrapQuery.refetch(),
      ]);
    } catch (e) {
      clientLog.error("Failed to refresh workspace bootstrap:", e);
    }
  }, [user, queryClient, bootstrapQuery]);

  const prevUserRef = React.useRef(user);
  React.useEffect(() => {
    if (!prevUserRef.current && user) {
      const guestBookmarks = bookmarks.filter((b) => b.id.startsWith("bm_guest_"));
      if (guestBookmarks.length > 0) {
        Promise.all(
          guestBookmarks.map((gb) =>
            bookmarksApi
              .create({
                url: gb.url,
                title: gb.title,
                description: gb.description,
                folderId: gb.folderId && !gb.folderId.startsWith("fld_guest_") ? gb.folderId : null,
                isFavorite: gb.isFavorite,
                isArchived: gb.isArchived,
                tagNames: gb.tags?.map((t) => t.name) || [],
              })
              .catch(() => {})
          )
        ).then(() => refreshData());
      } else {
        refreshData();
      }
    }
    prevUserRef.current = user;
  }, [user, bookmarks, refreshData]);

  React.useEffect(() => {
    const handleSync = () => refreshData();
    window.addEventListener("markly-workspace-updated", handleSync);
    window.addEventListener("markly-recycle-bin-updated", handleSync);
    return () => {
      window.removeEventListener("markly-workspace-updated", handleSync);
      window.removeEventListener("markly-recycle-bin-updated", handleSync);
    };
  }, [refreshData]);

  React.useEffect(() => {
    const handleExecuteSearch = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string; snapshot?: SearchSnapshotPayload }>).detail;
      const query = detail?.query ?? "";
      const snapshot = detail?.snapshot || (detail as SearchSnapshotPayload | undefined);
      handleOpenSearchResults(query, snapshot);
    };
    window.addEventListener("markly-execute-search", handleExecuteSearch);
    return () => window.removeEventListener("markly-execute-search", handleExecuteSearch);
  }, [handleOpenSearchResults]);

  const handleBookmarkAdded = React.useCallback(
    (newBookmark: BookmarkWithDetails) => {
      setBookmarks((prev) => [newBookmark, ...prev]);
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      refreshData();
    },
    [refreshData]
  );

  const handleGlobalPaste = React.useCallback((pastedUrl: string) => {
    setPrefillUrl(pastedUrl);
    setAddModalOpen(true);
  }, []);

  const openAddModal = React.useCallback(
    (folderIdOrUrl?: unknown, urlToPrefill?: unknown) => {
      let cleanFolderId: string | null = null;
      let cleanUrl = "";

      if (typeof folderIdOrUrl === "string") {
        if (
          folderIdOrUrl.startsWith("http://") ||
          folderIdOrUrl.startsWith("https://") ||
          (folderIdOrUrl.includes(".") && !folderIdOrUrl.startsWith("fld_"))
        ) {
          cleanUrl = folderIdOrUrl.trim();
        } else {
          cleanFolderId = folderIdOrUrl;
        }
      }
      if (typeof urlToPrefill === "string") cleanUrl = urlToPrefill.trim();

      setDefaultFolderForAdd(cleanFolderId || activeFolderId || null);
      setPrefillUrl(cleanUrl);
      setAddModalOpen(true);
    },
    [activeFolderId]
  );

  const mutations = useWorkspaceMutations({
    userId: user?.id,
    folders,
    setFolders,
    setFolderTree,
    bookmarks,
    setBookmarks,
    activeFolderId,
    setActiveFolderId,
    setActiveView,
    setPanelCopyFolder,
    refreshData,
  });

  return {
    user,
    folderTree,
    folders,
    setFolders,
    setFolderTree,
    bookmarks,
    setBookmarks,
    stats,
    activeFolderId,
    setActiveFolderId,
    activeView,
    setActiveView,
    activeDomain,
    setActiveDomain,
    includeSubfolders,
    setIncludeSubfolders,
    activeDomainFilter,
    setActiveDomainFilter,
    activeTagFilter,
    setActiveTagFilter,
    activeStatusFilter,
    recentDays,
    setRecentDays,
    sidebarCollapsed,
    toggleSidebarCollapse,
    mainScrollRef,
    globalSearch,
    setGlobalSearch,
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
    setPanelAddFolderParentId,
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
    searchQuery,
    setSearchQuery,
    activeSearchSnapshot,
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
    folderViewMode,
    setFolderViewMode,
    filteredBookmarks,
    paginatedBookmarksQuery,
    refreshData,
    handleOpenSearchResults,
    handleBookmarkAdded,
    handleGlobalPaste,
    openAddModal,
    ...mutations,
  };
}
