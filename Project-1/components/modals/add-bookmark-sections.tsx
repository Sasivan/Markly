"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Check,
} from "lucide-react";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";

export interface ScrapedMetadataPreview {
  title: string;
  description: string;
  domain: string;
  iconUrl: string;
  imageUrl?: string | null;
}

interface AddBookmarkOptionalDetailsProps {
  showMoreOptions: boolean;
  onToggleMoreOptions: () => void;
  customTitle: string;
  onCustomTitleChange: (val: string) => void;
  customDescription: string;
  onCustomDescriptionChange: (val: string) => void;
  bookmarkStatus: "alive" | "pending" | "archived";
  onStatusChange: (status: "alive" | "pending" | "archived") => void;
}

export function AddBookmarkOptionalDetails({
  showMoreOptions,
  onToggleMoreOptions,
  customTitle,
  onCustomTitleChange,
  customDescription,
  onCustomDescriptionChange,
  bookmarkStatus,
  onStatusChange,
}: AddBookmarkOptionalDetailsProps) {
  return (
    <div className="pt-0.5">
      <button
        type="button"
        onClick={onToggleMoreOptions}
        aria-expanded={showMoreOptions}
        className="flex items-center gap-1.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <FileText className="h-3.5 w-3.5 text-muted-foreground" />
        <span>
          {showMoreOptions
            ? "Hide extra editing options"
            : "Custom Title, Notes & Status (Optional)"}
        </span>
        {showMoreOptions ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
      </button>

      {showMoreOptions && (
        <div className="space-y-2.5 pt-2 border-t border-border">
          <div className="space-y-1">
            <label className="text-2xs font-medium text-muted-foreground">Custom Title</label>
            <Input
              type="text"
              placeholder="Leave empty to use website's page title automatically"
              value={customTitle}
              onChange={(e) => onCustomTitleChange(e.target.value)}
              className="text-xs h-8"
            />
          </div>
          <div className="space-y-1">
            <label className="text-2xs font-medium text-muted-foreground">Personal Notes</label>
            <Input
              type="text"
              placeholder="Quick notes or project context..."
              value={customDescription}
              onChange={(e) => onCustomDescriptionChange(e.target.value)}
              className="text-xs h-8"
            />
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <span>Reading Status</span>
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onStatusChange("alive")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                  bookmarkStatus === "alive"
                    ? "border-primary bg-primary/10 text-primary font-medium"
                    : "border-border bg-card hover:bg-secondary text-muted-foreground"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => onStatusChange("pending")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                  bookmarkStatus === "pending"
                    ? "border-primary bg-primary/10 text-primary font-medium"
                    : "border-border bg-card hover:bg-secondary text-muted-foreground"
                }`}
              >
                Read Later
              </button>
              <button
                type="button"
                onClick={() => onStatusChange("archived")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                  bookmarkStatus === "archived"
                    ? "border-primary bg-primary/10 text-primary font-medium"
                    : "border-border bg-card hover:bg-secondary text-muted-foreground"
                }`}
              >
                Archive
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AddBookmarkStatusBanners({
  loading,
  duplicateWarning,
  scrapedData,
  error,
  folders,
  selectedFolderId,
  onForceSave,
  onCancel,
}: {
  loading: boolean;
  duplicateWarning: { existingBookmark: BookmarkWithDetails; folderName: string } | null;
  scrapedData: ScrapedMetadataPreview | null;
  error: string | null;
  folders: Folder[];
  selectedFolderId: string;
  onForceSave: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      {loading && (
        <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2" skullet-loading="true">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 rounded bg-muted flex-shrink-0" />
            <div className="h-4 bg-muted rounded w-2/3" />
          </div>
          <div className="h-3 bg-muted rounded w-5/6" />
        </div>
      )}

      {duplicateWarning && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>Already Saved</span>
          </div>
          <p className="text-muted-foreground text-xs">
            This link is already saved inside collection:{" "}
            <strong className="text-foreground">{duplicateWarning.folderName}</strong>
          </p>
          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs h-7 px-3 cursor-pointer"
              onClick={onForceSave}
            >
              Save Anyway
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs h-7 cursor-pointer text-muted-foreground"
              onClick={onCancel}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {scrapedData && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center gap-3 text-xs">
          <div className="h-8 w-8 rounded-md bg-card flex items-center justify-center border border-border flex-shrink-0">
            {scrapedData.iconUrl ? (
              <img src={scrapedData.iconUrl} alt="Favicon" className="h-5 w-5 object-contain" />
            ) : (
              <Check className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div className="truncate flex-1">
            <div className="font-medium text-foreground truncate">{scrapedData.title}</div>
            <div className="text-xs font-mono text-muted-foreground truncate">
              Saved to{" "}
              {folders.find((f) => f.id === selectedFolderId)?.name || "Unsorted (Inbox)"}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </>
  );
}
