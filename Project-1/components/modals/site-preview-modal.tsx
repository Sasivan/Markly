"use client";

import * as React from "react";
import { ResizableDialog, ModalFormatControls } from "@/components/ui/resizable-dialog";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ExternalLink,
  Star,
  Copy,
  Check,
  Edit2,
  Trash2,
  Archive,
  FolderPlus,
  X,
  ChevronDown,
  History,
  ShieldCheck,
} from "lucide-react";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { CopyBookmarkModal } from "./copy-bookmark-modal";
import { SitePreviewMedia } from "./site-preview-cover";
import { SitePreviewPropertiesBar, SitePreviewContentTabs } from "./site-preview-tabs";
import { useSitePreviewState } from "./use-site-preview";

interface SitePreviewModalProps {
  bookmark: BookmarkWithDetails | null;
  folders: Folder[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: (id: string, title?: string) => void;
  onMoveBookmark?: (bookmarkId: string, folderId: string | null) => void;
  onCopyBookmark?: (bookmarkId: string, targetFolderId: string | null) => void;
  onUpdateBookmark?: (updated: BookmarkWithDetails) => void;
}

export function SitePreviewModal({
  bookmark,
  folders,
  open,
  onOpenChange,
  onRecordVisit,
  onToggleFavorite,
  onToggleArchive,
  onEditBookmark,
  onDeleteBookmark,
  onMoveBookmark,
  onUpdateBookmark,
}: SitePreviewModalProps) {
  const s = useSitePreviewState(bookmark, onMoveBookmark, onUpdateBookmark);

  if (!bookmark) return null;

  const snapshotUrl =
    bookmark.imageUrl && !bookmark.imageUrl.includes("avatar-") && !s.snapshotError
      ? bookmark.imageUrl
      : `https://s0.wp.com/mshots/v1/${encodeURIComponent(bookmark.url)}?w=800`;

  return (
    <>
      <ResizableDialog
        open={open}
        onOpenChange={onOpenChange}
        modalId="site_preview"
        defaultHorizontalWidth={840}
        defaultVerticalWidth={540}
        defaultHorizontalHeight={560}
        defaultVerticalHeight={580}
        contentClassName="max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden shadow-raised rounded-lg"
      >
        {({ format, toggleFormat, hasCustomSize, handleRestoreDefaults }) => (
          <>
            <DialogHeader className="sr-only">
              <DialogTitle>{bookmark.title} - Site Details</DialogTitle>
            </DialogHeader>

            <div className="px-5 sm:px-6 py-3.5 border-b border-border/60 flex items-center justify-between gap-3 bg-card">
              <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                <div className="h-9 w-9 rounded-md bg-secondary border border-border flex items-center justify-center shrink-0">
                  <BookmarkIcon
                    src={bookmark.iconUrl}
                    alt={bookmark.title}
                    domain={bookmark.domain}
                    className="h-5 w-5 rounded-sm object-contain"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                    <a
                      href={bookmark.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        try {
                          onRecordVisit?.(bookmark);
                        } catch {}
                      }}
                      className="hover:text-primary hover:underline inline-flex items-center gap-1.5 truncate max-w-full"
                      title={`Open ${bookmark.url} in new tab`}
                    >
                      <span className="truncate">{bookmark.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-60 shrink-0" />
                    </a>
                  </h2>

                  <div className="flex items-center gap-2 mt-0.5 truncate">
                    <a
                      href={bookmark.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        try {
                          onRecordVisit?.(bookmark);
                        } catch {}
                      }}
                      className="text-xs text-muted-foreground hover:text-primary font-mono truncate hover:underline"
                      title={`Visit ${bookmark.domain}`}
                    >
                      {bookmark.domain}
                    </a>
                    <Badge
                      variant="outline"
                      className={`text-xs font-mono px-1.5 py-0 border shrink-0 ${
                        bookmark.status === "dead"
                          ? "border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10"
                          : "border-border text-muted-foreground bg-secondary"
                      }`}
                    >
                      {bookmark.status === "dead" ? "Broken Link" : "Active"}
                    </Badge>

                    {bookmark.status === "dead" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={s.handleHealWayback}
                        disabled={s.isHealing}
                        className="h-5 px-1.5 text-3xs font-mono border-rose-500/40 text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 flex items-center gap-1 cursor-pointer"
                        title="Look up and restore link from Internet Archive (Wayback Machine)"
                      >
                        <History className="h-2.5 w-2.5" />
                        <span>{s.isHealing ? "Healing..." : "Heal via Wayback"}</span>
                      </Button>
                    )}

                    {s.healSuccess && (
                      <span className="text-3xs font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <ShieldCheck className="h-3 w-3" /> Restored
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleFavorite?.(bookmark)}
                  className="h-8 px-2 sm:px-2.5 text-xs gap-1.5 cursor-pointer border-border hover:bg-secondary"
                  title={bookmark.isFavorite ? "Remove from favorites" : "Add to favorites"}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      bookmark.isFavorite ? "text-amber-500 fill-amber-500" : "text-muted-foreground"
                    }`}
                  />
                  <span className="hidden md:inline">{bookmark.isFavorite ? "Favorited" : "Favorite"}</span>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 sm:px-2.5 text-xs gap-1 cursor-pointer border-border hover:bg-secondary"
                      title="Copy citation or formatted link (Markdown, HTML, BibTeX, URL)"
                    >
                      {s.copiedFormat ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-600 font-medium">Copied {s.copiedFormat}!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span className="hidden md:inline">Copy</span>
                          <ChevronDown className="h-3 w-3 text-muted-foreground" />
                        </>
                      )}
                    </Button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align="end" sideOffset={6} className="w-56">
                    <DropdownMenuLabel className="text-2xs">Copy Link / Citation</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem onClick={() => s.handleCopyCitation("url")} className="justify-between">
                        <span className="font-medium">Plain URL</span>
                        <span className="font-mono text-3xs text-muted-foreground">https://...</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => s.handleCopyCitation("markdown")} className="justify-between">
                        <span className="font-medium">Markdown Link</span>
                        <span className="font-mono text-3xs text-muted-foreground">[Title](url)</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => s.handleCopyCitation("html")} className="justify-between">
                        <span className="font-medium">HTML Link</span>
                        <span className="font-mono text-3xs text-muted-foreground">&lt;a&gt;...&lt;/a&gt;</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => s.handleCopyCitation("bibtex")} className="justify-between">
                        <span className="font-medium">BibTeX Citation</span>
                        <span className="font-mono text-3xs text-muted-foreground">@misc</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <a
                  href={bookmark.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    try {
                      onRecordVisit?.(bookmark);
                    } catch {}
                  }}
                  className="inline-flex items-center justify-center h-8 px-2.5 sm:px-3 text-xs font-medium rounded-md bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer gap-1.5 transition-colors shrink-0"
                  title="Open website in new browser tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Open Site</span>
                </a>

                <ModalFormatControls
                  format={format}
                  onToggleFormat={toggleFormat}
                  hasCustomSize={hasCustomSize}
                  onRestoreDefaults={handleRestoreDefaults}
                />

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="h-8 w-8 p-0 cursor-pointer text-muted-foreground hover:text-foreground shrink-0 rounded-md hover:bg-secondary"
                  title="Close dialog"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="mk-scroll flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
              <SitePreviewMedia
                bookmark={bookmark}
                videoEmbedUrl={s.videoEmbedUrl}
                coverStyle={s.coverStyle}
                snapshotUrl={snapshotUrl}
                gitHubInfo={s.gitHubInfo}
                copiedUrl={s.copiedUrl}
                onSetCoverStyle={s.handleSetCoverStyle}
                onSnapshotError={() => s.setSnapshotError(true)}
                onRecordVisit={onRecordVisit}
                onCopyGitClone={(cmd) => {
                  navigator.clipboard.writeText(cmd);
                  s.setCopiedUrl(true);
                  setTimeout(() => s.setCopiedUrl(false), 2000);
                }}
              />

              <SitePreviewPropertiesBar
                bookmark={bookmark}
                folders={folders}
                folderSaving={s.folderSaving}
                currentTags={s.currentTags}
                tagsSaving={s.tagsSaving}
                isAddingTag={s.isAddingTag}
                newTagInput={s.newTagInput}
                onRecordVisit={onRecordVisit}
                onInlineFolderChange={s.handleInlineFolderChange}
                onRemoveTag={s.handleRemoveTag}
                onAddTag={s.handleAddTag}
                onSetIsAddingTag={s.setIsAddingTag}
                onNewTagInputChange={s.setNewTagInput}
              />

              <SitePreviewContentTabs
                bookmark={bookmark}
                activeModalTab={s.activeModalTab}
                description={s.description}
                isEditingDescription={s.isEditingDescription}
                saveSuccess={s.saveSuccess}
                copiedNotes={s.copiedNotes}
                isSaving={s.isSaving}
                personalNotes={s.personalNotes}
                isEditingNotes={s.isEditingNotes}
                notesSaving={s.notesSaving}
                notesSuccess={s.notesSuccess}
                onTabChange={s.setActiveModalTab}
                onDescriptionChange={s.setDescription}
                onToggleEditDescription={() => s.setIsEditingDescription((v) => !v)}
                onCancelEditDescription={() => {
                  s.setDescription(bookmark.description || "");
                  s.setIsEditingDescription(false);
                }}
                onSaveDescription={s.handleSaveDescription}
                onCopyNotes={s.handleCopyNotes}
                onPersonalNotesChange={s.setPersonalNotes}
                onToggleEditNotes={() => s.setIsEditingNotes((v) => !v)}
                onSaveNotes={s.handleSaveNotes}
              />
            </div>

            <div className="px-5 sm:px-6 py-3 border-t border-border/60 bg-card flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => s.setCopyModalOpen(true)}
                  className="h-8 text-xs cursor-pointer border-border hover:bg-secondary text-foreground gap-1.5"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Copy to Folder...</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleArchive?.(bookmark)}
                  className="h-8 text-xs cursor-pointer border-border hover:bg-secondary text-foreground gap-1.5"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>{bookmark.isArchived ? "Unarchive" : "Archive"}</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onDeleteBookmark?.(bookmark.id, bookmark.title);
                    onOpenChange(false);
                  }}
                  className="h-8 text-xs cursor-pointer text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onEditBookmark?.(bookmark);
                  }}
                  className="h-8 text-xs cursor-pointer border-border hover:bg-accent text-foreground gap-1.5"
                >
                  <Edit2 className="h-3.5 w-3.5 text-primary" />
                  <span>Edit Details</span>
                </Button>

                <a
                  href={bookmark.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    try {
                      onRecordVisit?.(bookmark);
                    } catch {}
                  }}
                  className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                  title="Open website in new browser tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open in New Tab</span>
                </a>
              </div>
            </div>
          </>
        )}
      </ResizableDialog>

      <CopyBookmarkModal
        bookmark={bookmark}
        isOpen={s.copyModalOpen}
        onClose={() => s.setCopyModalOpen(false)}
        folders={folders}
        onSuccess={() => {
          if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }}
      />
    </>
  );
}
