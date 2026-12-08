  "use client";

import * as React from "react";
import {
  Bookmark as BookmarkIcon,
  Clock,
  FolderTree,
  Globe,
  Activity,
  TrendingUp,
  ArrowLeft,
  Home,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PageHeader,
  PageHeaderContent,
  PageTitle,
  PageDescription,
} from "@/components/ui/page-layout";
import { AppHeader } from "@/components/app-header";
import { AddBookmarkModal } from "@/components/add-bookmark-modal";
import { CommandPalette } from "@/components/command-palette";
import { GlobalPasteListener } from "@/components/global-paste-listener";
import { ImportExportModal } from "@/components/import-export-modal";
import { Sidebar } from "@/components/sidebar/sidebar";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BookmarkTable } from "@/components/table/bookmark-table";
import { WorkspaceHome } from "@/components/home/workspace-home";
import { FolderCollectionsView } from "@/components/collections/folder-collections-view";
import { ChildSubfoldersBar } from "@/components/collections/child-subfolders-bar";
import { FolderPagePanel } from "@/components/folders/folder-page-panel";
import { AddFolderModal } from "@/components/sidebar/add-folder-modal";
import { FolderCustomizeModal } from "@/components/sidebar/folder-customize-modal";
import { DeleteFolderModal } from "@/components/sidebar/delete-folder-modal";
import { MoveFolderModal } from "@/components/sidebar/move-folder-modal";
import { CopyFolderModal } from "@/components/sidebar/copy-folder-modal";
import { EditBookmarkModal } from "@/components/table/edit-bookmark-modal";
import { SitePreviewModal } from "@/components/modals/site-preview-modal";
import { ApiKeyModal } from "@/components/ai/api-key-modal";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { DomainInsightsView } from "@/components/domain/domain-insights-view";
import { LibraryInsightsView } from "@/components/insights/library-insights-view";
import { ProfileView } from "@/components/profile/profile-view";
import { RecycleBinView } from "@/components/trash/recycle-bin-view";
import { FeedbackView } from "@/components/feedback/feedback-view";
import { KeyboardShortcutsModal } from "@/components/modals/keyboard-shortcuts-modal";
import { LibraryCleanupWizard } from "@/components/modals/library-cleanup-wizard";
import { ShareCollectionModal } from "@/components/folders/share-collection-modal";
import { ChromeExtensionModal } from "@/components/modals/chrome-extension-modal";
import { StashTabsModal } from "@/components/modals/stash-tabs-modal";
import { SharedLinksView } from "@/components/shared/shared-links-view";
import { SmartCollectionsView } from "@/components/collections/smart-collections-view";
import { SessionsView } from "@/components/sessions/sessions-view";
import { VisualsPageView } from "@/components/viz/visuals-page-view";
import { SearchResultsView } from "@/components/search/search-results-view";
import { useAuth } from "@/components/auth/auth-context";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import { useQueryClient } from "@tanstack/react-query";
import { bookmarksApi, foldersApi } from "@/lib/api";
import {
  queryKeys,
  useBootstrapQuery,
  useDebouncedValue,
  useInfiniteBookmarksQuery,
} from "@/lib/queries";
import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";

// Fast in-memory tree builder for 0ms optimistic folder updates
function buildTreeFromFolders(allFolders: FolderType[], bookmarksList: BookmarkWithDetails[]): FolderTreeNode[] {
  const countsMap = new Map<string, number>();
  for (const b of bookmarksList) {
    if (b.folderId && !b.isArchived) {
      countsMap.set(b.folderId, (countsMap.get(b.folderId) || 0) + 1);
    }
  }

  const nodeMap = new Map<string, FolderTreeNode>();
  for (const f of allFolders) {
    // Exclude permanent Unsorted system folder from standard tree roots
    if (f.id === "__UNSORTED__" || f.id.startsWith("fld_unsorted_")) {
      continue;
    }
    const parentId = f.parentId ?? (f as any).parent_id ?? null;
    nodeMap.set(f.id, {
      ...f,
      parentId,
      parent_id: parentId,
      children: [],
      bookmarkCount: countsMap.get(f.id) || 0,
      totalDescendantBookmarkCount: countsMap.get(f.id) || 0,
    } as FolderTreeNode);
  }

  const roots: FolderTreeNode[] = [];
  for (const node of nodeMap.values()) {
    const pid = node.parentId ?? (node as any).parent_id;
    if (pid && nodeMap.has(pid)) {
      nodeMap.get(pid)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  function computeDescendants(n: FolderTreeNode): number {
    let total = n.bookmarkCount;
    for (const child of n.children) {
      total += computeDescendants(child);
    }
    n.totalDescendantBookmarkCount = total;
    return total;
  }

  for (const r of roots) {
    computeDescendants(r);
  }

  return roots;
}

interface MarklyWorkspaceProps {
  initialFolderTree: FolderTreeNode[];
  initialFolders: FolderType[];
  initialBookmarks: BookmarkWithDetails[];
  initialStats: {
    totalBookmarks: number;
    totalFolders: number;
    addedThisWeek: number;
    deadLinks: number;
    topDomain: string;
    topDomains: { domain: string; count: number }[];
    tagDistribution: { name: string; color: string; count: number }[];
    timeline: { date: string; count: number }[];
  };
  initialView?: "home" | "all" | "collections" | "favorites" | "recent" | "unsorted" | "archive" | "trash" | "graph" | "insights" | "database" | "profile" | "feedback" | "shared";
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
  initialSidebarCollapsed = false,
}: MarklyWorkspaceProps) {
  const { user, openAuthModal } = useAuth();
  const queryClient = useQueryClient();
  const [guestBannerDismissed, setGuestBannerDismissed] = React.useState(false);
  const [folderTree, setFolderTree] = React.useState<FolderTreeNode[]>(initialFolderTree);
  const [folders, setFolders] = React.useState<FolderType[]>(initialFolders);
  const [bookmarks, setBookmarks] = React.useState<BookmarkWithDetails[]>(initialBookmarks);
  const [stats, setStats] = React.useState(initialStats);

  // Active filter state directly matching SSR state to eliminate home page glimpse on refresh!
  const [activeFolderId, setActiveFolderId] = React.useState<string | null>(initialFolderId);
  const [activeView, setActiveView] = React.useState<"home" | "all" | "collections" | "visuals" | "favorites" | "recent" | "unsorted" | "archive" | "trash" | "graph" | "insights" | "database" | "profile" | "feedback" | "shared" | "smart-collections" | "sessions" | "search">(
    initialFolderId ? "all" : (initialView || "home")
  );
  const [activeDomain, setActiveDomain] = React.useState<string | null>(null);
  const [includeSubfolders, setIncludeSubfolders] = React.useState(true); // Default true: include subfolders for smooth navigation
  const [activeDomainFilter, setActiveDomainFilter] = React.useState<string | null>(null);
  const [activeTagFilter, setActiveTagFilter] = React.useState<string | null>(null);
  const [activeStatusFilter, setActiveStatusFilter] = React.useState<"alive" | "dead" | null>(null);
  const [recentDays, setRecentDays] = React.useState<number>(30);

  // Sidebar collapse state: collapsed by default for all users when opening website
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("markly_sidebar_collapsed");
        if (stored !== null) return stored === "true";
      } catch {}
    }
    return true; // Default collapsed
  });

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem("markly_sidebar_collapsed");
      if (stored !== null) {
        setSidebarCollapsed(stored === "true");
      }
    } catch {}
  }, []);

  const toggleSidebarCollapse = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("markly_sidebar_collapsed", String(next));
        document.cookie = `markly_sidebar_collapsed=${next}; path=/; max-age=2592000; SameSite=Lax`;
      } catch {}
      return next;
    });
  }, []);

  // Main scroll container ref to automatically scroll to top on section/folder open
  const mainScrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [activeView, activeFolderId, activeDomain]);

  // Search state across header and table
  const [globalSearch, setGlobalSearch] = React.useState("");
  const debouncedGlobalSearch = useDebouncedValue(globalSearch, 200);

  // Modals state
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [prefillUrl, setPrefillUrl] = React.useState("");
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);
  const [importExportOpen, setImportExportOpen] = React.useState(false);
  const [apiKeyModalOpen, setApiKeyModalOpen] = React.useState(false);
  const [editingBookmark, setEditingBookmark] = React.useState<BookmarkWithDetails | null>(null);

  // Folder Page Panel modals state
  const [panelAddFolderModalOpen, setPanelAddFolderModalOpen] = React.useState(false);
  const [panelAddFolderParentId, setPanelAddFolderParentId] = React.useState<string | null>(null);
  const [panelCustomizeFolder, setPanelCustomizeFolder] = React.useState<FolderType | null>(null);
  const [panelDeleteFolder, setPanelDeleteFolder] = React.useState<FolderType | null>(null);
  const [panelMoveFolder, setPanelMoveFolder] = React.useState<FolderType | null>(null);
  const [panelCopyFolder, setPanelCopyFolder] = React.useState<FolderType | null>(null);

  // Universal Notion-Style Site Peek / Preview Modal state
  const [sitePreviewBookmark, setSitePreviewBookmark] = React.useState<BookmarkWithDetails | null>(null);

  // Dedicated Search Reference Results Studio with Presets State
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [activeSearchSnapshot, setActiveSearchSnapshot] = React.useState<any>(null);

  const handleOpenSearchResults = React.useCallback((q: string, snapshot?: any) => {
    setSearchQuery(q || "");
    setActiveSearchSnapshot(snapshot || null);
    setActiveView("search" as any);
    setActiveFolderId(null);
    setActiveDomain(null);
    setActiveDomainFilter(null);
    setActiveTagFilter(null);
  }, []);

  // Universal event listener for opening site peeks from anywhere in the application
  React.useEffect(() => {
    const handleOpenPreview = (e: any) => {
      if (e.detail) {
        setSitePreviewBookmark(e.detail);
      }
    };
    window.addEventListener("markly-open-preview", handleOpenPreview as EventListener);
    return () => {
      window.removeEventListener("markly-open-preview", handleOpenPreview as EventListener);
    };
  }, []);

  // Keyboard Shortcuts Cheatsheet modal state
  const [shortcutsModalOpen, setShortcutsModalOpen] = React.useState(false);

  // Share Public Collection modal state
  const [sharingFolder, setSharingFolder] = React.useState<FolderType | null>(null);

  // 6.1: Library Cleanup Wizard modal state
  const [cleanupWizardOpen, setCleanupWizardOpen] = React.useState(false);

  // Chrome Extension modal state (Item 7)
  const [chromeExtensionOpen, setChromeExtensionOpen] = React.useState(false);
  const [stashTabsOpen, setStashTabsOpen] = React.useState(false);

  // Hydration ref to avoid overwriting URL query params on initial mount
  const isHydratedRef = React.useRef(false);

  // Restore view and folder from URL query parameters or sessionStorage on initial load
  React.useEffect(() => {
    if (typeof window !== "undefined") {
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

      const validViews = [
        "home",
        "all",
        "collections",
        "favorites",
        "recent",
        "unsorted",
        "archive",
        "trash",
        "graph",
        "insights",
        "database",
        "profile",
      ];

      const restoredFolderId = urlFolderId || sessionFolderId || null;
      const restoredView =
        urlView && validViews.includes(urlView)
          ? (urlView as any)
          : sessionView && validViews.includes(sessionView)
          ? (sessionView as any)
          : null;

      if (restoredFolderId) {
        setActiveFolderId(restoredFolderId);
        setActiveView("all");
      } else if (restoredView) {
        setActiveView(restoredView);
      }

      isHydratedRef.current = true;
    }
  }, []);

  const isNavigatingFromPopRef = React.useRef(false);
  const lastHistoryStateRef = React.useRef({ view: "home", folderId: null as string | null });

  // Listen for browser / mouse back and forward button clicks
  React.useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view");
      const urlFolderId = params.get("folderId");

      const validViews = [
        "home",
        "all",
        "collections",
        "favorites",
        "recent",
        "unsorted",
        "archive",
        "trash",
        "graph",
        "insights",
        "database",
        "profile",
      ];

      const targetFolderId = urlFolderId || null;
      const targetView = urlView && validViews.includes(urlView) ? (urlView as any) : "home";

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

  // Synchronize active view & folder to sessionStorage and URL query params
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
        if (activeView === "home") {
          url.searchParams.delete("view");
        } else {
          url.searchParams.set("view", activeView);
        }
      }

      if (isNavigatingFromPopRef.current) {
        isNavigatingFromPopRef.current = false;
        window.history.replaceState({ view: activeView, folderId: activeFolderId }, "", url.pathname + url.search);
      } else {
        const changed =
          lastHistoryStateRef.current.view !== activeView ||
          lastHistoryStateRef.current.folderId !== activeFolderId;
        if (changed) {
          lastHistoryStateRef.current = { view: activeView, folderId: activeFolderId };
          window.history.pushState({ view: activeView, folderId: activeFolderId }, "", url.pathname + url.search);
        }
      }
    } catch {}
  }, [activeView, activeFolderId]);

  // Keyboard shortcut state for two-key sequence (G then F / G then A)
  const gPressedRef = React.useRef(false);

  // Global Keyboard Shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if inside input / textarea
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      // N: New Bookmark (only in standard view, not in database view)
      if ((e.key === "n" || e.key === "N") && activeView !== "database") {
        e.preventDefault();
        setPrefillUrl("");
        setAddModalOpen(true);
        return;
      }

      // /: Focus search
      if (e.key === "/" && !e.shiftKey) {
        e.preventDefault();
        const searchInput = (document.getElementById("markly-global-search-input") ||
          document.getElementById("markly-home-search-input") ||
          document.querySelector('input[data-markly-search-input="true"]')) as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        } else {
          setCommandPaletteOpen(true);
        }
        return;
      }

      // ?: Open Keyboard Shortcuts Cheatsheet (works on ? or Shift+/)
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        setShortcutsModalOpen((prev) => !prev);
        return;
      }

      // G key sequence listener
      if (e.key === "g" || e.key === "G") {
        gPressedRef.current = true;
        setTimeout(() => {
          gPressedRef.current = false;
        }, 1200);
        return;
      }

      if (gPressedRef.current) {
        if (e.key === "f" || e.key === "F") {
          e.preventDefault();
          setActiveView("favorites");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "a" || e.key === "A") {
          e.preventDefault();
          setActiveView("all");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "h" || e.key === "H") {
          e.preventDefault();
          setActiveView("home");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          setActiveView("recent");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "u" || e.key === "U") {
          e.preventDefault();
          setActiveView("unsorted");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "c" || e.key === "C") {
          e.preventDefault();
          setActiveView("collections");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "k" || e.key === "K") {
          e.preventDefault();
          setActiveView("graph");
          setActiveFolderId(null);
          gPressedRef.current = false;
        } else if (e.key === "b" || e.key === "B") {
          e.preventDefault();
          setActiveView("trash");
          setActiveFolderId(null);
          gPressedRef.current = false;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Derived in-memory filtered bookmarks for 0ms view navigation without network flicker!
  const filteredBookmarks = React.useMemo(() => {
    let list = bookmarks.filter((b) => !b.isArchived);

    if (activeFolderId) {
      if (includeSubfolders) {
        // Collect all descendant folder IDs
        const getDescendants = (parentId: string): string[] => {
          const children = folders.filter((f) => (f.parentId ?? (f as any).parent_id) === parentId).map((f) => f.id);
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
      // STRICT RECENCY RULE:
      // Only bookmarks that have an actual recorded visit timestamp qualify as "Recently Visited".
      // Exclude any sites with no visit history.
      const visitedOnly = list.filter((b) => {
        const lastVisit = Math.max(b.lastClickedAt || 0, b.lastVisitedAt || 0);
        return lastVisit > 0;
      });

      // Apply boundary filter based on recentDays (1 to 90 days)
      const now = Date.now();
      const cutoff = now - recentDays * 24 * 60 * 60 * 1000;
      const boundedList = visitedOnly.filter(
        (b) => Math.max(b.lastClickedAt || 0, b.lastVisitedAt || 0) >= cutoff
      );

      // Sort strictly by actual visit timestamp descending
      const sorted = [...boundedList].sort((a, b) => {
        const timeA = Math.max(a.lastClickedAt || 0, a.lastVisitedAt || 0);
        const timeB = Math.max(b.lastClickedAt || 0, b.lastVisitedAt || 0);
        return timeB - timeA;
      });

      list = sorted;
    } else if (activeView === "archive") {
      list = bookmarks.filter((b) => b.isArchived);
    }

    if (activeDomainFilter) {
      list = list.filter((b) => b.domain?.toLowerCase() === activeDomainFilter.toLowerCase());
    }

    if (activeTagFilter) {
      list = list.filter((b) => b.tags?.some((t) => t.name.toLowerCase() === activeTagFilter.toLowerCase()));
    }

    if (activeStatusFilter) {
      if (activeStatusFilter === "dead") {
        list = list.filter((b) => b.status === "dead");
      } else {
        list = list.filter((b) => b.status !== "dead");
      }
    }

    return list;
  }, [bookmarks, folders, activeFolderId, includeSubfolders, activeView, activeDomainFilter, activeTagFilter, activeStatusFilter, recentDays]);

  // Safety check: if activeFolderId points to a folder that does not exist in folders list, reset it!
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

  // Refresh data function: single unified React Query invalidation + refetch
  const refreshData = React.useCallback(async () => {
    if (!user) return; // Do not fetch from server in guest mode
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.folders() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.stats() }),
        bootstrapQuery.refetch(),
      ]);
    } catch (e) {
      console.error("Failed to refresh workspace bootstrap:", e);
    }
  }, [user, queryClient, bootstrapQuery]);

  // Sync guest bookmarks to cloud upon login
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
        ).then(() => {
          refreshData();
        });
      } else {
        refreshData();
      }
    }
    prevUserRef.current = user;
  }, [user, bookmarks, refreshData]);

  // Sync all open tabs & views on any CRUD operation
  React.useEffect(() => {
    const handleSync = () => {
      refreshData();
    };
    window.addEventListener("markly-workspace-updated", handleSync);
    window.addEventListener("markly-recycle-bin-updated", handleSync);
    return () => {
      window.removeEventListener("markly-workspace-updated", handleSync);
      window.removeEventListener("markly-recycle-bin-updated", handleSync);
    };
  }, [refreshData]);

  // Execute global search from presets or external triggers
  React.useEffect(() => {
    const handleExecuteSearch = (e: any) => {
      const query = e.detail?.query ?? "";
      const snapshot = e.detail?.snapshot || e.detail;
      handleOpenSearchResults(query, snapshot);
    };
    window.addEventListener("markly-execute-search", handleExecuteSearch);
    return () => window.removeEventListener("markly-execute-search", handleExecuteSearch);
  }, [handleOpenSearchResults]);

  const handleBookmarkAdded = (newBookmark: BookmarkWithDetails) => {
    setBookmarks((prev) => [newBookmark, ...prev]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    }
    refreshData();
  };

  const handleGlobalPaste = (pastedUrl: string) => {
    setPrefillUrl(pastedUrl);
    setAddModalOpen(true);
  };

  const [defaultFolderForAdd, setDefaultFolderForAdd] = React.useState<string | null>(null);
  const [folderViewMode, setFolderViewMode] = React.useState<"table" | "board" | "cards" | "list" | "compact">(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("markly_table_view_mode");
        if (stored && ["table", "board", "cards", "list", "compact"].includes(stored)) {
          return stored as any;
        }
      } catch {}
    }
    return "table";
  });

  const openAddModal = React.useCallback((folderIdOrUrl?: unknown, urlToPrefill?: unknown) => {
    let cleanFolderId: string | null = null;
    let cleanUrl = "";

    if (typeof folderIdOrUrl === "string") {
      if (folderIdOrUrl.startsWith("http://") || folderIdOrUrl.startsWith("https://") || (folderIdOrUrl.includes(".") && !folderIdOrUrl.startsWith("fld_"))) {
        cleanUrl = folderIdOrUrl.trim();
      } else {
        cleanFolderId = folderIdOrUrl;
      }
    }
    if (typeof urlToPrefill === "string") {
      cleanUrl = urlToPrefill.trim();
    }

    setDefaultFolderForAdd(cleanFolderId || activeFolderId || null);
    setPrefillUrl(cleanUrl);
    setAddModalOpen(true);
  }, [activeFolderId]);

  // Real-time Bookmark Visit / Click handler
  const handleBookmarkVisit = React.useCallback(async (bm: BookmarkWithDetails) => {
    const now = Date.now();
    // 1. Instantly update React state so the UI (Recently Visited, Quick Access, Activity) updates and re-sorts in real time without waiting
    setBookmarks((prev) =>
      prev.map((b) =>
        b.id === bm.id
          ? {
              ...b,
              visitCount: (b.visitCount || 0) + 1,
              lastVisitedAt: now,
              lastClickedAt: now,
            }
          : b
      )
    );

    if (!user) return; // Guest mode in-memory only

    // 2. Persist to SQLite and sync to Supabase in the background
    try {
      await bookmarksApi.recordVisit(bm.id);
    } catch (err) {
      console.error("Visit recording error:", err);
    }
  }, [user]);

  // 0ms Optimistic Folder Operations for instant tree & UI updates
  const handleCreateFolderOptimistic = React.useCallback(
    async (name: string, icon: string, color: string, parentId?: string | null) => {
      const cleanParentId = (parentId === "null" || parentId === "" || !parentId) ? null : parentId;
      const folderId = user ? `fld_${Date.now()}_${Math.random().toString(36).substring(2, 7)}` : `fld_guest_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const optimisticFolder: FolderType = {
        id: folderId,
        userId: user?.id || "guest",
        parentId: cleanParentId,
        name: name.trim() || "New Folder",
        icon: icon || "folder",
        color: color || DEFAULT_FOLDER_COLOR,
        position: folders.filter((f) => f.parentId === cleanParentId).length,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      // 1. Instantly update React state in 0ms without disrupting current view
      const updatedFolders = [...folders, optimisticFolder];
      setFolders(updatedFolders);
      setFolderTree(buildTreeFromFolders(updatedFolders, bookmarks));

      // Auto-select newly created folder
      setActiveFolderId(folderId);
      setActiveView("all");

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API in the background with the exact same ID
      try {
        const data = await foldersApi.create({
          id: folderId,
          name: name.trim() || "New Folder",
          parentId: cleanParentId,
          icon: icon || "folder",
          color: color || DEFAULT_FOLDER_COLOR,
        });
        if (data.success && data.folder) {
          const realFolder = data.folder as FolderType;
          setFolders((prev) => prev.map((f) => (f.id === folderId ? realFolder : f)));
        }
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Create folder error:", err);
      }
    },
    [folders, bookmarks, user]
  );

  const handleDeleteFolderOptimistic = React.useCallback(
    async (folderId: string, mode: "move_up" | "delete_all" = "delete_all") => {
      // Find all descendant IDs if delete_all
      const getDescendants = (pId: string): string[] => {
        const kids = folders.filter((f) => f.parentId === pId).map((f) => f.id);
        return [pId, ...kids.flatMap(getDescendants)];
      };
      const toDeleteIds = new Set(getDescendants(folderId));

      // 1. Instantly delete bookmarks inside this folder and descendant folders
      const remainingBookmarks = bookmarks.filter((b) => !b.folderId || !toDeleteIds.has(b.folderId));
      setBookmarks(remainingBookmarks);

      // 2. Instantly update folders list and tree
      const nextFolders = folders.filter((f) => !toDeleteIds.has(f.id));
      setFolders(nextFolders);
      setFolderTree(buildTreeFromFolders(nextFolders, remainingBookmarks));

      if (activeFolderId && toDeleteIds.has(activeFolderId)) {
        setActiveFolderId(null);
        setActiveView("collections");
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete("folderId");
          url.searchParams.set("view", "collections");
          window.history.replaceState({ view: "collections", folderId: null }, "", url.pathname + url.search);
        } catch {}
      }

      if (!user) return; // Guest mode in-memory only

      // 3. Persist deletion in background
      try {
        await foldersApi.remove(folderId, mode);

        // 4. Notify any open views that recycle bin was updated only AFTER server has committed deletion
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Delete folder error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, activeFolderId, user, refreshData]
  );

  const handleRenameFolderOptimistic = React.useCallback(
    async (folderId: string, newName: string) => {
      const updated = folders.map((f) => (f.id === folderId ? { ...f, name: newName, updatedAt: Date.now() } : f));
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));

      if (!user) return; // Guest mode in-memory only

      try {
        await foldersApi.update(folderId, { name: newName });
      } catch (err) {
        console.error("Rename folder error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, user, refreshData]
  );

  const handleCustomizeFolderOptimistic = React.useCallback(
    async (folderId: string, updates: { name: string; icon: string; color: string }) => {
      const updated = folders.map((f) =>
        f.id === folderId ? { ...f, ...updates, updatedAt: Date.now() } : f
      );
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));

      // Global notification so sidebar, header, and analytics tabs adapt immediately
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      window.dispatchEvent(new CustomEvent("markly-icon-changed", { detail: { icon: updates.icon } }));

      try {
        await foldersApi.update(folderId, updates);
      } catch (err) {
        console.error("Customize folder error:", err);
      }
    },
    [folders, bookmarks]
  );

  const handleMoveFolderOptimistic = React.useCallback(
    async (folderId: string, newParentId: string | null) => {
      const updated = folders.map((f) =>
        f.id === folderId
          ? { ...f, parentId: newParentId, parent_id: newParentId, updatedAt: Date.now() }
          : f
      );
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));

      if (!user) return; // Guest mode in-memory only

      try {
        await foldersApi.reorder({
          folderId,
          targetFolderId: newParentId,
          dropPosition: newParentId ? "inside" : "root",
        });
        refreshData();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Move folder error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, user, refreshData]
  );

  const handleCopyFolder = React.useCallback(
    async (folderId: string, targetParentId: string | null, customName?: string) => {
      try {
        const data = await foldersApi.copy(folderId, {
          targetParentId,
          name: customName,
        });
        if (data.success) {
          refreshData();
          setPanelCopyFolder(null);
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
          }
        }
      } catch (err) {
        console.error("Copy folder error:", err);
      }
    },
    [refreshData]
  );

  const handleSaveCollectionOptimistic = React.useCallback(
    async (
      folderId: string,
      updates: { name: string; icon: string; color: string; parentId?: string | null }
    ) => {
      // 1. Optimistically update folders state
      const updated = folders.map((f) =>
        f.id === folderId
          ? {
              ...f,
              name: updates.name,
              icon: updates.icon,
              color: updates.color,
              parentId: updates.parentId !== undefined ? updates.parentId : f.parentId,
              parent_id: updates.parentId !== undefined ? updates.parentId : (f as any).parent_id,
              updatedAt: Date.now(),
            }
          : f
      );
      setFolders(updated);
      setFolderTree(buildTreeFromFolders(updated, bookmarks));

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        const existing = folders.find((f) => f.id === folderId);
        if (updates.parentId !== undefined && updates.parentId !== existing?.parentId) {
          await foldersApi.reorder({
            folderId,
            targetFolderId: updates.parentId,
            dropPosition: updates.parentId ? "inside" : "root",
          });
        }

        await foldersApi.update(folderId, {
          name: updates.name,
          icon: updates.icon,
          color: updates.color,
          parentId: updates.parentId,
        });

        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Save collection error:", err);
        refreshData();
      }
    },
    [folders, bookmarks, user, refreshData]
  );

  const handleDeleteBookmarkOptimistic = React.useCallback(
    async (id: string) => {
      // 1. Immediately drop from state in 0ms (instantly removes from Quick Access, Recently Visited, and Table)
      setBookmarks((prev) => prev.filter((b) => b.id !== id));

      if (!user) return; // Guest mode in-memory only

      // 2. Await delete on server first
      try {
        await bookmarksApi.remove(id);
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });

        // 3. Notify Recycle Bin only AFTER server has committed the deletion
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
        }
      } catch (err) {
        console.error("Delete bookmark error:", err);
        // Roll back on network failure
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleToggleFavoriteOptimistic = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      const nextFav = !bm.isFavorite;
      // 1. Instantly update React state in 0ms across all pages
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bm.id ? { ...b, isFavorite: nextFav } : b))
      );

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        await bookmarksApi.update(bm.id, { isFavorite: nextFav });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      } catch (e) {
        console.error("Toggle favorite error:", e);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleToggleArchiveOptimistic = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      const nextArchive = !bm.isArchived;
      // 1. Instantly update React state in 0ms across all pages
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bm.id ? { ...b, isArchived: nextArchive } : b))
      );

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        await bookmarksApi.update(bm.id, { isArchived: nextArchive });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      } catch (e) {
        console.error("Toggle archive error:", e);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleMoveBookmarkOptimistic = React.useCallback(
    async (bookmarkId: string, folderId: string | null) => {
      // 1. Instantly update React state in 0ms across all pages
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bookmarkId ? { ...b, folderId } : b))
      );

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        await bookmarksApi.update(bookmarkId, { folderId });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      } catch (e) {
        console.error("Move bookmark error:", e);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleBulkDeleteBookmarksOptimistic = React.useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      // 1. Immediately drop from state in 0ms
      setBookmarks((prev) => prev.filter((b) => !idSet.has(b.id)));

      if (!user) return; // Guest mode in-memory only

      // 2. Await bulk delete on server first
      try {
        await bookmarksApi.bulkAction({ action: "delete", ids });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });

        // 3. Notify Recycle Bin only AFTER server has committed the deletion
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-recycle-bin-updated"));
        }
      } catch (err) {
        console.error("Bulk delete error:", err);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleBulkMoveBookmarksOptimistic = React.useCallback(
    async (ids: string[], folderId: string | null) => {
      const idSet = new Set(ids);
      // 1. Instantly update React state in 0ms
      setBookmarks((prev) =>
        prev.map((b) => (idSet.has(b.id) ? { ...b, folderId } : b))
      );

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        await bookmarksApi.bulkAction({ action: "move", ids, folderId });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Bulk move error:", err);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleBulkFavoriteBookmarksOptimistic = React.useCallback(
    async (ids: string[], isFavorite: boolean) => {
      const idSet = new Set(ids);
      // 1. Instantly update React state in 0ms
      setBookmarks((prev) =>
        prev.map((b) => (idSet.has(b.id) ? { ...b, isFavorite } : b))
      );

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        await bookmarksApi.bulkAction({ action: "favorite", ids, isFavorite });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Bulk favorite error:", err);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  const handleBulkArchiveBookmarksOptimistic = React.useCallback(
    async (ids: string[], isArchived: boolean) => {
      const idSet = new Set(ids);
      // 1. Instantly update React state in 0ms
      setBookmarks((prev) =>
        prev.map((b) => (idSet.has(b.id) ? { ...b, isArchived } : b))
      );

      if (!user) return; // Guest mode in-memory only

      // 2. Persist to API
      try {
        await bookmarksApi.bulkAction({ action: "archive", ids, isArchived });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
      } catch (err) {
        console.error("Bulk archive error:", err);
        refreshData();
      }
    },
    [user, queryClient, refreshData]
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground font-sans">
      {/* Global paste listener */}
      <GlobalPasteListener onUrlPasted={handleGlobalPaste} />

      {/* Cmd+K Command Palette */}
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

      {/* Add Bookmark Modal */}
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

      {/* Import / Export & Health Check Modal */}
      <ImportExportModal
        open={importExportOpen}
        onOpenChange={setImportExportOpen}
        onRefreshData={refreshData}
        onOpenSearch={() => setCommandPaletteOpen(true)}
      />

      {/* Gemini AI API Key Settings Modal */}
      <ApiKeyModal
        open={apiKeyModalOpen}
        onOpenChange={setApiKeyModalOpen}
      />

      {/* Edit Bookmark Modal (for Homepage Organization and Direct Edit) */}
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

      {/* Folder Page Panel Modals */}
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

      {/* Copy Folder Modal for Folder Page Panel & Collections */}
      <CopyFolderModal
        folder={panelCopyFolder}
        isOpen={Boolean(panelCopyFolder)}
        onClose={() => setPanelCopyFolder(null)}
        folders={folders}
        folderTree={folderTree}
        onCopyFolder={handleCopyFolder}
      />

      {/* Universal Notion-Style Site Peek / Preview Modal */}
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

      {/* Keyboard Shortcuts & Vim Cheatsheet Modal */}
      <KeyboardShortcutsModal
        open={shortcutsModalOpen}
        onOpenChange={setShortcutsModalOpen}
      />

      {/* Keyboard Shortcuts & Vim Cheatsheet Modal */}
      <KeyboardShortcutsModal
        open={shortcutsModalOpen}
        onOpenChange={setShortcutsModalOpen}
      />

      {/* Share Public Collection Modal */}
      <ShareCollectionModal
        folder={sharingFolder}
        bookmarks={bookmarks}
        open={Boolean(sharingFolder)}
        onOpenChange={(open) => !open && setSharingFolder(null)}
      />

      {/* 6.1: Library Cleanup Wizard Modal */}
      <LibraryCleanupWizard
        open={cleanupWizardOpen}
        onOpenChange={setCleanupWizardOpen}
        bookmarks={bookmarks}
        folders={folders}
        onRefreshData={refreshData}
      />

      {/* Chrome Browser Extension Modal (Item 7) */}
      <ChromeExtensionModal
        open={chromeExtensionOpen}
        onOpenChange={setChromeExtensionOpen}
      />

      {/* Stash Open Tabs Session Modal (Feature 2.1) */}
      <StashTabsModal
        isOpen={stashTabsOpen}
        onClose={() => setStashTabsOpen(false)}
        onSuccess={refreshData}
      />

      {/* Sidebar with recursive folder tree & drag-and-drop */}
      <Sidebar
        folderTree={folderTree}
        folders={folders}
        activeFolderId={activeFolderId}
        activeView={activeView}
        totalBookmarksCount={stats.totalBookmarks}
        unsortedCount={bookmarks.filter((b) => !b.isArchived && !b.folderId).length}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        onCreateFolder={handleCreateFolderOptimistic}
        onDeleteFolder={handleDeleteFolderOptimistic}
        onRenameFolder={handleRenameFolderOptimistic}
        onCustomizeFolder={handleCustomizeFolderOptimistic}
        onShareFolder={(f) => setSharingFolder(f as FolderType)}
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
        onRefreshData={refreshData}
        onOpenSearch={() => setCommandPaletteOpen(true)}
        onOpenAddBookmarkToFolder={(fId) => openAddModal(fId)}
      />

      {/* Main Content Area */}
      <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Outside Panel Sidebar Collapse / Expand Toggle Button */}
        <button
          type="button"
          onClick={toggleSidebarCollapse}
          className="absolute -left-3 top-16 z-30 h-6 w-6 rounded-full border border-border bg-card hover:border-border-strong hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center shadow-surface transition-colors cursor-pointer"
          title={sidebarCollapsed ? "Expand sidebar panel (Ctrl+B)" : "Collapse sidebar panel (Ctrl+B)"}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Top Header without search bar (available in left panel) */}
        <AppHeader
          isSidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebarCollapse}
          onOpenAddModal={() => openAddModal()}
          onOpenImportExport={() => setImportExportOpen(true)}
          onOpenChromeExtension={() => setChromeExtensionOpen(true)}
          onOpenStashTabs={() => setStashTabsOpen(true)}
          onOpenSearch={() => setCommandPaletteOpen(true)}
          onOpenSearchResults={handleOpenSearchResults}
          onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
          onOpenShortcuts={() => setShortcutsModalOpen(true)}
          onOpenProfile={() => {
            setActiveView("profile");
            setActiveFolderId(null);
            setActiveDomain(null);
            setActiveDomainFilter(null);
            setActiveTagFilter(null);
          }}
          onNavigateHome={() => {
            setActiveView("home");
            setActiveFolderId(null);
            setActiveDomain(null);
            setActiveDomainFilter(null);
            setActiveTagFilter(null);
          }}
          activeView={activeView}
          activeFolder={activeFolderId ? folders.find((f) => f.id === activeFolderId) || null : null}
        />

        {/* Breadcrumb Navigation Trail (Shown for workspace browsing, hidden for full-page profile, recycle bin, and feedback) */}
        {activeView !== "profile" && activeView !== "trash" && activeView !== "feedback" && (
          <Breadcrumbs
            activeFolderId={activeFolderId}
            activeView={activeView}
            folders={folders}
            includeSubfolders={includeSubfolders}
            onToggleIncludeSubfolders={setIncludeSubfolders}
            onSelectFolder={(id) => {
              setActiveFolderId(id);
              setActiveDomainFilter(null);
              setActiveTagFilter(null);
            }}
            onSelectView={(view) => {
              setActiveView(view);
              setActiveFolderId(null);
              setActiveDomainFilter(null);
              setActiveTagFilter(null);
            }}
            totalBookmarksCount={filteredBookmarks.length}
            onOpenSearch={() => setCommandPaletteOpen(true)}
            onShareFolder={(f) => setSharingFolder(f)}
          />
        )}

        {/* Dashboard, Home, Graph & Table Zone */}
        <div
          ref={mainScrollRef}
          className={`flex-1 min-h-0 ${
            activeView === "trash"
              ? "overflow-hidden p-0"
              : activeView === "graph"
              ? "flex flex-col h-full overflow-hidden px-4 py-4 sm:px-6 sm:py-5"
              : "overflow-y-auto mk-scroll px-4 py-4 sm:px-6 sm:py-5 lg:px-8"
          }`}
        >
          {activeDomain ? (
            /* Dedicated Level 3: Website / Domain Insights Page */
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
          ) : activeView === "graph" && !activeFolderId ? (
            /* Dedicated Obsidian Knowledge Graph View (Global) */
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
              </div>
            </div>
          ) : activeView === "insights" && !activeFolderId ? (
            /* Dedicated Library Insights & Analytics Hub */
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
          ) : activeView === "profile" ? (
            /* Dedicated User Profile & Account Connections View */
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
          ) : activeView === "home" && !activeFolderId ? (
            /* Dedicated Modern Workspace Homepage */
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
          ) : activeView === "collections" && !activeFolderId ? (
            /* Dedicated Folder Collections Directory */
            <FolderCollectionsView
              folders={folders}
              folderTree={folderTree}
              onNavigateHome={() => {
                setActiveView("home");
                setActiveFolderId(null);
              }}
              onSelectFolder={(id, isParent) => {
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
          ) : activeView === "visuals" && !activeFolderId ? (
            /* Dedicated Visuals & Analytics Page View */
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
          ) : activeView === "trash" && !activeFolderId ? (
            /* Dedicated PC-Style Recycle Bin View */
            <RecycleBinView
              onRefreshWorkspace={refreshData}
              onNavigateView={(view) => {
                setActiveView(view);
                setActiveFolderId(null);
              }}
            />
          ) : activeView === "feedback" && !activeFolderId ? (
            /* Dedicated Feedback & Support View */
            <FeedbackView
              onNavigateHome={() => {
                setActiveView("home");
                setActiveFolderId(null);
              }}
            />
          ) : activeView === "shared" && !activeFolderId ? (
            /* Dedicated Shared Links & Collections View */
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
          ) : activeView === "smart-collections" && !activeFolderId ? (
            /* Dedicated Smart Collections View */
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
              onSelectView={(v) => {
                setActiveView(v);
              }}
            />
          ) : activeView === "sessions" && !activeFolderId ? (
            /* Dedicated Tab Sessions & Stash View */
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
          ) : activeView === "search" ? (
            /* Dedicated Search Reference Results Studio with Presets */
            <SearchResultsView
              query={searchQuery}
              onQueryChange={(q) => setSearchQuery(q)}
              bookmarks={bookmarks}
              folders={folders}
              initialSnapshot={activeSearchSnapshot}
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
          ) : (
            <>
              {/* Dedicated Folder Page Options & Navigation Panel */}
              {activeFolderId && (() => {
                const cur = folders.find((f) => f.id === activeFolderId);
                if (!cur) return null;

                const childFolders = folders.filter((f) => (f.parentId ?? (f as any).parent_id) === activeFolderId);
                const directBookmarksCount = bookmarks.filter((b) => !b.isArchived && b.folderId === activeFolderId).length;

                const getDescendants = (parentId: string): string[] => {
                  const kids = folders.filter((f) => (f.parentId ?? (f as any).parent_id) === parentId).map((f) => f.id);
                  return [parentId, ...kids.flatMap(getDescendants)];
                };
                const descendantIds = new Set(getDescendants(activeFolderId));
                const totalDescendantBookmarksCount = bookmarks.filter((b) => !b.isArchived && b.folderId && descendantIds.has(b.folderId)).length;

                const bookmarksCountMap = bookmarks.reduce<Record<string, number>>((acc, bm) => {
                  if (bm.folderId) acc[bm.folderId] = (acc[bm.folderId] || 0) + 1;
                  return acc;
                }, {});

                return (
                  <FolderPagePanel
                    currentFolder={cur}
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
              })()}

              {/* Stats KPI Cards (only shown on general views to avoid clutter inside folders) */}
              {!activeFolderId && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Total Bookmarks</span>
                      <BookmarkIcon className="h-3.5 w-3.5" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tracking-[-0.02em]">{stats.totalBookmarks}</span>
                      <span className="text-3xs text-emerald-600 font-medium">live sync</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Folders</span>
                      <FolderTree className="h-3.5 w-3.5" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tracking-[-0.02em]">{stats.totalFolders}</span>
                      <span className="text-3xs text-muted-foreground">nested tree</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Added This Week</span>
                      <Clock className="h-3.5 w-3.5" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tracking-[-0.02em]">{stats.addedThisWeek}</span>
                      <span className="text-3xs text-muted-foreground">activity</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Top Domain</span>
                      <Globe className="h-3.5 w-3.5" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-1 truncate">
                      <span className="text-sm font-semibold truncate">{stats.topDomain}</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Link Health</span>
                      <Activity className="h-3.5 w-3.5" />
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                        {Math.round(((stats.totalBookmarks - stats.deadLinks) / Math.max(stats.totalBookmarks, 1)) * 100)}%
                      </span>
                      <span className="text-3xs text-muted-foreground">{stats.deadLinks} dead link</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Recently Visited Standardized Dashboard Box (Item 5) */}
              {activeView === "recent" && !activeFolderId && (
                <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden mk-fade-in space-y-0">
                  {/* Header Bar with Filled Threshold Box Styling */}
                  <div className="p-5 border-b border-border bg-card/90">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary shrink-0">
                          <Clock className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-sm font-semibold text-foreground">Recently Visited Sites</h2>
                            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold border border-primary/20">
                              {filteredBookmarks.length} {filteredBookmarks.length === 1 ? "site" : "sites"}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Tracked strictly by verified user clicks and visit timestamps. Unvisited links are excluded.
                          </p>
                        </div>
                      </div>

                      {/* Interactive Recency Threshold Controls */}
                      <div className="flex flex-wrap items-center gap-3 bg-secondary/60 p-2.5 rounded-xl border border-border">
                        <div className="flex items-center gap-2 text-xs font-medium">
                          <span className="text-muted-foreground">Threshold:</span>
                          <span className="font-mono font-semibold text-primary px-2 py-0.5 rounded bg-background border border-border/80">
                            {recentDays === 1 ? "1 Day (24h)" : `${recentDays} Days`}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={1}
                            max={90}
                            step={1}
                            value={recentDays}
                            onChange={(e) => setRecentDays(Number(e.target.value))}
                            className="w-28 sm:w-36 h-1.5 bg-background rounded-lg appearance-none cursor-pointer accent-primary border border-border"
                            aria-label="Adjust Recency Window"
                          />
                          <div className="flex items-center gap-1">
                            {[
                              { label: "1D", val: 1 },
                              { label: "7D", val: 7 },
                              { label: "14D", val: 14 },
                              { label: "30D", val: 30 },
                              { label: "60D", val: 60 },
                              { label: "90D", val: 90 },
                            ].map((p) => (
                              <button
                                key={p.val}
                                type="button"
                                onClick={() => setRecentDays(p.val)}
                                className={`px-2 py-0.5 rounded text-2xs font-mono font-semibold transition-colors cursor-pointer ${
                                  recentDays === p.val
                                    ? "bg-primary text-primary-foreground shadow-surface"
                                    : "bg-background text-muted-foreground hover:text-foreground border border-border/60"
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Filled Space-Taking Metrics Row */}
                  <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/20">
                    <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
                      <div className="flex items-center justify-between text-2xs text-muted-foreground">
                        <span>Active in window</span>
                        <Clock className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="text-xl font-semibold font-mono text-foreground">{filteredBookmarks.length}</div>
                      <div className="text-3xs text-muted-foreground">Sites clicked in past {recentDays}d</div>
                      <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden mt-1">
                        <div
                          className="bg-primary h-full rounded-full transition-[width,background-color]"
                          style={{
                            width: `${Math.min(100, Math.round((filteredBookmarks.length / Math.max(bookmarks.length, 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
                      <div className="flex items-center justify-between text-2xs text-muted-foreground">
                        <span>Library coverage</span>
                        <Activity className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="text-xl font-semibold font-mono text-primary">
                        {bookmarks.length > 0 ? Math.round((filteredBookmarks.length / bookmarks.length) * 100) : 0}%
                      </div>
                      <div className="text-3xs text-muted-foreground">Of total {bookmarks.length} bookmarks</div>
                      <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden mt-1">
                        <div
                          className="bg-primary h-full rounded-full transition-[width,background-color]"
                          style={{
                            width: `${Math.min(100, bookmarks.length > 0 ? Math.round((filteredBookmarks.length / bookmarks.length) * 100) : 0)}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
                      <div className="flex items-center justify-between text-2xs text-muted-foreground">
                        <span>Total clicks logged</span>
                        <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                      </div>
                      <div className="text-xl font-semibold font-mono text-emerald-500">
                        {filteredBookmarks.reduce((acc, b) => acc + (b.visitCount || 0), 0)}
                      </div>
                      <div className="text-3xs text-muted-foreground">Verified visits in window</div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
                      <div className="flex items-center justify-between text-2xs text-muted-foreground">
                        <span>Most active domain</span>
                        <Globe className="h-3.5 w-3.5 text-amber-500" />
                      </div>
                      <div className="text-sm font-semibold font-mono text-foreground truncate">
                        {(() => {
                          const map = new Map<string, number>();
                          for (const b of filteredBookmarks) {
                            if (b.domain) map.set(b.domain, (map.get(b.domain) || 0) + (b.visitCount || 1));
                          }
                          const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
                          return sorted[0]?.[0] || "None yet";
                        })()}
                      </div>
                      <div className="text-3xs text-muted-foreground">Highest frequency site</div>
                    </div>
                  </div>
                </div>
              )}

              {/* TanStack Table Section (Bottom Zone) */}
              <BookmarkTable
                data={
                  user && activeView !== "recent" && paginatedBookmarksQuery.data?.pages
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
                hasMore={Boolean(user && activeView !== "recent" && paginatedBookmarksQuery.hasNextPage)}
                isLoadingMore={Boolean(paginatedBookmarksQuery.isFetchingNextPage)}
                totalCount={
                  user && activeView !== "recent"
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
          )}
        </div>
      </main>
    </div>
  );
}
