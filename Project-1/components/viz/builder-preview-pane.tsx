"use client";

import * as React from "react";
import { AlertCircle, Eye } from "lucide-react";
import { ObservablePlotView } from "./observable-plot-view";
import { VizChart } from "./viz-chart";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { BookmarkItemsView } from "@/components/home/dashboard-widget-box";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { VizConfig } from "@/lib/viz";
import type { PlotCapabilityMeta } from "@/lib/viz/builder-catalog";
import { ENGAGEMENT_TIERS } from "@/lib/viz/builder-catalog";
import type { ModalFormat } from "@/lib/use-resizable-modal";
import type { VisualBuilderState } from "./builder-state";

interface BuilderPreviewPaneProps {
  modalFormat: ModalFormat;
  state: VisualBuilderState;
  activeCategoryLabel: string;
  activeValidation: { valid: boolean; errors: string[] };
  plotMeta: PlotCapabilityMeta;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  previewSiteItems: BookmarkWithDetails[];
  previewPlotData: Array<Record<string, unknown>>;
  previewChartConfig: VizConfig;
  filteredIntelBookmarks: BookmarkWithDetails[];
  intelTagItems: Array<{ name: string; count: number }>;
  intelEngagementCounts: {
    frequent: number;
    active: number;
    occasional: number;
    dormant: number;
  };
  intelWallItems: BookmarkWithDetails[];
}

export function BuilderPreviewPane({
  modalFormat,
  state,
  activeCategoryLabel,
  activeValidation,
  plotMeta,
  bookmarks,
  folders,
  previewSiteItems,
  previewPlotData,
  previewChartConfig,
  filteredIntelBookmarks,
  intelTagItems,
  intelEngagementCounts,
  intelWallItems,
}: BuilderPreviewPaneProps) {
  return (
    <div
      className={`${
        modalFormat === "vertical" ? "w-full min-h-85" : "md:col-span-7 h-full min-h-0"
      } flex flex-col rounded-xl border border-border bg-background p-4 overflow-hidden shadow-inner`}
    >
      <div className="flex items-center justify-between border-b border-border/60 pb-2.5 mb-3 shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Eye className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-foreground truncate">
              Live Interactive Preview — {state.title || "Untitled Visual"}
            </div>
            <div className="text-3xs text-muted-foreground truncate">{activeCategoryLabel}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-3xs font-mono text-muted-foreground px-2 py-0.5 rounded bg-secondary border border-border/50">
            {state.activeTab === "sites"
              ? `${previewSiteItems.length} sites`
              : state.activeTab === "plot"
              ? `${previewPlotData.length} points`
              : state.activeTab === "chart"
              ? `${state.chartType === "number" ? "KPI" : `Top ${state.chartLimit}`}`
              : `${filteredIntelBookmarks.length} sites`}
          </span>
          <span className="text-3xs font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-secondary border border-border/50 hidden sm:inline">
            {state.colSpan}/12 • {state.rowSpan === 2 ? "2x" : "1x"}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center mk-scroll">
        {!activeValidation.valid ? (
          <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 space-y-2">
            <AlertCircle className="h-6 w-6 text-amber-500" />
            <p className="text-xs font-semibold text-foreground">Configuration Incomplete</p>
            <p className="text-2xs text-muted-foreground max-w-sm">{activeValidation.errors[0]}</p>
          </div>
        ) : state.activeTab === "sites" ? (
          previewSiteItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border bg-secondary/10 space-y-1">
              <p className="text-xs font-semibold text-foreground">No Matching Bookmarks</p>
              <p className="text-2xs text-muted-foreground">
                Try selecting another source, folder, or tag.
              </p>
            </div>
          ) : (
            <div className="w-full h-full">
              <BookmarkItemsView
                items={previewSiteItems}
                mode={state.siteViewMode}
                limit={state.siteLimit}
                emptyMessage="No sites match this configuration."
              />
            </div>
          )
        ) : state.activeTab === "plot" ? (
          previewPlotData.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border bg-secondary/10 space-y-1">
              <p className="text-xs font-semibold text-foreground">No Plot Data Available</p>
              <p className="text-2xs text-muted-foreground">
                No bookmarks match your current filters.
              </p>
            </div>
          ) : (
            <div className="w-full">
              <ObservablePlotView
                data={previewPlotData as Array<{ dimension: string; value: number; group?: string; count?: number }>}
                config={{
                  type: state.plotType,
                  x: state.plotType === "stackedBarX" ? "value" : "dimension",
                  y: state.plotType === "stackedBarX" ? "dimension" : "value",
                  z:
                    plotMeta.requiresGroup && state.plotGroup !== "none" ? "group" : undefined,
                  height: 300,
                  colorScheme: state.plotColorScheme,
                  curve: state.plotCurve,
                  grid: state.plotShowGrid,
                  tip: state.plotShowTip,
                  legend: state.plotShowLegend,
                }}
              />
            </div>
          )
        ) : state.activeTab === "chart" ? (
          <div className="w-full">
            <VizChart
              config={previewChartConfig}
              bookmarks={bookmarks}
              folders={folders}
              height={290}
              bare={true}
            />
          </div>
        ) : (
          <div className="w-full h-full">
            {state.intelType === "tags" && (
              <div className="space-y-2">
                <p className="text-3xs text-muted-foreground">
                  Weighted tag pills ({intelTagItems.length} tags shown). Multi-tagged bookmarks count toward each tag.
                </p>
                <div className="flex flex-wrap gap-1.5 p-3 rounded-xl border border-border/60 bg-secondary/15">
                  {intelTagItems.length === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      No tags match the selected filters.
                    </span>
                  ) : (
                    intelTagItems.map((t) => (
                      <span
                        key={t.name}
                        className="px-2.5 py-1 rounded-md text-xs font-mono bg-card border border-border/70 flex items-center gap-1.5"
                      >
                        <span>#{t.name}</span>
                        <span className="text-3xs text-muted-foreground">({t.count})</span>
                      </span>
                    ))
                  )}
                </div>
              </div>
            )}

            {state.intelType === "engagement" && (
              <div className="space-y-3">
                <p className="text-2xs text-muted-foreground">
                  Active bookmarks segmented into four non-overlapping visit frequency tiers:
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {ENGAGEMENT_TIERS.map((tier) => (
                    <div key={tier.key} className={`p-3 rounded-xl border ${tier.bg} text-center`}>
                      <span className={`text-xs font-mono font-bold block ${tier.color}`}>
                        {tier.label}
                      </span>
                      <span className="text-2xl font-bold font-mono text-foreground block my-1">
                        {intelEngagementCounts[tier.key]}
                      </span>
                      <span className="text-3xs text-muted-foreground">sites</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {state.intelType === "wall" && (
              <div
                className={`grid gap-1.5 p-2 rounded-xl border border-border/60 bg-secondary/15 max-h-85 overflow-y-auto ${
                  state.intelWallDensity === "compact"
                    ? "grid-cols-8 sm:grid-cols-10"
                    : state.intelWallDensity === "cozy"
                    ? "grid-cols-4 sm:grid-cols-5"
                    : "grid-cols-6 sm:grid-cols-8"
                }`}
              >
                {intelWallItems.length === 0 ? (
                  <div className="col-span-full py-8 text-center text-xs text-muted-foreground">
                    No sites match the selected filters.
                  </div>
                ) : (
                  intelWallItems.map((bm) => (
                    <div
                      key={bm.id}
                      className="p-1.5 rounded-lg bg-card border border-border flex flex-col items-center justify-center gap-1"
                      title={`${bm.title} (${bm.visitCount || 0} visits)`}
                    >
                      <BookmarkIcon
                        src={bm.iconUrl}
                        alt={bm.title}
                        domain={bm.domain}
                        className={
                          state.intelWallDensity === "cozy"
                            ? "h-6 w-6 object-contain"
                            : "h-4 w-4 object-contain"
                        }
                      />
                      <span className="text-3xs font-mono text-muted-foreground truncate w-full text-center">
                        {bm.domain?.split(".")[0] || "site"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {state.intelType === "graph" && (
              <div className="w-full h-85 rounded-xl overflow-hidden border border-border">
                <KnowledgeGraph
                  mode={state.intelScopeFolderId !== "all" ? "folder" : "global"}
                  folderId={state.intelScopeFolderId !== "all" ? state.intelScopeFolderId : undefined}
                  depth={state.intelGraphDepth}
                  onlyFavorites={state.intelOnlyFavorites}
                  onlyAlive={state.intelOnlyAlive}
                  excludeArchived={state.intelExcludeArchived}
                  showControls={false}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
