"use client";

import * as React from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  ExternalLink,
  FileText,
  Folder as FolderIcon,
  Globe,
  Loader2,
  Plus,
  StickyNote,
  Tag as TagIcon,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";

function parseInlineMarkdown(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function renderFormattedDescription(text: string): React.ReactNode {
  if (!text.trim()) {
    return (
      <div className="py-8 text-center text-muted-foreground text-xs space-y-2 bg-secondary rounded-xl border border-dashed border-border p-4">
        <FileText className="h-7 w-7 mx-auto text-muted-foreground opacity-60" />
        <p className="font-semibold text-foreground text-sm">
          No description saved for this site.
        </p>
        <p className="text-muted-foreground text-xs">
          Click the edit button above to add notes or description.
        </p>
      </div>
    );
  }

  const rawLines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const bullets: string[] = [];
  const paragraphs: string[] = [];

  rawLines.forEach((line) => {
    if (
      line.startsWith("•") ||
      line.startsWith("- ") ||
      line.startsWith("* ") ||
      line.startsWith("+ ")
    ) {
      bullets.push(line.replace(/^[•\-\*\+]\s*/, ""));
    } else {
      paragraphs.push(line);
    }
  });

  return (
    <div className="space-y-4 text-sm leading-relaxed text-foreground font-sans">
      {paragraphs.map((p, idx) => (
        <p key={idx} className="leading-relaxed text-foreground font-normal">
          {parseInlineMarkdown(p)}
        </p>
      ))}
      {bullets.length > 0 && (
        <div className="mt-4 pt-3.5 border-t border-border/60 space-y-2.5">
          <span className="text-xs font-mono text-muted-foreground block">
            Key Features &amp; Highlights
          </span>
          <ul className="space-y-2">
            {bullets.map((b, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground leading-relaxed"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <span>{parseInlineMarkdown(b)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SitePreviewPropertiesBar({
  bookmark,
  folders,
  folderSaving,
  currentTags,
  tagsSaving,
  isAddingTag,
  newTagInput,
  onRecordVisit,
  onInlineFolderChange,
  onRemoveTag,
  onAddTag,
  onSetIsAddingTag,
  onNewTagInputChange,
}: {
  bookmark: BookmarkWithDetails;
  folders: Folder[];
  folderSaving: boolean;
  currentTags: string[];
  tagsSaving: boolean;
  isAddingTag: boolean;
  newTagInput: string;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
  onInlineFolderChange: (newFolderId: string) => void;
  onRemoveTag: (tagName: string) => void;
  onAddTag: (tagName: string) => void;
  onSetIsAddingTag: (open: boolean) => void;
  onNewTagInputChange: (val: string) => void;
}) {
  return (
    <div className="rounded-md border border-border bg-card p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center gap-3">
        <span className="w-16 text-xs font-mono text-muted-foreground flex items-center gap-1.5 shrink-0">
          <Globe className="h-3.5 w-3.5 text-muted-foreground" />
          <span>URL</span>
        </span>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              try {
                onRecordVisit?.(bookmark);
              } catch {}
            }}
            className="font-mono text-xs text-primary hover:underline truncate inline-flex items-center gap-1"
            title={`Open ${bookmark.url}`}
          >
            <span className="truncate">{bookmark.url}</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
          </a>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="w-16 text-xs font-mono text-muted-foreground flex items-center gap-1.5 shrink-0">
          <FolderIcon className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Folder</span>
        </span>
        <div className="flex items-center gap-2 flex-1 min-w-0 max-w-sm">
          <div className="flex-1 min-w-0">
            <UniversalFolderSelect
              folders={folders}
              value={bookmark.folderId}
              onChange={(id) => onInlineFolderChange(id || "")}
              disabled={folderSaving}
              allowRoot={true}
              rootLabel="Unsorted (Inbox)"
              placeholder="Select destination folder..."
            />
          </div>
          {folderSaving && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground shrink-0" />}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="w-16 text-xs font-mono text-muted-foreground flex items-center gap-1.5 shrink-0">
          <TagIcon className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Tags</span>
        </span>
        <div className="flex items-center gap-1.5 flex-wrap flex-1">
          {currentTags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="text-xs font-mono px-2 py-0.5 bg-secondary text-foreground border border-border/50 flex items-center gap-1"
            >
              <span>#{tag}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(tag)}
                disabled={tagsSaving}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
                title={`Remove tag #${tag}`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          ))}

          {isAddingTag ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => onNewTagInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddTag(newTagInput);
                  } else if (e.key === "Escape") {
                    onSetIsAddingTag(false);
                  }
                }}
                placeholder="tag name..."
                autoFocus
                className="h-6 px-1.5 w-24 text-2xs font-mono rounded bg-background border border-input text-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onAddTag(newTagInput)}
                className="h-6 px-1.5 text-2xs rounded bg-primary text-primary-foreground cursor-pointer"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => onSetIsAddingTag(false)}
                className="h-6 px-1 text-muted-foreground cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onSetIsAddingTag(true)}
              className="text-xs font-mono px-1.5 py-0.5 rounded border border-dashed border-border text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer flex items-center gap-1"
            >
              <Plus className="h-2.5 w-2.5" />
              <span>Add tag</span>
            </button>
          )}
          {tagsSaving && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs font-mono text-muted-foreground">Visits:</span>
          <span className="font-mono text-xs text-foreground">
            {bookmark.visitCount} {bookmark.visitCount === 1 ? "open" : "opens"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs font-mono text-muted-foreground">Saved:</span>
          <span className="font-mono text-xs text-foreground">
            {new Date(bookmark.createdAt).toLocaleDateString()}
          </span>
        </div>
      </div>
    </div>
  );
}

export function SitePreviewContentTabs({
  bookmark,
  activeModalTab,
  description,
  isEditingDescription,
  saveSuccess,
  copiedNotes,
  isSaving,
  personalNotes,
  isEditingNotes,
  notesSaving,
  notesSuccess,
  onTabChange,
  onDescriptionChange,
  onToggleEditDescription,
  onCancelEditDescription,
  onSaveDescription,
  onCopyNotes,
  onPersonalNotesChange,
  onToggleEditNotes,
  onSaveNotes,
}: {
  bookmark: BookmarkWithDetails;
  activeModalTab: "overview" | "notes";
  description: string;
  isEditingDescription: boolean;
  saveSuccess: boolean;
  copiedNotes: boolean;
  isSaving: boolean;
  personalNotes: string;
  isEditingNotes: boolean;
  notesSaving: boolean;
  notesSuccess: boolean;
  onTabChange: (tab: "overview" | "notes") => void;
  onDescriptionChange: (val: string) => void;
  onToggleEditDescription: () => void;
  onCancelEditDescription: () => void;
  onSaveDescription: () => void;
  onCopyNotes: () => void;
  onPersonalNotesChange: (val: string) => void;
  onToggleEditNotes: () => void;
  onSaveNotes: () => void;
}) {
  return (
    <>
      <div className="inline-flex items-center gap-0.5 self-start rounded-md border border-border bg-secondary/60 p-0.5 text-xs">
        <button
          type="button"
          onClick={() => onTabChange("overview")}
          aria-pressed={activeModalTab === "overview"}
          className={`flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors ${
            activeModalTab === "overview"
              ? "bg-card text-foreground shadow-surface"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange("notes")}
          aria-pressed={activeModalTab === "notes"}
          className={`flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors ${
            activeModalTab === "notes"
              ? "bg-card text-foreground shadow-surface"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <StickyNote className="h-3.5 w-3.5" />
          <span>Personal Notes</span>
          {personalNotes && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
          )}
        </button>
      </div>

      {activeModalTab === "overview" && (
        <div className="rounded-md border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/60 flex-wrap">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span>Site Overview &amp; Knowledge</span>
              </h3>
              {saveSuccess && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 mk-fade-in">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Saved in Database
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {description && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onCopyNotes}
                  className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1"
                  title="Copy description to clipboard"
                >
                  {copiedNotes ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      <span className="text-emerald-600 text-xs font-mono">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span className="text-xs font-mono">Copy</span>
                    </>
                  )}
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onToggleEditDescription}
                className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1"
                title="Edit description manually"
              >
                <Edit2 className="h-3 w-3" />
                <span className="text-xs font-mono">Edit</span>
              </Button>
            </div>
          </div>

          {isEditingDescription ? (
            <div className="space-y-3">
              <textarea
                value={description}
                onChange={(e) => onDescriptionChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
                    e.preventDefault();
                    onSaveDescription();
                  }
                }}
                placeholder="Write description or overview for this site (Markdown supported)..."
                rows={8}
                className="w-full text-xs sm:text-sm p-3.5 bg-background border border-border rounded-md leading-relaxed resize-y focus:outline-none focus:ring-1 focus:ring-ring font-sans text-foreground font-mono"
              />
              <div className="flex items-center justify-between text-xs font-mono text-muted-foreground flex-wrap gap-2">
                <div className="flex items-center gap-2 text-3xs">
                  <span>Markdown supported</span>
                  <span>•</span>
                  <span>Ctrl+S to save</span>
                  <span>•</span>
                  <span>{description.trim().split(/\s+/).filter(Boolean).length} words</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onCancelEditDescription}
                    className="h-7 text-xs cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={onSaveDescription}
                    disabled={isSaving}
                    className="h-7 text-xs font-medium bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer gap-1.5"
                  >
                    {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                    <span>Save to Database</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-1">{renderFormattedDescription(description || bookmark.description || "")}</div>
          )}
        </div>
      )}

      {activeModalTab === "notes" && (
        <div className="rounded-md border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/60 flex-wrap">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-emerald-500" />
                <span>Personal Takeaways &amp; Notes</span>
              </h3>
              {notesSuccess && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 mk-fade-in">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Notes Saved in SQLite
                </span>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleEditNotes}
              className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1"
            >
              <Edit2 className="h-3 w-3" />
              <span>{isEditingNotes ? "Preview" : "Edit Notes"}</span>
            </Button>
          </div>

          {isEditingNotes ? (
            <div className="space-y-3">
              <textarea
                value={personalNotes}
                onChange={(e) => onPersonalNotesChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
                    e.preventDefault();
                    onSaveNotes();
                  }
                }}
                placeholder="Write personal takeaways, quotes, key findings, or thoughts for this site..."
                rows={8}
                className="w-full text-xs sm:text-sm p-3.5 bg-background border border-border rounded-md leading-relaxed resize-y focus:outline-none focus:ring-1 focus:ring-ring font-sans text-foreground"
              />
              <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                <span className="text-3xs">Ctrl+S to save directly to local SQLite DB</span>
                <Button
                  type="button"
                  size="sm"
                  onClick={onSaveNotes}
                  disabled={notesSaving}
                  className="h-7 text-xs bg-primary text-primary-foreground cursor-pointer gap-1.5 shadow-surface"
                >
                  {notesSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                  <span>Save Notes to DB</span>
                </Button>
              </div>
            </div>
          ) : personalNotes ? (
            <div className="space-y-2 py-1">
              <div className="p-3.5 rounded-lg bg-secondary/40 border border-border text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                {personalNotes}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground text-xs space-y-2 rounded-xl border border-dashed border-border p-4">
              <StickyNote className="h-7 w-7 mx-auto text-emerald-500/60" />
              <p className="font-semibold text-foreground text-sm">No personal notes added yet.</p>
              <p className="text-muted-foreground text-xs">
                Jot down why you saved this bookmark, key quotes, or action items.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={onToggleEditNotes}
                className="h-7 text-xs cursor-pointer mt-1"
              >
                <span>Add Note</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
