"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DEFAULT_FOLDER_COLOR, STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { ActivityHeatmap365 } from "@/components/home/activity-heatmap-365";
import { BookmarkItemsView, type WidgetItemLimit, type WidgetViewMode } from "@/components/home/dashboard-widget-box";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { VizChart } from "@/components/viz/viz-chart";
import { ObservablePlotView } from "@/components/viz/observable-plot-view";
import { computePlotData } from "@/lib/viz/plot-engine";
import type { VizConfig } from "@/lib/viz";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { FolderFilter, TabVisual } from "./folder-visual-types";

interface EngagementTier {
  key: string;
  tier: string;
  count: number;
  percentage: number;
  color: string;
}

function formatTimeAgo(dateVal?: string | number | Date | null): string {
  if (!dateVal) return "Never";
  const d = new Date(dateVal);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function FolderVisualCardBody({
  viz,
  folderId,
  bookmarks,
  folders,
  activeFilter,
  sitesList,
  activeLimit,
  viewMode,
  tagData,
  engagementData,
  selectedEngagementTier,
  activeTierBookmarks,
  onSetEngagementTier,
  onSelectDomain,
  onSelectTag,
  onFilterChange,
  onOpenPreview,
  onEditBookmark,
  onToggleFavorite,
  onToggleArchive,
  onDeleteBookmark,
}: {
  viz: TabVisual;
  folderId: string;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  activeFilter: FolderFilter | null;
  sitesList: BookmarkWithDetails[];
  activeLimit: WidgetItemLimit;
  viewMode: WidgetViewMode;
  tagData: Array<{ tag: string; rawName: string; count: number; percentage: number }>;
  engagementData: { tiers: EngagementTier[] };
  selectedEngagementTier: string | null;
  activeTierBookmarks: BookmarkWithDetails[];
  onSetEngagementTier: React.Dispatch<React.SetStateAction<string | null>>;
  onSelectDomain: (domain: string) => void;
  onSelectTag: (tag: string) => void;
  onFilterChange: (filter: FolderFilter | null) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: ((bm: BookmarkWithDetails) => void) | ((id: string, title?: string) => void);
}) {
  const isSiteKind = viz.kind === "sites" || Boolean(viz.siteConfig);

  const getParentName = (bm: BookmarkWithDetails) => {
    if (!bm.folderId) return "Unsorted";
    return folders.find((f) => f.id === bm.folderId)?.name || "Folder";
  };

  return (
    <div className="p-2 flex-1 min-h-0 h-full flex flex-col overflow-hidden">
      {isSiteKind && (
        <div className="flex-1 min-h-0 overflow-y-auto mk-scroll">
          <BookmarkItemsView
            items={sitesList}
            mode={viewMode}
            limit={activeLimit}
            emptyMessage={`No ${viz.title.toLowerCase()} recorded in this folder yet.`}
            onOpenPreview={onOpenPreview}
            onEditBookmark={onEditBookmark}
            onToggleFavorite={onToggleFavorite}
            onToggleArchive={onToggleArchive}
            onDeleteBookmark={onDeleteBookmark}
            handleSiteVisit={(bm) => window.open(bm.url, "_blank")}
            formatTimeAgo={formatTimeAgo}
            getParentName={getParentName}
          />
        </div>
      )}

      {viz.kind === "plot" && (
        <div className="h-56 w-full flex-1">
          <ObservablePlotView
            data={computePlotData(bookmarks, folders, {
              type: viz.plotConfig?.type || "barX",
              dimension: viz.plotConfig?.dimension || "domain",
              measure: viz.plotConfig?.measure || "count",
              group: viz.plotConfig?.group || "none",
              transform: viz.plotConfig?.transform || "raw",
              sortOrder: viz.plotConfig?.sortOrder || "desc",
              limit: viz.plotConfig?.limit ?? 10,
              colorScheme: viz.plotConfig?.colorScheme || "tableau10",
              curve: viz.plotConfig?.curve || "natural",
              showGrid: viz.plotConfig?.showGrid ?? true,
              showTip: viz.plotConfig?.showTip ?? true,
              showLegend: viz.plotConfig?.showLegend ?? false,
              filters: viz.plotConfig?.filters,
            })}
            config={{
              type: viz.plotConfig?.type || "barX",
              x: viz.plotConfig?.type === "barX" || viz.plotConfig?.type === "stackedBarX" ? "value" : "dimension",
              y: viz.plotConfig?.type === "barX" || viz.plotConfig?.type === "stackedBarX" ? "dimension" : "value",
              z: viz.plotConfig?.group && viz.plotConfig?.group !== "none" ? "group" : undefined,
              fill: DEFAULT_FOLDER_COLOR,
              stroke: DEFAULT_FOLDER_COLOR,
              colorScheme: viz.plotConfig?.colorScheme || "tableau10",
              curve: viz.plotConfig?.curve || "natural",
              grid: viz.plotConfig?.showGrid ?? true,
              tip: viz.plotConfig?.showTip ?? true,
              legend: viz.plotConfig?.showLegend ?? false,
              crosshair: true,
              height: 220,
            }}
          />
        </div>
      )}

      {viz.kind === "tags" && (
        <div className="space-y-3 flex-1">
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={tagData.slice(0, 14)}
                margin={{ top: 5, right: 10, left: -25, bottom: 0 }}
                onClick={(e) => {
                  const payload = (e as { activePayload?: Array<{ payload?: { rawName?: string } }> } | undefined)?.activePayload;
                  const rawName = payload?.[0]?.payload?.rawName;
                  if (rawName) onSelectTag(rawName);
                }}
              >
                <defs>
                  <linearGradient id={`tagAreaGradFolder_${viz.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={STUDIO_ACCENTS.tagAreaAccent} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={STUDIO_ACCENTS.tagAreaAccent} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.06} />
                <XAxis dataKey="tag" tick={{ fontSize: 10 }} stroke={STUDIO_ACCENTS.axisMuted} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} stroke={STUDIO_ACCENTS.axisMuted} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload?.[0]) {
                      const d = payload[0].payload as { tag: string; count: number; percentage: number };
                      return (
                        <div className="rounded border border-border bg-popover p-2 text-xs shadow text-popover-foreground">
                          <div className="font-semibold">{d.tag}</div>
                          <div>
                            {d.count} sites ({d.percentage}%)
                          </div>
                          <div className="text-3xs text-primary">Click to filter below</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke={STUDIO_ACCENTS.tagAreaAccent}
                  fill={`url(#tagAreaGradFolder_${viz.id})`}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pt-1">
            {tagData.map((t) => {
              const isSel = activeFilter?.type === "tag" && activeFilter.value.toLowerCase() === t.rawName.toLowerCase();
              return (
                <button
                  key={t.rawName}
                  type="button"
                  onClick={() => onSelectTag(t.rawName)}
                  className={`px-2 py-0.5 rounded-md text-2xs font-mono flex items-center gap-1 cursor-pointer transition-colors ${
                    isSel
                      ? "bg-primary text-primary-foreground font-semibold shadow-surface"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border/60"
                  }`}
                >
                  <span>#{t.rawName}</span>
                  <span className="text-3xs opacity-75">({t.count})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {viz.kind === "engagement" && (
        <div className="space-y-3 flex-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {engagementData.tiers.map((tier) => (
              <button
                key={tier.key}
                type="button"
                onClick={() => onSetEngagementTier((prev) => (prev === tier.key ? null : tier.key))}
                className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                  selectedEngagementTier === tier.key
                    ? "border-primary bg-primary/10 shadow-surface"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <span className="text-3xs text-muted-foreground block truncate">{tier.tier}</span>
                <span className="text-sm font-semibold text-foreground font-mono">{tier.count}</span>
              </button>
            ))}
          </div>
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={engagementData.tiers}
                margin={{ top: 5, right: 10, left: -25, bottom: 0 }}
                onClick={(e) => {
                  const payload = (e as { activePayload?: Array<{ payload?: { key?: string } }> } | undefined)?.activePayload;
                  const key = payload?.[0]?.payload?.key;
                  if (key) onSetEngagementTier(key);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.06} />
                <XAxis dataKey="tier" tick={{ fontSize: 10 }} stroke={STUDIO_ACCENTS.axisMuted} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} stroke={STUDIO_ACCENTS.axisMuted} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {engagementData.tiers.map((entry, idx) => (
                    <Cell key={`tier-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {selectedEngagementTier && (
            <div className="rounded-lg border border-border bg-card p-2.5 space-y-1.5 mk-fade-in">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>
                  {selectedEngagementTier.toUpperCase()} Sites ({activeTierBookmarks.length})
                </span>
                <button type="button" onClick={() => onSetEngagementTier(null)} aria-label="Close tier preview" className="text-muted-foreground hover:text-foreground">
                  <X className="h-3 w-3" />
                </button>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {activeTierBookmarks.slice(0, 20).map((bm) => (
                  <button
                    type="button"
                    key={bm.id}
                    onClick={() => onOpenPreview?.(bm)}
                    className="w-full text-left flex items-center justify-between p-1 rounded hover:bg-secondary cursor-pointer text-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="truncate">{bm.title}</span>
                    <span className="font-mono text-muted-foreground shrink-0">{bm.visitCount || 0} visits</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {viz.kind === "wall" && (
        <div className="space-y-2 flex-1">
          <div className="text-2xs text-muted-foreground font-mono flex items-center justify-between">
            <span>Favicon Matrix ({bookmarks.length} sites)</span>
            <span>Click icon to preview</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 gap-2 max-h-56 overflow-y-auto p-1">
            {(typeof activeLimit === "number" ? bookmarks.slice(0, activeLimit) : bookmarks).map((bm) => (
              <button
                type="button"
                key={bm.id}
                onClick={() => (onOpenPreview ? onOpenPreview(bm) : window.open(bm.url, "_blank"))}
                className="p-2 rounded-lg border border-border bg-card hover:bg-secondary hover:border-primary/50 flex flex-col items-center justify-center gap-1 transition-colors group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title={`${bm.title} (${bm.domain})`}
                aria-label={`${bm.title} (${bm.domain})`}
              >
                <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-6 w-6 rounded object-contain" />
                <span className="text-3xs font-mono text-muted-foreground truncate w-full text-center">
                  {bm.domain.split(".")[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {viz.kind === "heatmap" && (
        <div className="w-full flex-1 min-h-[220px]">
          <ActivityHeatmap365 bookmarks={bookmarks} onOpenPreview={onOpenPreview} bare={true} />
        </div>
      )}

      {viz.kind === "graph" && (
        <div className="w-full h-full min-h-0 flex-1 flex flex-col overflow-hidden">
          <KnowledgeGraph
            mode={viz.intelConfig?.folderId ? "folder" : folderId.startsWith("page_") ? "global" : "folder"}
            folderId={viz.intelConfig?.folderId || (folderId.startsWith("page_") ? undefined : folderId)}
            depth={viz.intelConfig?.graphDepth ?? viz.graphDepth ?? 2}
            onlyFavorites={viz.intelConfig?.onlyFavorites ?? false}
            onlyAlive={viz.intelConfig?.onlyAlive ?? false}
            excludeArchived={viz.intelConfig?.excludeArchived ?? true}
            showControls={false}
            onSelectDomain={onSelectDomain}
            className="w-full h-full border-0"
          />
        </div>
      )}

      {(!viz.kind || viz.kind === "chart") && (
        <div className="flex-1">
          <VizChart
            config={viz.chartConfig || (viz as unknown as VizConfig)}
            bookmarks={bookmarks}
            folders={folders}
            height={180}
            onSelectDomain={onSelectDomain}
            onSelectTag={onSelectTag}
            onSelectFolder={(fId) => onFilterChange(fId ? { type: "folder", value: fId } : null)}
            bare={true}
          />
        </div>
      )}

      <div className="pt-2 flex items-center justify-between text-3xs font-mono text-muted-foreground border-t border-border/40 mt-2">
        <span>Click visual to filter</span>
        <span>{String(viz.kind || (viz.chartConfig?.chartType ?? "chart")).toUpperCase()}</span>
      </div>
    </div>
  );
}
