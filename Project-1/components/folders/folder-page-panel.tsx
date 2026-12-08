"use client";

import * as React from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Folder as FolderIcon,
  FolderInput,
  FolderTree,
  Home,
  Palette,
  Plus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { ShareCollectionModal } from "./share-collection-modal";
import { FolderSubfoldersSection } from "./folder-subfolders-section";
import { ObservablePlotStudioBox } from "@/components/viz/observable-plot-studio-box";
import { ClassicChartsStudioBox } from "@/components/viz/classic-charts-studio-box";
import { IntelligenceSystemsStudioBox } from "@/components/viz/intelligence-systems-studio-box";
import { SitesMatrixStudioBox } from "@/components/viz/sites-matrix-studio-box";
import { STORAGE_KEYS, getStorageJSON, getStorageString, setStorageJSON, setStorageString } from "@/lib/storage";
import type { HomeWidgetConfig } from "@/components/home/home-layout-modal";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";

interface FolderPagePanelProps {
  currentFolder: FolderType;
  folders: FolderType[];
  bookmarks?: BookmarkWithDetails[];
  directBookmarksCount: number;
  totalDescendantBookmarksCount: number;
  childFolders: FolderType[];
  bookmarksCountMap: Record<string, number>;
  includeSubfolders: boolean;
  onToggleIncludeSubfolders: (val: boolean) => void;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onNavigateHome: () => void;
  onNewSubfolder: (parentId: string) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
  onCustomizeFolder: (folder: FolderType) => void;
  onMoveFolder: (folder: FolderType) => void;
  onCopyFolder?: (folder: FolderType) => void;
  onDeleteFolder: (folder: FolderType) => void;
  onAddBookmarkToFolder?: (folderId: string) => void;
}

export function FolderPagePanel({
  currentFolder,
  folders,
  directBookmarksCount,
  totalDescendantBookmarksCount,
  childFolders,
  bookmarksCountMap,
  includeSubfolders,
  onToggleIncludeSubfolders,
  onSelectFolder,
  onNavigateHome,
  onNewSubfolder,
  onRenameFolder,
  onCustomizeFolder,
  onMoveFolder,
  onCopyFolder,
  onDeleteFolder,
  onAddBookmarkToFolder,
  bookmarks = [],
}: FolderPagePanelProps) {
  const [shareModalOpen, setShareModalOpen] = React.useState(false);
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [editName, setEditName] = React.useState(currentFolder.name);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [subfolderViewMode, setSubfolderViewMode] = React.useState<"chips" | "cards" | "list">(() => {
    const stored = getStorageString(STORAGE_KEYS.subfolderViewMode);
    if (stored === "chips" || stored === "cards" || stored === "list") return stored;
    return "chips";
  });

  const [folderVisuals, setFolderVisuals] = React.useState<HomeWidgetConfig[]>(() =>
    getStorageJSON<HomeWidgetConfig[]>(STORAGE_KEYS.folderVisuals(currentFolder.id), [])
  );

  React.useEffect(() => {
    const handleUpdate = () => {
      setFolderVisuals(getStorageJSON<HomeWidgetConfig[]>(STORAGE_KEYS.folderVisuals(currentFolder.id), []));
    };
    handleUpdate();
    window.addEventListener("markly-workspace-updated", handleUpdate);
    return () => window.removeEventListener("markly-workspace-updated", handleUpdate);
  }, [currentFolder.id]);

  const handleDeleteFolderVisual = (visualId: string) => {
    const next = folderVisuals.filter((v) => v.id !== visualId);
    setFolderVisuals(next);
    setStorageJSON(STORAGE_KEYS.folderVisuals(currentFolder.id), next);
    window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
  };

  const handleSubfolderViewChange = (mode: "chips" | "cards" | "list") => {
    setSubfolderViewMode(mode);
    setStorageString(STORAGE_KEYS.subfolderViewMode, mode);
  };

  React.useEffect(() => {
    setEditName(currentFolder.name);
    setIsEditingName(false);
  }, [currentFolder.id, currentFolder.name]);

  React.useEffect(() => {
    if (isEditingName && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingName]);

  const handleSaveName = () => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== currentFolder.name) {
      onRenameFolder(currentFolder.id, trimmed);
    } else {
      setEditName(currentFolder.name);
    }
    setIsEditingName(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSaveName();
    else if (e.key === "Escape") {
      setEditName(currentFolder.name);
      setIsEditingName(false);
    }
  };

  const [confirmOpenModalOpen, setConfirmOpenModalOpen] = React.useState(false);

  const targetBookmarksToOpen = React.useMemo(
    () => (includeSubfolders ? bookmarks : bookmarks.filter((b) => b.folderId === currentFolder.id)),
    [includeSubfolders, bookmarks, currentFolder.id]
  );

  const executeOpenAllInTabs = () => {
    targetBookmarksToOpen.forEach((b) => {
      if (b.url) window.open(b.url, "_blank");
    });
    setConfirmOpenModalOpen(false);
  };

  const handleOpenAllInTabs = () => {
    if (targetBookmarksToOpen.length === 0) return;
    if (targetBookmarksToOpen.length > 10) {
      setConfirmOpenModalOpen(true);
      return;
    }
    executeOpenAllInTabs();
  };

  const parentFolder = currentFolder.parentId ? folders.find((f) => f.id === currentFolder.parentId) : null;

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectFolder(parentFolder ? parentFolder.id : null, Boolean(parentFolder))}
            className="h-8 px-3 text-xs font-medium gap-1.5 cursor-pointer group flex-shrink-0"
            title={parentFolder ? `Go back to ${parentFolder.name}` : "Go back to Collections"}
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
            <span className="truncate">{parentFolder ? `Back to ${parentFolder.name}` : "Back to Collections"}</span>
          </Button>

          <span className="text-muted-foreground/40 text-xs hidden sm:inline">•</span>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground truncate">
            {parentFolder && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectFolder(parentFolder.id, true)}
                  className="hover:text-foreground cursor-pointer truncate hover:underline"
                >
                  {parentFolder.name}
                </button>
                <span>/</span>
              </>
            )}
            <span className="font-semibold text-foreground truncate">{currentFolder.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onNavigateHome}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1.5"
            title="Return to Workspace Homepage"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Workspace Home</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onCustomizeFolder ? () => onCustomizeFolder(currentFolder) : undefined}
            className="h-11 w-11 rounded-lg flex items-center justify-center flex-shrink-0 text-xl border border-border/70 cursor-pointer group relative transition-colors hover:border-border-strong"
            style={{ backgroundColor: `${currentFolder.color}20`, borderColor: `${currentFolder.color}50` }}
            title="Click to customize folder icon & accent color"
          >
            <FolderIconRenderer icon={currentFolder.icon} color={currentFolder.color} className="h-5 w-5" />
            <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-3xs shadow-surface opacity-0 group-hover:opacity-100 transition-opacity">
              ✎
            </span>
          </button>

          <div className="min-w-0 flex-1">
            {isEditingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="text-lg font-semibold bg-background border border-primary rounded-md px-2 py-0.5 text-foreground focus:outline-none ring-2 ring-primary/20"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  aria-label="Save folder name"
                  className="h-7 w-7 rounded-md bg-primary text-white flex items-center justify-center hover:bg-primary cursor-pointer"
                  title="Save name"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditName(currentFolder.name);
                    setIsEditingName(false);
                  }}
                  aria-label="Cancel renaming folder"
                  className="h-7 w-7 rounded-md bg-muted text-muted-foreground flex items-center justify-center hover:bg-muted/80 cursor-pointer"
                  title="Cancel"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="mk-page-title truncate">{currentFolder.name}</h1>
                <button
                  type="button"
                  onClick={() => setIsEditingName(true)}
                  title="Rename folder"
                  className="p-1 rounded-sm text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer transition-colors"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
              <button
                type="button"
                onClick={() => onToggleIncludeSubfolders(false)}
                className={`font-mono px-2 py-0.5 rounded-md text-xs font-medium border tabular-nums cursor-pointer transition-colors outline-none focus:outline-none ${
                  !includeSubfolders
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary text-foreground border-border hover:bg-muted"
                }`}
                title="Filter to direct sites in this folder only"
              >
                {directBookmarksCount} direct {directBookmarksCount === 1 ? "site" : "sites"}
              </button>
              <span>•</span>
              {childFolders.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById("subfolders-zone");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="font-mono bg-secondary hover:bg-muted px-2 py-0.5 rounded-md text-xs font-medium text-foreground border border-border tabular-nums cursor-pointer transition-colors outline-none focus:outline-none"
                  title="View subfolders below"
                >
                  {childFolders.length} {childFolders.length === 1 ? "subfolder" : "subfolders"}
                </button>
              ) : (
                <span className="font-mono bg-secondary px-2 py-0.5 rounded-md text-xs font-medium text-foreground border border-border tabular-nums">
                  0 subfolders
                </span>
              )}
              <span>•</span>
              <button
                type="button"
                onClick={() => onToggleIncludeSubfolders(true)}
                className={`font-mono px-2 py-0.5 rounded-md text-xs font-medium border tabular-nums cursor-pointer transition-colors outline-none focus:outline-none ${
                  includeSubfolders
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary text-foreground border-border hover:bg-muted"
                }`}
                title="Include all nested subfolder sites"
              >
                {totalDescendantBookmarksCount} total {totalDescendantBookmarksCount === 1 ? "site" : "sites"}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
          {onAddBookmarkToFolder && (
            <Button
              size="sm"
              onClick={() => onAddBookmarkToFolder(currentFolder.id)}
              aria-label={`Add new bookmark into ${currentFolder.name}`}
              className="h-8 w-8 p-0 bg-primary hover:bg-primary/90 text-primary-foreground font-medium cursor-pointer flex items-center justify-center shadow-surface rounded-lg"
              title={`Add new bookmark into ${currentFolder.name}`}
            >
              <Plus className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenAllInTabs}
            aria-label={`Open all ${includeSubfolders ? bookmarks.length : directBookmarksCount} links in browser tabs`}
            className="h-8 w-8 p-0 cursor-pointer border-border hover:bg-secondary text-foreground shadow-surface flex items-center justify-center"
            title={`Open all ${includeSubfolders ? bookmarks.length : directBookmarksCount} links in browser tabs`}
          >
            <ExternalLink className="h-4 w-4 text-primary" />
          </Button>
          <button
            type="button"
            onClick={() => onToggleIncludeSubfolders(!includeSubfolders)}
            title={
              includeSubfolders
                ? "Subfolders included: ON (Click to show this folder only)"
                : "This folder only: OFF (Click to include subfolders)"
            }
            className={`h-8 w-8 p-0 rounded-lg flex items-center justify-center cursor-pointer text-xs font-medium transition-colors border ${
              includeSubfolders
                ? "bg-secondary text-foreground border-border shadow-surface"
                : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-secondary"
            }`}
          >
            {includeSubfolders ? <FolderTree className="h-4 w-4 text-primary" /> : <FolderIcon className="h-4 w-4" />}
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMoveFolder(currentFolder)}
            className="h-8 w-8 p-0 cursor-pointer border-border hover:bg-secondary text-foreground shadow-surface flex items-center justify-center"
            title="Move this folder to another location or root"
          >
            <FolderInput className="h-4 w-4 text-muted-foreground" />
          </Button>
          {onCopyFolder && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCopyFolder(currentFolder)}
              className="h-8 w-8 p-0 cursor-pointer border-border hover:bg-secondary text-foreground shadow-surface flex items-center justify-center"
              title="Copy this folder and its contents to another project folder"
            >
              <Copy className="h-4 w-4 text-muted-foreground" />
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShareModalOpen(true)}
            className="h-8 w-8 p-0 cursor-pointer border-border hover:bg-secondary text-foreground shadow-surface flex items-center justify-center"
            title="Share this collection publicly"
          >
            <Share2 className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onCustomizeFolder(currentFolder)}
            className="h-8 w-8 p-0 cursor-pointer border-border hover:bg-secondary text-foreground shadow-surface flex items-center justify-center"
            title="Customize folder icon and color"
          >
            <Palette className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDeleteFolder(currentFolder)}
            className="h-8 w-8 p-0 cursor-pointer border-destructive/20 hover:bg-destructive/10 text-destructive shadow-surface flex items-center justify-center"
            title="Delete this folder"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <FolderSubfoldersSection
        currentFolderId={currentFolder.id}
        childFolders={childFolders}
        bookmarksCountMap={bookmarksCountMap}
        subfolderViewMode={subfolderViewMode}
        onViewModeChange={handleSubfolderViewChange}
        onSelectFolder={onSelectFolder}
        onNewSubfolder={onNewSubfolder}
      />

      {folderVisuals.length > 0 && (
        <div className="space-y-4 pt-1">
          {folderVisuals.map((v) => {
            const vKind = (v as { kind?: string }).kind || v.category;
            const commonProps = {
              id: v.id,
              bookmarks,
              folders,
              initialColSpan: v.colSpan || 12,
              rowSpan: v.rowSpan || 2,
              onDeleteWidget: () => handleDeleteFolderVisual(v.id),
            };
            if (vKind === "plot_studio" || v.id === "studio_observable_plot") {
              return <ObservablePlotStudioBox key={v.id} {...commonProps} />;
            }
            if (vKind === "chart_studio" || v.id?.startsWith("studio_classic_charts")) {
              return <ClassicChartsStudioBox key={v.id} {...commonProps} />;
            }
            if (vKind === "intel_studio" || v.id?.startsWith("studio_intel_systems")) {
              return <IntelligenceSystemsStudioBox key={v.id} {...commonProps} />;
            }
            if (vKind === "sites_studio" || v.id?.startsWith("studio_sites_matrix")) {
              return <SitesMatrixStudioBox key={v.id} {...commonProps} />;
            }
            return null;
          })}
        </div>
      )}

      <ShareCollectionModal open={shareModalOpen} onOpenChange={setShareModalOpen} folder={currentFolder} bookmarks={bookmarks} />

      <Dialog open={confirmOpenModalOpen} onOpenChange={setConfirmOpenModalOpen}>
        <DialogContent className="max-w-md p-6 bg-card border border-border shadow-overlay rounded-xl mk-fade-in">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
                <ExternalLink className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-sm font-semibold text-foreground">Open Multiple Links</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Open all {targetBookmarksToOpen.length} bookmarks in separate browser tabs? (Please ensure popups are allowed for this site).
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmOpenModalOpen(false)}
              className="text-xs h-9 px-4 rounded-lg cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={executeOpenAllInTabs}
              className="text-xs h-9 px-4 rounded-lg font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-surface"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open {targetBookmarksToOpen.length} Tabs</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
