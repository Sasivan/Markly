"use client";

import * as React from "react";
import { ArrowRight, Folder as FolderIcon, LayoutGrid, List, Plus, Tag } from "lucide-react";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { Folder as FolderType } from "@/server/db/schema";

export function FolderSubfoldersSection({
  currentFolderId,
  childFolders,
  bookmarksCountMap,
  subfolderViewMode,
  onViewModeChange,
  onSelectFolder,
  onNewSubfolder,
}: {
  currentFolderId: string;
  childFolders: FolderType[];
  bookmarksCountMap: Record<string, number>;
  subfolderViewMode: "chips" | "cards" | "list";
  onViewModeChange: (mode: "chips" | "cards" | "list") => void;
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onNewSubfolder: (parentId: string) => void;
}) {
  if (childFolders.length === 0) return null;

  return (
    <div id="subfolders-zone" className="pt-2.5 border-t border-border space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
          <FolderIcon className="h-3.5 w-3.5" />
          <span>Subfolders</span>
          <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-foreground tabular-nums">
            {childFolders.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNewSubfolder(currentFolderId)}
            className="h-6 px-2 rounded-md border border-dashed border-border hover:bg-secondary text-2xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer transition-colors"
            title="Create new subfolder"
          >
            <Plus className="h-3 w-3" />
            <span>Subfolder</span>
          </button>

          <div className="flex items-center bg-secondary/80 p-0.5 rounded-lg border border-border/50">
            <button
              type="button"
              onClick={() => onViewModeChange("chips")}
              className={`p-1 rounded cursor-pointer transition-colors ${
                subfolderViewMode === "chips"
                  ? "bg-card text-primary shadow-surface font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Chips View (Compact Inline Tags)"
            >
              <Tag className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("cards")}
              className={`p-1 rounded cursor-pointer transition-colors ${
                subfolderViewMode === "cards"
                  ? "bg-card text-primary shadow-surface font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Cards View (Visual Folder Grid)"
            >
              <LayoutGrid className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("list")}
              className={`p-1 rounded cursor-pointer transition-colors ${
                subfolderViewMode === "list"
                  ? "bg-card text-primary shadow-surface font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="List View (Clean Detailed Rows)"
            >
              <List className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {subfolderViewMode === "chips" && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {childFolders.map((child) => {
            const count = bookmarksCountMap[child.id] || 0;
            return (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectFolder(child.id, false)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card hover:bg-secondary text-xs text-foreground hover:text-primary transition-colors cursor-pointer group shadow-surface"
                title={`Filter directly to subfolder ${child.name}`}
              >
                <div
                  className="h-3.5 w-3.5 rounded flex items-center justify-center text-3xs"
                  style={{ backgroundColor: `${child.color}25` }}
                >
                  <FolderIconRenderer icon={child.icon} color={child.color} className="h-2.5 w-2.5" />
                </div>
                <span className="font-medium truncate max-w-36">{child.name}</span>
                <span className="text-3xs font-mono text-muted-foreground bg-muted px-1 rounded tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {subfolderViewMode === "cards" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
          {childFolders.map((child) => {
            const count = bookmarksCountMap[child.id] || 0;
            return (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectFolder(child.id, false)}
                className="w-full text-left p-2.5 rounded-xl border border-border bg-card hover:bg-secondary/40 cursor-pointer transition-colors flex items-center justify-between gap-2 shadow-surface group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center gap-2.5 truncate min-w-0">
                  <div
                    className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${child.color}25` }}
                  >
                    <FolderIconRenderer icon={child.icon} color={child.color} className="h-3.5 w-3.5" />
                  </div>
                  <div className="truncate">
                    <span className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors truncate block">
                      {child.name}
                    </span>
                    <span className="text-3xs text-muted-foreground font-mono tabular-nums">
                      {count} {count === 1 ? "site" : "sites"}
                    </span>
                  </div>
                </div>
                <ArrowRight className="h-3 w-3 text-muted-foreground/40 group-hover:text-foreground shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {subfolderViewMode === "list" && (
        <div className="divide-y divide-border/60 rounded-xl border border-border bg-card overflow-hidden mt-1">
          {childFolders.map((child) => {
            const count = bookmarksCountMap[child.id] || 0;
            return (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectFolder(child.id, false)}
                className="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-secondary/40 cursor-pointer transition-colors text-xs group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="h-5 w-5 rounded-md flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${child.color}25` }}
                  >
                    <FolderIconRenderer icon={child.icon} color={child.color} className="h-3 w-3" />
                  </div>
                  <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                    {child.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-3xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded tabular-nums">
                    {count} {count === 1 ? "site" : "sites"}
                  </span>
                  <ArrowRight className="h-3 w-3 text-muted-foreground/40 group-hover:text-foreground" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
