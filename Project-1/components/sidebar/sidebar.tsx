"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, LogOut, MessageSquarePlus, PanelLeftClose, ShieldCheck, User } from "lucide-react";
import { CreateSmartCollectionModal } from "@/components/modals/create-smart-collection-modal";
import { useAuth } from "@/components/auth/auth-context";
import { DeleteFolderModal } from "./delete-folder-modal";
import { FolderCustomizeModal } from "./folder-customize-modal";
import { AddFolderModal } from "./add-folder-modal";
import { MoveFolderModal } from "./move-folder-modal";
import { CopyFolderModal } from "./copy-folder-modal";
import { SidebarCollapsedRail } from "./sidebar-collapsed-rail";
import { SidebarNavPage } from "./sidebar-nav-page";
import { SidebarFolderPage } from "./sidebar-folder-page";
import { useSidebarState } from "./use-sidebar-state";
import type { WorkspaceView } from "@/components/workspace/workspace-types";
import type { Folder as FolderType, FolderTreeNode } from "@/server/db/schema";

interface SidebarProps {
  folderTree: FolderTreeNode[];
  folders: FolderType[];
  activeFolderId: string | null;
  activeView: WorkspaceView;
  totalBookmarksCount: number;
  unsortedCount?: number;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onSelectView: (view: WorkspaceView) => void;
  onRefreshData: () => void;
  onOpenSearch?: () => void;
  onOpenAddBookmarkToFolder?: (folderId: string) => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onCreateFolder?: (name: string, icon: string, color: string, parentId?: string | null) => Promise<void>;
  onDeleteFolder?: (folderId: string, mode: "move_up" | "delete_all") => Promise<void>;
  onRenameFolder?: (folderId: string, newName: string) => Promise<void>;
  onCustomizeFolder?: (folderId: string, updates: { name: string; icon: string; color: string }) => Promise<void>;
  onShareFolder?: (folder: FolderType | FolderTreeNode) => void;
}

export function Sidebar(props: SidebarProps) {
  const {
    folderTree,
    folders,
    activeFolderId,
    activeView,
    totalBookmarksCount,
    unsortedCount,
    onSelectFolder,
    onSelectView,
    onRefreshData,
    onOpenSearch,
    onOpenAddBookmarkToFolder,
    isCollapsed: controlledCollapsed,
    onToggleCollapse,
    onCreateFolder,
    onDeleteFolder,
    onRenameFolder,
    onCustomizeFolder,
    onShareFolder,
  } = props;

  const { user, signOut, isAdmin } = useAuth();
  const isUserAdmin = Boolean(user && isAdmin);

  const state = useSidebarState({
    folderTree,
    folders,
    activeFolderId,
    activeView,
    controlledCollapsed,
    onToggleCollapse,
    onSelectFolder,
    onSelectView,
    onRefreshData,
    onCreateFolder,
    onDeleteFolder,
    onRenameFolder,
    onCustomizeFolder,
  });

  const parentFolderForModal = state.addFolderParentId ? folders.find((f) => f.id === state.addFolderParentId) : null;

  if (state.collapsed) {
    return (
      <SidebarCollapsedRail
        activeView={activeView}
        activeFolderId={activeFolderId}
        sidebarPage={state.sidebarPage}
        isUserAdmin={isUserAdmin}
        userEmail={user?.email}
        avatarSrc={state.customAvatar || user?.user_metadata?.avatar_url}
        hasUser={Boolean(user)}
        onExpand={() => state.setCollapsed(false)}
        onSelectFolder={onSelectFolder}
        onSelectView={onSelectView}
        onOpenSearch={onOpenSearch}
        onOpenFoldersPage={() => {
          state.setSidebarPage("folders");
          state.setCollapsed(false);
        }}
        onSignOut={signOut}
      />
    );
  }

  return (
    <>
      <AddFolderModal
        parentId={state.addFolderParentId}
        parentFolder={parentFolderForModal}
        open={state.addFolderModalOpen}
        onOpenChange={state.setAddFolderModalOpen}
        onConfirm={state.handleConfirmCreateFolder}
      />
      <DeleteFolderModal
        folder={state.deleteTarget}
        open={Boolean(state.deleteTarget)}
        onOpenChange={(open) => !open && state.setDeleteTarget(null)}
        onConfirmDelete={state.handleConfirmDelete}
      />
      <FolderCustomizeModal
        folder={state.customizeFolder}
        open={Boolean(state.customizeFolder)}
        onOpenChange={(open) => !open && state.setCustomizeFolder(null)}
        onSave={state.handleCustomizeSave}
      />
      <MoveFolderModal
        folder={state.moveTarget}
        isOpen={Boolean(state.moveTarget)}
        onClose={() => state.setMoveTarget(null)}
        folders={folders}
        folderTree={folderTree}
        onMoveFolder={state.handleMoveFolder}
      />
      <CopyFolderModal
        folder={state.copyTarget}
        isOpen={Boolean(state.copyTarget)}
        onClose={() => state.setCopyTarget(null)}
        folders={folders}
        folderTree={folderTree}
        onCopyFolder={state.handleCopyFolder}
      />
      <CreateSmartCollectionModal
        isOpen={state.createSmartCollectionOpen}
        onClose={() => state.setCreateSmartCollectionOpen(false)}
        onCreated={state.fetchSmartCollections}
      />

      {state.isPhone && (
        <div aria-hidden="true" onClick={() => state.setCollapsed(true)} className="fixed inset-0 z-sidebar bg-foreground/25" />
      )}

      <aside
        style={{ width: state.isPhone ? Math.min(state.sidebarWidth, 320) : `${state.sidebarWidth}px` }}
        aria-label="Workspace sidebar"
        className={`${
          state.isPhone ? "fixed inset-y-0 left-0 z-overlay shadow-overlay" : "relative"
        } flex-shrink-0 flex flex-col border-r border-sidebar-border bg-sidebar-bg h-full overflow-hidden select-none text-foreground`}
      >
        <div className="h-12 border-b border-sidebar-border flex items-center justify-between gap-2 px-3 bg-sidebar-bg flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("home");
            }}
            title="Markly - Go to Workspace Home"
            className="flex items-center gap-2 min-w-0 cursor-pointer hover:opacity-85 transition-opacity text-left group"
          >
            <div className="h-7 w-7 rounded-md bg-primary flex items-center justify-center text-primary-foreground font-semibold text-xs shrink-0 shadow-surface transition-colors">
              M
            </div>
            <span className="font-semibold text-sm text-foreground tracking-[-0.015em] truncate transition-colors">Markly</span>
          </button>

          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            <div className="flex items-center gap-0.5 bg-secondary/80 p-0.5 rounded-md border border-border/60">
              <button
                type="button"
                onClick={() => state.setSidebarPage("nav")}
                disabled={state.sidebarPage === "nav"}
                title="Page 1: Navigation & Views"
                className={`h-5 w-5 rounded flex items-center justify-center cursor-pointer transition-colors ${
                  state.sidebarPage === "nav"
                    ? "bg-card text-foreground font-semibold shadow-surface"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => state.setSidebarPage("folders")}
                disabled={state.sidebarPage === "folders"}
                title="Page 2: Folder Tree Hierarchy"
                className={`h-5 w-5 rounded flex items-center justify-center cursor-pointer transition-colors ${
                  state.sidebarPage === "folders"
                    ? "bg-card text-foreground font-semibold shadow-surface"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => state.setCollapsed(true)}
              title="Collapse sidebar (Ctrl+\)"
              aria-label="Collapse sidebar"
              className="h-7 w-7 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/70 flex items-center justify-center cursor-pointer transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {state.sidebarPage === "nav" && (
          <SidebarNavPage
            activeView={activeView}
            activeFolderId={activeFolderId}
            totalBookmarksCount={totalBookmarksCount}
            folders={folders}
            savedSearches={state.savedSearches}
            smartCollections={state.smartCollections}
            sharedCount={state.sharedCount}
            onSelectFolder={onSelectFolder}
            onSelectView={onSelectView}
            onOpenSearch={onOpenSearch}
            onSelectSavedSearch={state.handleSelectSavedSearch}
            onDeleteSavedSearch={state.handleDeleteSavedSearch}
          />
        )}

        {state.sidebarPage === "folders" && (
          <SidebarFolderPage
            folders={folders}
            filteredFolderTree={state.filteredFolderTree}
            activeFolderId={activeFolderId}
            activeView={activeView}
            unsortedCount={unsortedCount}
            isAllFoldersExpanded={state.isAllFoldersExpanded}
            globalForceExpanded={state.globalForceExpanded}
            folderFilterQuery={state.folderFilterQuery}
            isRootDragOver={state.isRootDragOver}
            onFilterChange={state.setFolderFilterQuery}
            onToggleAllFolders={state.handleToggleAllFolders}
            onNewRootFolder={() => {
              state.setAddFolderParentId(null);
              state.setAddFolderModalOpen(true);
            }}
            onNewSubfolder={(parentId) => {
              state.setAddFolderParentId(parentId);
              state.setAddFolderModalOpen(true);
            }}
            onSelectFolder={onSelectFolder}
            onSelectView={onSelectView}
            onAddBookmarkToFolder={onOpenAddBookmarkToFolder}
            onRenameFolder={state.handleRenameFolder}
            onCustomizeFolder={state.setCustomizeFolder}
            onDuplicateFolder={state.handleDuplicateFolder}
            onDeleteFolder={state.setDeleteTarget}
            onMoveFolder={state.setMoveTarget}
            onCopyFolder={state.setCopyTarget}
            onShareFolder={onShareFolder}
            onDropFolder={state.handleDropFolder}
            onRootDragOver={state.handleRootDragOver}
            onRootDragLeave={state.handleRootDragLeave}
            onRootDrop={state.handleRootDrop}
          />
        )}

        {isUserAdmin && (
          <div className="px-3 pt-1.5 pb-0.5 border-t border-sidebar-border/60 bg-sidebar-bg flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                onSelectFolder(null);
                onSelectView("feedback");
                window.dispatchEvent(new CustomEvent("markly-open-admin-feedback"));
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20"
            >
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="truncate">Admin moderation</span>
              <span className="ml-auto text-3xs font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold">
                Admin
              </span>
            </button>
          </div>
        )}

        <div className={`px-3 py-1.5 ${isUserAdmin ? "pt-1" : "border-t border-sidebar-border/60"} bg-sidebar-bg flex-shrink-0`}>
          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("feedback");
              window.dispatchEvent(new CustomEvent("markly-open-user-feedback"));
            }}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              activeView === "feedback" && !activeFolderId
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
            }`}
          >
            <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
              <MessageSquarePlus className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="truncate">Feedback & support</span>
          </button>
        </div>

        <div className="p-2.5 border-t border-sidebar-border flex items-center justify-between text-xs text-muted-foreground flex-shrink-0 bg-sidebar-bg">
          {user ? (
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => onSelectView("profile")}
                title="View Profile & Settings"
                className="flex items-center gap-2 truncate cursor-pointer hover:opacity-80 transition-opacity text-left min-w-0 flex-1 mr-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    state.customAvatar ||
                    user.user_metadata?.avatar_url ||
                    user.user_metadata?.picture ||
                    `https://api.dicebear.com/7.x/bottts/svg?seed=${user.email || user.id}`
                  }
                  alt={user.email || "User"}
                  className="h-7 w-7 rounded-full object-cover bg-primary text-primary-foreground font-medium flex-shrink-0 border border-border"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${user.email || "User"}`;
                  }}
                />
                <div className="truncate">
                  <div className="text-xs font-medium text-foreground truncate">
                    {user.user_metadata?.display_name || user.email?.split("@")[0]}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>Synced</span>
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={signOut}
                title="Sign out of Markly"
                aria-label="Sign out of Markly"
                className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer transition-colors flex-shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSelectFolder(null);
                onSelectView("profile");
              }}
              title="View Account Profile"
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-card border border-border text-foreground font-medium cursor-pointer hover:bg-secondary transition-colors"
            >
              <div className="flex items-center gap-2 truncate">
                {state.customAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={state.customAvatar} alt="Guest" className="h-5 w-5 rounded-full object-cover border border-border" />
                ) : (
                  <User className="h-4 w-4 text-muted-foreground" />
                )}
                <span className="text-xs font-medium truncate">Account profile</span>
              </div>
              <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-mono">Guest</span>
            </button>
          )}
        </div>

        <div
          onMouseDown={state.startResizing}
          aria-hidden="true"
          className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize bg-transparent hover:bg-primary/40 active:bg-primary/60 transition-colors z-20"
        />
      </aside>
    </>
  );
}
