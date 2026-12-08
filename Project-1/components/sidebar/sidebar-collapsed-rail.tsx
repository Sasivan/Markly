"use client";

import * as React from "react";
import {
  Archive,
  BarChart3,
  Compass,
  Folder,
  FolderTree,
  Globe,
  History,
  Layers,
  LogOut,
  MessageSquarePlus,
  Network,
  PanelLeftOpen,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User,
} from "lucide-react";
import type { WorkspaceView } from "@/components/workspace/workspace-types";

interface CollapsedRailProps {
  activeView: WorkspaceView;
  activeFolderId: string | null;
  sidebarPage: "nav" | "folders";
  isUserAdmin: boolean;
  userEmail?: string | null;
  avatarSrc?: string | null;
  hasUser: boolean;
  onExpand: () => void;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onSelectView: (view: WorkspaceView) => void;
  onOpenSearch?: () => void;
  onOpenFoldersPage: () => void;
  onSignOut: () => void;
}

const RAIL_VIEWS: Array<{
  view: WorkspaceView;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  matchFolderNull?: boolean;
  iconClass?: string;
  destructive?: boolean;
}> = [
  { view: "favorites", title: "Favorites", icon: Star },
  { view: "recent", title: "Recently Visited", icon: History },
  { view: "smart-collections", title: "Smart Collections", icon: Sparkles, matchFolderNull: true },
  { view: "sessions", title: "Tab Sessions & Stash", icon: Layers, matchFolderNull: true },
  { view: "shared", title: "Shared Links & Collections", icon: Share2 },
  { view: "collections", title: "Folder Collections", icon: Folder, matchFolderNull: true },
];

export function SidebarCollapsedRail({
  activeView,
  activeFolderId,
  sidebarPage,
  isUserAdmin,
  userEmail,
  avatarSrc,
  hasUser,
  onExpand,
  onSelectFolder,
  onSelectView,
  onOpenSearch,
  onOpenFoldersPage,
  onSignOut,
}: CollapsedRailProps) {
  const navBtn = (view: WorkspaceView, matchFolderNull = false) =>
    activeView === view && (!matchFolderNull || !activeFolderId)
      ? "bg-accent text-accent-foreground font-medium"
      : "text-muted-foreground hover:bg-secondary hover:text-foreground";

  return (
    <aside className="w-12 flex-shrink-0 flex flex-col border-r border-sidebar-border bg-sidebar-bg h-full overflow-hidden select-none">
      <div className="h-12 border-b border-sidebar-border flex items-center justify-center bg-sidebar-bg flex-shrink-0">
        <button
          type="button"
          onClick={onExpand}
          title="Expand Sidebar (Ctrl+\)"
          className="group h-7 w-7 rounded-md bg-primary hover:bg-primary/90 flex items-center justify-center text-primary-foreground font-semibold text-xs cursor-pointer transition-transform active:scale-95 shadow-surface shrink-0"
        >
          <span className="group-hover:hidden">M</span>
          <PanelLeftOpen className="h-4 w-4 hidden group-hover:block" />
        </button>
      </div>

      <div className="flex-1 py-2 flex flex-col items-center space-y-1.5 px-1 overflow-y-auto">
        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("home");
          }}
          title="Workspace Home"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("home", true)}`}
        >
          <Compass className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          title="Search Bookmarks (⌘K)"
          aria-label="Search bookmarks"
          className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Search className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("all");
          }}
          title="All Sites"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("all", true)}`}
        >
          <Globe className="h-4 w-4" />
        </button>

        {RAIL_VIEWS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => {
                onSelectFolder(null);
                onSelectView(item.view);
              }}
              title={item.title}
              className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn(item.view, item.matchFolderNull)}`}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenFoldersPage}
          title="Open Folder Tree Hierarchy (Page 2)"
          aria-label="Open folder tree hierarchy"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            sidebarPage === "folders"
              ? "bg-accent text-accent-foreground font-medium"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          <FolderTree className="h-4 w-4 text-emerald-500" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("visuals");
          }}
          title="Visuals & Analytics"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("visuals", true)}`}
        >
          <BarChart3 className="h-4 w-4 text-primary" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("graph");
          }}
          title="Interactive Knowledge Graph"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("graph", true)}`}
        >
          <Network className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("archive");
          }}
          title="Archive"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("archive")}`}
        >
          <Archive className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("trash");
          }}
          title="Recycle Bin"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            activeView === "trash"
              ? "bg-accent text-destructive font-medium"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="p-2 border-t border-sidebar-border flex flex-col items-center gap-1.5 justify-center flex-shrink-0 bg-sidebar-bg">
        {isUserAdmin && (
          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("feedback");
              window.dispatchEvent(new CustomEvent("markly-open-admin-feedback"));
            }}
            title="Admin Feedback Moderation Console"
            className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("feedback");
            window.dispatchEvent(new CustomEvent("markly-open-user-feedback"));
          }}
          title="Feedback & Support"
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("feedback", true)}`}
        >
          <MessageSquarePlus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFolder(null);
            onSelectView("profile");
          }}
          title={hasUser ? `Profile (${userEmail})` : "Account Profile"}
          className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${navBtn("profile", true)}`}
        >
          {avatarSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarSrc} alt="Profile" className="h-6 w-6 rounded-full object-cover border border-border" />
          ) : hasUser ? (
            <div className="h-6 w-6 rounded-full bg-primary text-primary-foreground font-medium text-xs flex items-center justify-center">
              {userEmail?.charAt(0).toUpperCase()}
            </div>
          ) : (
            <User className="h-4 w-4 text-muted-foreground" />
          )}
        </button>

        {hasUser && (
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out of Markly"
            aria-label="Sign out of Markly"
            className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </aside>
  );
}
