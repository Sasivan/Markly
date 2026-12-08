"use client";

import * as React from "react";
import {
  Archive,
  BarChart3,
  Bookmark,
  Compass,
  Folder,
  Globe,
  History,
  Layers,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { Folder as FolderType } from "@/server/db/schema";
import type { WorkspaceView } from "@/components/workspace/workspace-types";
import type { SavedSearchItem, SmartCollectionItem } from "./use-sidebar-state";

export function SidebarNavPage({
  activeView,
  activeFolderId,
  totalBookmarksCount,
  folders,
  savedSearches,
  smartCollections,
  sharedCount,
  onSelectFolder,
  onSelectView,
  onOpenSearch,
  onSelectSavedSearch,
  onDeleteSavedSearch,
}: {
  activeView: WorkspaceView;
  activeFolderId: string | null;
  totalBookmarksCount: number;
  folders: FolderType[];
  savedSearches: SavedSearchItem[];
  smartCollections: SmartCollectionItem[];
  sharedCount: number;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onSelectView: (view: WorkspaceView) => void;
  onOpenSearch?: () => void;
  onSelectSavedSearch: (query: string) => void;
  onDeleteSavedSearch: (e: React.MouseEvent, id: string) => void;
}) {
  const navCls = (view: WorkspaceView, checkFolder = false) =>
    `w-full flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer font-medium text-left transition-colors ${
      activeView === view && (!checkFolder || !activeFolderId)
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
    }`;

  return (
    <div className="flex-1 overflow-y-auto mk-scroll min-h-0 py-2.5 px-2 space-y-0.5 text-xs select-none">
      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("home");
        }}
        className={navCls("home", true)}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Compass className={`h-4 w-4 ${activeView === "home" && !activeFolderId ? "text-primary" : "text-muted-foreground"}`} />
        </div>
        <span className="truncate">Home</span>
      </button>

      <button
        type="button"
        onClick={onOpenSearch}
        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer font-medium text-left transition-colors text-muted-foreground hover:bg-accent/70 hover:text-foreground"
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Search className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Search</span>
        <kbd className="ml-auto text-xs bg-muted border border-border px-1.5 py-0.5 rounded font-mono text-muted-foreground">⌘K</kbd>
      </button>

      {savedSearches.length > 0 && (
        <div className="pt-1 pb-1 space-y-0.5 border-y border-sidebar-border/40 my-1">
          <div className="px-2 py-0.5 text-2xs font-medium text-muted-foreground flex items-center justify-between">
            <span>Saved searches</span>
          </div>
          {savedSearches.map((item) => (
            <div
              key={item.id}
              className="relative group flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg text-xs text-muted-foreground hover:bg-accent/70 hover:text-foreground transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectSavedSearch(item.query)}
                className="flex items-center gap-2 truncate min-w-0 flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  <Bookmark className="h-3.5 w-3.5 text-muted-foreground" />
                </span>
                <span className="truncate">{item.name}</span>
              </button>
              <button
                type="button"
                aria-label={`Remove saved search ${item.name}`}
                onClick={(e) => onDeleteSavedSearch(e, item.id)}
                className="relative z-10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive cursor-pointer transition-opacity"
                title="Remove saved search"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mk-eyebrow px-2 pt-3 pb-1">Library</div>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("all");
        }}
        className={navCls("all", true)}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Globe className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">All sites</span>
        <span className="ml-auto text-xs font-mono text-muted-foreground tabular-nums">{totalBookmarksCount}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("favorites");
        }}
        className={navCls("favorites")}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Star className={`h-4 w-4 ${activeView === "favorites" ? "text-amber-500 fill-amber-500" : "text-muted-foreground"}`} />
        </div>
        <span className="truncate">Favorites</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("recent");
        }}
        className={navCls("recent")}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <History className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Recently visited</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("smart-collections");
        }}
        className={navCls("smart-collections", true)}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Smart collections</span>
        <span className="ml-auto text-xs font-mono text-muted-foreground tabular-nums">{smartCollections.length}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("sessions");
        }}
        className={navCls("sessions", true)}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Layers className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Tab sessions & stash</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("shared");
        }}
        className={navCls("shared")}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Share2 className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Shared</span>
        {sharedCount > 0 && (
          <span className="ml-auto text-xs font-mono text-muted-foreground tabular-nums">{sharedCount}</span>
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("collections");
        }}
        className={navCls("collections", true)}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Folder className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Folder collections</span>
        <span className="ml-auto text-xs font-mono text-muted-foreground tabular-nums">
          {folders.filter((f) => f.id !== "__UNSORTED__" && !f.id.startsWith("fld_unsorted_")).length}
        </span>
      </button>

      <div className="mk-eyebrow px-2 pt-3 pb-1">Intelligence</div>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("visuals");
        }}
        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer font-medium text-left transition-colors ${
          activeView === "visuals" && !activeFolderId
            ? "bg-accent text-accent-foreground font-semibold"
            : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
        }`}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <BarChart3 className="h-4 w-4 text-primary" />
        </div>
        <span className="truncate">Visual builder & charts</span>
        <span className="ml-auto text-3xs font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
          Studio
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("graph");
        }}
        className={navCls("graph", true)}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Layers className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Knowledge graph</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("archive");
        }}
        className={navCls("archive")}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Archive className="h-4 w-4 text-muted-foreground" />
        </div>
        <span className="truncate">Archive</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectFolder(null);
          onSelectView("trash");
        }}
        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer font-medium text-left transition-colors ${
          activeView === "trash"
            ? "bg-accent text-destructive font-medium"
            : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
        }`}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <Trash2 className="h-4 w-4" />
        </div>
        <span className="truncate">Recycle bin</span>
      </button>
    </div>
  );
}
