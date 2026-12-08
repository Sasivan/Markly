"use client";

import * as React from "react";
import {
  Sparkles,
  Link2,
  Folder as FolderIcon,
  Tag as TagIcon,
  Plus,
  Loader2,
  Check,
  Star,
  Layers,
  Clipboard,
  GitBranch,
} from "lucide-react";
import { ResizableDialog, ModalFormatControls } from "@/components/ui/resizable-dialog";
import { DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Folder, BookmarkWithDetails, FolderTreeNode } from "@/server/db/schema";
import { FolderTreeSelect } from "@/components/modals/folder-tree-select";
import { FolderRoutingModal } from "@/components/folders/folder-routing-modal";
import { AddBookmarkOptionalDetails, AddBookmarkStatusBanners } from "@/components/modals/add-bookmark-sections";
import { useAddBookmarkForm } from "@/components/modals/use-add-bookmark-form";

interface AddBookmarkModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: Folder[];
  folderTree: FolderTreeNode[];
  initialUrl?: string;
  defaultFolderId?: string | null;
  onBookmarkAdded?: (bookmark: BookmarkWithDetails) => void;
  onFolderCreated?: (folder: Folder) => void;
  onOpenApiKeyModal?: () => void;
}

const QUICK_TAGS = ["developer", "design", "tools", "reading", "ai", "docs", "finance"];

export function AddBookmarkModal({
  open,
  onOpenChange,
  folders,
  folderTree,
  initialUrl = "",
  defaultFolderId = null,
  onBookmarkAdded,
  onFolderCreated,
  onOpenApiKeyModal,
}: AddBookmarkModalProps) {
  const f = useAddBookmarkForm({
    open,
    onOpenChange,
    folders,
    initialUrl,
    defaultFolderId,
    onBookmarkAdded,
    onFolderCreated,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    f.handleScrape(f.url);
  };

  return (
    <ResizableDialog
      open={open}
      onOpenChange={onOpenChange}
      modalId="add_bookmark"
      defaultVerticalWidth={540}
      defaultHorizontalWidth={620}
      defaultVerticalHeight={620}
      defaultHorizontalHeight={620}
      minWidth={400}
      minHeight={440}
      contentClassName="sm:max-w-none max-h-[94vh] overflow-x-hidden p-4 mk-scroll sm:p-5"
    >
      {({ format, toggleFormat, hasCustomSize, handleRestoreDefaults }) => (
        <>
          <DialogHeader className="pb-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-primary">
                  <Plus className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-semibold text-foreground">
                    Add New Bookmark
                  </DialogTitle>
                  <DialogDescription className="mt-0.5 text-2xs leading-relaxed text-muted-foreground">
                    Save any link. Markly auto-fetches the icon, favicon and rich metadata.
                  </DialogDescription>
                </div>
              </div>

              <ModalFormatControls
                format={format}
                onToggleFormat={toggleFormat}
                hasCustomSize={hasCustomSize}
                onRestoreDefaults={handleRestoreDefaults}
              />
            </div>
          </DialogHeader>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-border bg-secondary/50 px-2.5 py-1.5 text-2xs font-mono">
            <div className="flex items-center gap-1.5 truncate">
              <Sparkles className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
              {f.aiQuota.hasCustomKey ? (
                <span className="text-foreground truncate font-medium">Custom Key Active • Unlimited AI</span>
              ) : f.aiQuota.isQuotaExceeded ? (
                <span className="text-muted-foreground truncate">Daily quota (30/30) reached • Standard metadata</span>
              ) : (
                <span className="text-muted-foreground truncate">
                  AI Autotagging: <strong className="text-foreground font-semibold">{f.aiQuota.remaining}</strong> of 30 uses left today
                </span>
              )}
            </div>
            {onOpenApiKeyModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOpenApiKeyModal();
                }}
                className="text-xs text-primary hover:underline cursor-pointer font-medium ml-2 flex-shrink-0"
              >
                {f.aiQuota.hasCustomKey ? "Manage Key" : "Add Key"}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 mt-1">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Website URL</span>
                </label>
                <button
                  type="button"
                  onClick={f.handlePasteClipboard}
                  className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  <Clipboard className="h-3 w-3" />
                  <span>Paste</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  placeholder="https://github.com or paste URL..."
                  value={f.url}
                  onChange={(e) => f.setUrl(e.target.value)}
                  autoFocus
                  className="text-xs h-9 flex-1"
                  disabled={f.loading}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={f.loading || !f.url.trim()}
                  className="text-xs h-9 px-4 cursor-pointer flex items-center gap-1.5"
                >
                  {f.loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  <span>Save</span>
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground">
                    <FolderIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Destination Folder</span>
                  </label>
                  {f.autoRoutedMessage && (
                    <span className="text-3xs text-primary font-mono bg-primary/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <Sparkles className="h-2.5 w-2.5" />
                      {f.autoRoutedMessage}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => f.setRoutingModalOpen(true)}
                    className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer font-medium"
                    title="Configure smart auto-routing rules"
                  >
                    <GitBranch className="h-3 w-3" />
                    <span>Rules</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => f.setIsCreatingFolder(!f.isCreatingFolder)}
                    className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{f.isCreatingFolder ? "Cancel" : "New Folder"}</span>
                  </button>
                </div>
              </div>

              {f.isCreatingFolder ? (
                <div className="space-y-2.5 rounded-lg border border-border bg-secondary/40 p-3">
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      placeholder="Collection name (e.g. Design Systems, Docs)..."
                      value={f.newFolderName}
                      onChange={(e) => f.setNewFolderName(e.target.value)}
                      className="h-8 text-xs flex-1 bg-background"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          f.handleCreateFolderInline();
                        } else if (e.key === "Escape") {
                          f.setIsCreatingFolder(false);
                        }
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => f.handleCreateFolderInline()}
                      disabled={f.folderSubmitting || !f.newFolderName.trim()}
                      className="h-8 px-3 text-xs cursor-pointer"
                    >
                      {f.folderSubmitting ? <Loader2 className="h-3 w-3 animate-spin" /> : "Create"}
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground w-full">
                    <Layers className="h-3 w-3 shrink-0" />
                    <span className="shrink-0">Nest inside:</span>
                    <div className="flex-1 min-w-0">
                      <FolderTreeSelect
                        folders={folders}
                        folderTree={folderTree}
                        selectedFolderId={f.newFolderParentId || null}
                        onSelectFolder={(id) => f.setNewFolderParentId(id || "")}
                        allowRoot={true}
                        rootLabel="Root (Top-Level)"
                        placeholder="Select parent folder..."
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <FolderTreeSelect
                  folders={folders}
                  folderTree={folderTree}
                  selectedFolderId={f.selectedFolderId}
                  onSelectFolder={f.setSelectedFolderId}
                  disabled={f.loading}
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground">
                <TagIcon className="h-3.5 w-3.5" />
                <span>Tags (comma-separated)</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. dev, design, react, tools"
                value={f.tagsInput}
                onChange={(e) => f.setTagsInput(e.target.value)}
                className="text-xs h-8"
                disabled={f.loading}
              />
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="mk-meta mr-0.5 text-2xs">Suggestions</span>
                {f.domainTagSuggestion && (
                  <button
                    type="button"
                    onClick={() => f.handleAddTagChip(f.domainTagSuggestion!)}
                    className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-2xs text-foreground transition-colors hover:border-border-strong hover:bg-secondary cursor-pointer"
                  >
                    +{f.domainTagSuggestion}
                  </button>
                )}
                {QUICK_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => f.handleAddTagChip(tag)}
                    className="rounded-sm border border-transparent bg-secondary px-1.5 py-0.5 font-mono text-2xs text-muted-foreground transition-colors hover:border-border hover:text-foreground cursor-pointer"
                  >
                    +{tag}
                  </button>
                ))}
              </div>
            </div>

            <AddBookmarkOptionalDetails
              showMoreOptions={f.showMoreOptions}
              onToggleMoreOptions={() => f.setShowMoreOptions(!f.showMoreOptions)}
              customTitle={f.customTitle}
              onCustomTitleChange={f.setCustomTitle}
              customDescription={f.customDescription}
              onCustomDescriptionChange={f.setCustomDescription}
              bookmarkStatus={f.bookmarkStatus}
              onStatusChange={f.setBookmarkStatus}
            />

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => f.setIsFavorite(!f.isFavorite)}
                className="flex items-center gap-2 text-xs text-foreground hover:text-primary cursor-pointer font-medium select-none"
              >
                <div
                  className={`h-6 w-6 rounded-md flex items-center justify-center transition-colors ${
                    f.isFavorite
                      ? "bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/30"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  <Star className={`h-4 w-4 ${f.isFavorite ? "fill-amber-500 text-amber-500" : ""}`} />
                </div>
                <span className={f.isFavorite ? "font-medium text-foreground" : ""}>
                  {f.isFavorite ? "Starred as favorite" : "Mark as favorite"}
                </span>
              </button>
            </div>

            <AddBookmarkStatusBanners
              loading={f.loading}
              duplicateWarning={f.duplicateWarning}
              scrapedData={f.scrapedData}
              error={f.error}
              folders={folders}
              selectedFolderId={f.selectedFolderId}
              onForceSave={() => f.handleScrape(f.url, true)}
              onCancel={() => onOpenChange(false)}
            />
          </form>

          <FolderRoutingModal
            open={f.routingModalOpen}
            onOpenChange={f.setRoutingModalOpen}
            folders={folders}
          />
        </>
      )}
    </ResizableDialog>
  );
}
