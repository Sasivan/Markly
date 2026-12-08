"use client";

import * as React from "react";
import { Tag } from "lucide-react";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { ActivityHeatmap365 } from "@/components/home/activity-heatmap-365";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { IntelVariationType } from "./intelligence-systems-studio-box";

export function IntelStudioPreview({
  intelType,
  selectedFolderFilter,
  graphDepth,
  wallDensity,
  accentColor,
  filteredBookmarks,
  folders,
  computedTags,
  computedDomains,
  computedHealth,
}: {
  intelType: IntelVariationType;
  selectedFolderFilter: string;
  graphDepth: number;
  wallDensity: "compact" | "standard" | "cozy";
  accentColor: string;
  filteredBookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  computedTags: Array<{ name: string; count: number }>;
  computedDomains: Array<{
    domain: string;
    count: number;
    visits: number;
    iconUrl?: string | null;
    sampleSites: BookmarkWithDetails[];
  }>;
  computedHealth: {
    alive: number;
    broken: number;
    unchecked: number;
    total: number;
    alivePct: number;
    brokenPct: number;
    uncheckedPct: number;
  };
}) {
  if (intelType === "graph") {
    return (
      <div className="w-full h-full min-h-90 flex-1 flex flex-col">
        <KnowledgeGraph
          mode={selectedFolderFilter !== "all" ? "folder" : "global"}
          folderId={selectedFolderFilter !== "all" ? selectedFolderFilter : undefined}
          depth={graphDepth}
        />
      </div>
    );
  }

  if (intelType === "tree") {
    return (
      <div className="w-full h-full min-h-60 p-3 overflow-y-auto space-y-2 min-w-0">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground pb-1.5 border-b border-border">
          <span>Folder Collections Hierarchy ({folders.length})</span>
          <span className="text-3xs text-muted-foreground/80 font-mono">
            Use dedicated Folder Tree box for interactive visual nesting
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1 min-w-0">
          {folders.map((f) => {
            const count = filteredBookmarks.filter((b) => b.folderId === f.id).length;
            const subfolders = folders.filter((sub) => sub.parentId === f.id);
            return (
              <div
                key={f.id}
                className="p-2.5 rounded-xl border border-border bg-card/80 flex flex-col justify-between gap-1 shadow-surface min-w-0 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-xs truncate">
                    <FolderIconRenderer icon={f.icon} color={f.color || undefined} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </span>
                  <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-primary font-semibold shrink-0">
                    {count} sites
                  </span>
                </div>
                {subfolders.length > 0 && (
                  <div className="text-3xs text-muted-foreground pl-2.5 border-l-2 border-primary/40 truncate min-w-0">
                    ↳ {subfolders.length} subfolders: {subfolders.map((s) => s.name).join(", ")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (intelType === "heatmap") {
    return (
      <div className="w-full p-2">
        <ActivityHeatmap365 bookmarks={filteredBookmarks} bare />
      </div>
    );
  }

  if (intelType === "tags") {
    return (
      <div className="w-full flex flex-wrap gap-1.5 p-4 max-h-64 overflow-y-auto">
        {computedTags.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground w-full">No tags found for current criteria.</div>
        ) : (
          computedTags.map((t) => (
            <span
              key={t.name}
              className="px-2.5 py-1 rounded-lg bg-secondary/80 border border-border text-xs font-medium flex items-center gap-1.5 hover:border-primary/50 cursor-pointer shadow-surface"
            >
              <Tag className="h-3 w-3" style={{ color: accentColor }} />
              <span>{t.name}</span>
              <span className="text-3xs font-mono text-muted-foreground bg-background px-1 rounded">{t.count}</span>
            </span>
          ))
        )}
      </div>
    );
  }

  if (intelType === "domains") {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 w-full max-h-72 overflow-y-auto p-2">
        {computedDomains.map((dom) => (
          <div key={dom.domain} className="p-2.5 rounded-xl border border-border bg-card/80 text-xs flex flex-col justify-between gap-1 shadow-surface">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={dom.iconUrl || `https://www.google.com/s2/favicons?domain=${dom.domain}&sz=32`}
                  alt=""
                  className="h-4 w-4 rounded shrink-0"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
                <span className="font-bold text-xs truncate">{dom.domain}</span>
              </div>
              <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold shrink-0">
                {dom.count} sites
              </span>
            </div>
            <div className="text-3xs text-muted-foreground truncate">
              {dom.visits} total visits • {dom.sampleSites.map((s) => s.title).join(" • ")}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (intelType === "health") {
    return (
      <div className="w-full p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Alive (200 OK)</span>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">{computedHealth.alivePct}%</span>
            </div>
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">{computedHealth.alive}</span>
            <span className="text-3xs text-muted-foreground">Active accessible bookmarks</span>
          </div>

          <div className="p-3 rounded-xl border border-destructive/30 bg-destructive/10 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-destructive">Broken / Error</span>
              <span className="text-xs font-mono font-bold text-destructive">{computedHealth.brokenPct}%</span>
            </div>
            <span className="text-xl font-semibold text-destructive">{computedHealth.broken}</span>
            <span className="text-3xs text-muted-foreground">Unreachable or dead links</span>
          </div>

          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Unchecked / Fresh</span>
              <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">{computedHealth.uncheckedPct}%</span>
            </div>
            <span className="text-xl font-black text-amber-600 dark:text-amber-400">{computedHealth.unchecked}</span>
            <span className="text-3xs text-muted-foreground">Pending health verification</span>
          </div>
        </div>

        <div className="w-full bg-secondary h-2.5 rounded-full overflow-hidden flex">
          <div className="bg-emerald-500 h-full" style={{ width: `${computedHealth.alivePct}%` }} />
          <div className="bg-destructive h-full" style={{ width: `${computedHealth.brokenPct}%` }} />
          <div className="bg-amber-500 h-full" style={{ width: `${computedHealth.uncheckedPct}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`grid ${
        wallDensity === "compact"
          ? "grid-cols-4 sm:grid-cols-8 gap-1.5"
          : wallDensity === "cozy"
          ? "grid-cols-2 sm:grid-cols-4 gap-3"
          : "grid-cols-3 sm:grid-cols-6 gap-2"
      } w-full max-h-72 overflow-y-auto p-2`}
    >
      {filteredBookmarks.slice(0, 36).map((b) => (
        <div
          key={b.id}
          className="p-2 rounded-xl border border-border bg-card/80 text-xs flex items-center gap-2 truncate shadow-surface hover:border-primary/50 cursor-pointer transition-colors"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={b.iconUrl || `https://www.google.com/s2/favicons?domain=${b.domain}&sz=32`}
            alt=""
            className="h-4 w-4 rounded shrink-0"
            onError={(e) => {
              (e.target as HTMLElement).style.display = "none";
            }}
          />
          <span className="truncate font-medium">{b.title}</span>
        </div>
      ))}
    </div>
  );
}
