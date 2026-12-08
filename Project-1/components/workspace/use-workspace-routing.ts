"use client";

import * as React from "react";
import type { BookmarkWithDetails } from "@/server/db/schema";
import { isRestorableView, type WorkspaceView } from "./workspace-types";

interface UseWorkspaceRoutingArgs {
  activeView: WorkspaceView;
  activeFolderId: string | null;
  searchQuery: string;
  globalSearch: string;
  sitePreviewBookmark: BookmarkWithDetails | null;
  bookmarks: BookmarkWithDetails[];
  setActiveView: React.Dispatch<React.SetStateAction<WorkspaceView>>;
  setActiveFolderId: React.Dispatch<React.SetStateAction<string | null>>;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setGlobalSearch: React.Dispatch<React.SetStateAction<string>>;
  setSitePreviewBookmark: React.Dispatch<React.SetStateAction<BookmarkWithDetails | null>>;
  setPrefillUrl: React.Dispatch<React.SetStateAction<string>>;
  setAddModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

interface HistorySnapshot {
  view: WorkspaceView;
  folderId: string | null;
  q: string;
  bookmarkId: string | null;
}

/** Synchronize workspace view, folder, query, and preview bookmark with URL search params & browser history. */
export function useWorkspaceRouting({
  activeView,
  activeFolderId,
  searchQuery,
  globalSearch,
  sitePreviewBookmark,
  bookmarks,
  setActiveView,
  setActiveFolderId,
  setSearchQuery,
  setGlobalSearch,
  setSitePreviewBookmark,
  setPrefillUrl,
  setAddModalOpen,
}: UseWorkspaceRoutingArgs): void {
  const isHydratedRef = React.useRef(false);
  const initialPreviewIdRef = React.useRef<string | null>(null);
  const isNavigatingFromPopRef = React.useRef(false);
  const lastHistoryStateRef = React.useRef<HistorySnapshot>({
    view: "home",
    folderId: null,
    q: "",
    bookmarkId: null,
  });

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
    const urlQuery = params.get("q") || "";
    const urlBookmarkId = params.get("bookmark");
    const sessionView = sessionStorage.getItem("markly_active_view");
    const sessionFolderId = sessionStorage.getItem("markly_active_folder_id");

    const restoredFolderId = urlFolderId || (!urlView ? sessionFolderId : null) || null;
    const restoredView: WorkspaceView = isRestorableView(urlView)
      ? urlView
      : urlQuery
      ? "search"
      : isRestorableView(sessionView)
      ? sessionView
      : "home";

    if (urlQuery) {
      if (restoredView === "search") setSearchQuery(urlQuery);
      else setGlobalSearch(urlQuery);
    }

    if (restoredFolderId) {
      setActiveFolderId(restoredFolderId);
      setActiveView("all");
      lastHistoryStateRef.current = {
        view: "all",
        folderId: restoredFolderId,
        q: urlQuery,
        bookmarkId: urlBookmarkId,
      };
    } else {
      setActiveView(restoredView);
      lastHistoryStateRef.current = {
        view: restoredView,
        folderId: null,
        q: urlQuery,
        bookmarkId: urlBookmarkId,
      };
    }

    if (urlBookmarkId) {
      initialPreviewIdRef.current = urlBookmarkId;
      const found = bookmarks.find((b) => b.id === urlBookmarkId);
      if (found) setSitePreviewBookmark(found);
    }

    isHydratedRef.current = true;
    // Run only once on client mount
  }, []);

  React.useEffect(() => {
    if (!initialPreviewIdRef.current || sitePreviewBookmark) return;
    const found = bookmarks.find((b) => b.id === initialPreviewIdRef.current);
    if (found) {
      setSitePreviewBookmark(found);
      initialPreviewIdRef.current = null;
    }
  }, [bookmarks, sitePreviewBookmark, setSitePreviewBookmark]);

  React.useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view");
      const urlFolderId = params.get("folderId");
      const urlQuery = params.get("q") || "";
      const urlBookmarkId = params.get("bookmark");

      const targetFolderId = urlFolderId || null;
      const targetView: WorkspaceView = isRestorableView(urlView)
        ? urlView
        : urlQuery
        ? "search"
        : "home";

      isNavigatingFromPopRef.current = true;
      setActiveFolderId(targetFolderId);
      setActiveView(targetFolderId ? "all" : targetView);
      if (targetView === "search") {
        setSearchQuery(urlQuery);
        setGlobalSearch("");
      } else {
        setGlobalSearch(urlQuery);
      }
      setSitePreviewBookmark(
        urlBookmarkId ? bookmarks.find((b) => b.id === urlBookmarkId) || null : null
      );

      lastHistoryStateRef.current = {
        view: targetFolderId ? "all" : targetView,
        folderId: targetFolderId,
        q: urlQuery,
        bookmarkId: urlBookmarkId,
      };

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
  }, [
    bookmarks,
    setActiveFolderId,
    setActiveView,
    setGlobalSearch,
    setSearchQuery,
    setSitePreviewBookmark,
  ]);

  React.useEffect(() => {
    if (!isHydratedRef.current || typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      const effectiveQuery = activeView === "search" ? searchQuery : globalSearch;
      const previewId = sitePreviewBookmark?.id || null;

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

      if (effectiveQuery.trim()) {
        url.searchParams.set("q", effectiveQuery.trim());
      } else {
        url.searchParams.delete("q");
      }

      if (previewId) {
        url.searchParams.set("bookmark", previewId);
      } else {
        url.searchParams.delete("bookmark");
      }

      const nextState: HistorySnapshot = {
        view: activeView,
        folderId: activeFolderId,
        q: effectiveQuery.trim(),
        bookmarkId: previewId,
      };

      if (isNavigatingFromPopRef.current) {
        isNavigatingFromPopRef.current = false;
        window.history.replaceState(nextState, "", url.pathname + url.search);
      } else if (
        lastHistoryStateRef.current.view !== nextState.view ||
        lastHistoryStateRef.current.folderId !== nextState.folderId ||
        lastHistoryStateRef.current.bookmarkId !== nextState.bookmarkId
      ) {
        lastHistoryStateRef.current = nextState;
        window.history.pushState(nextState, "", url.pathname + url.search);
      } else if (lastHistoryStateRef.current.q !== nextState.q) {
        lastHistoryStateRef.current = nextState;
        window.history.replaceState(nextState, "", url.pathname + url.search);
      }
    } catch {}
  }, [activeView, activeFolderId, searchQuery, globalSearch, sitePreviewBookmark]);
}
