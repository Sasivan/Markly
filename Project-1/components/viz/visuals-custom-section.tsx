"use client";

import * as React from "react";
import { BarChart3, FolderPlus, Layers, LayoutGrid, Pin, RotateCcw, Sparkles, Tag as TagIcon, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { DashboardWidgetBox, BookmarkItemsView } from "@/components/home/dashboard-widget-box";
import { ActivityHeatmap365 } from "@/components/home/activity-heatmap-365";
import { VizChart } from "./viz-chart";
import { ObservablePlotView } from "./observable-plot-view";
import { computePlotData } from "@/lib/viz/plot-engine";
import type { VizConfig } from "@/lib/viz";
import type { HomeSiteConfig, HomeWidgetConfig } from "@/components/home/home-layout-defaults";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { UniversalVisualConfig, VisualCategory } from "./builder-types";
import type { ExportTargetVisual, PinVisualPayload } from "./use-visuals-page";
import { INITIAL_CORE_VISUALS } from "./use-visuals-page";

function filterAndSortSites(bookmarks: BookmarkWithDetails[], folders: FolderType[], siteCfg: HomeSiteConfig) {
  let siteItems = bookmarks.filter((b) => !b.isArchived);
  if (siteCfg.source === "favorites") siteItems = siteItems.filter((b) => b.isFavorite);
  else if (siteCfg.source === "recent") {
    siteItems = [...siteItems].sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
  } else if (siteCfg.source === "unsorted") {
    siteItems = siteItems.filter((b) => !b.folderId);
  } else if (siteCfg.source === "folder") {
    if (!siteCfg.folderId) return [];
    const folderIds = new Set<string>([siteCfg.folderId]);
    if (siteCfg.includeSubfolders) {
      const addChildren = (parentId: string) => {
        for (const f of folders) {
          if (f.parentId === parentId) {
            folderIds.add(f.id);
            addChildren(f.id);
          }
        }
      };
      addChildren(siteCfg.folderId);
    }
    siteItems = siteItems.filter((b) => b.folderId && folderIds.has(b.folderId));
  } else if (siteCfg.source === "tag") {
    if (!siteCfg.tag) return [];
    const tagLower = siteCfg.tag.toLowerCase();
    siteItems = siteItems.filter((b) =>
      b.tags?.some((t) => (typeof t === "string" ? t : t.name).toLowerCase() === tagLower)
    );
  }

  const sort = siteCfg.sort || siteCfg.sortBy || "recent";
  if (sort === "recent") siteItems.sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
  else if (sort === "created") siteItems.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  else if (sort === "visits") siteItems.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
  else if (sort === "alpha" || sort === "title") siteItems.sort((a, b) => (a.title || "").localeCompare(b.title || ""));

  const limitNum = siteCfg.limit === "all" ? siteItems.length : typeof siteCfg.limit === "number" ? siteCfg.limit : 7;
  return siteItems.slice(0, limitNum);
}

export function VisualsCustomSection({
  bookmarks,
  folders,
  hiddenStudioUnits,
  tagData,
  engagementData,
  customWidgets,
  coreVisualsList,
  onHideStudioUnit,
  onPinAnyVisual,
  onOpenExportTarget,
  onDeleteWidget,
  onEditCustomWidget,
  onDeleteCoreVisual,
  onRestoreCoreVisuals,
  onSelectDomain,
  onSelectTag,
  onSelectFolder,
  onOpenPreview,
}: {
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  hiddenStudioUnits: string[];
  tagData: Array<{ tag: string; rawName: string; count: number; percentage: number }>;
  engagementData: { totalVisits: number; tiers: Array<{ key: string; tier: string; count: number }> };
  customWidgets: HomeWidgetConfig[];
  coreVisualsList: VizConfig[];
  onHideStudioUnit: (id: string) => void;
  onPinAnyVisual: (visual: PinVisualPayload) => Promise<void>;
  onOpenExportTarget: (target: ExportTargetVisual) => void;
  onDeleteWidget: (id: string) => Promise<void>;
  onEditCustomWidget: (cfg: UniversalVisualConfig) => void;
  onDeleteCoreVisual: (id: string) => void;
  onRestoreCoreVisuals: () => void;
  onSelectDomain?: (domain: string) => void;
  onSelectTag?: (tag: string) => void;
  onSelectFolder?: (folderId: string | null) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
}) {
  return (
    <>
      {(!hiddenStudioUnits.includes("unit_tags_cloud") ||
        !hiddenStudioUnits.includes("unit_engagement_spectrum") ||
        !hiddenStudioUnits.includes("unit_favicon_wall")) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Workspace Intelligence Units (Resizable &amp; Modular)</h2>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Drag handles to resize</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {!hiddenStudioUnits.includes("unit_tags_cloud") && (
              <DashboardWidgetBox
                id="unit_tags_cloud"
                tabRef="T4"
                title="Tag Frequency & Topic Cloud"
                icon={<TagIcon className="h-4 w-4 text-muted-foreground" />}
                initialColSpan={4}
                minHeight={260}
                badgeText={`${tagData.length} TAGS`}
                onDeleteWidget={() => onHideStudioUnit("unit_tags_cloud")}
                extraHeaderAction={
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      title="Pin Tag Frequency & Cloud to Dashboard Home"
                      aria-label="Pin Tag Frequency & Cloud to Dashboard Home"
                      onClick={() => onPinAnyVisual({ id: `tags_${Date.now()}`, title: "Tag Frequency & Cloud", kind: "tags" })}
                      className="text-xs h-6 px-1.5 cursor-pointer"
                    >
                      <Pin className="h-2.5 w-2.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      title="Export Tag Frequency & Cloud to folder or page tab"
                      aria-label="Export Tag Frequency & Cloud to folder or page tab"
                      onClick={() => onOpenExportTarget({ id: `tags_${Date.now()}`, title: "Tag Frequency & Cloud", kind: "tags" })}
                      className="text-xs h-6 px-1.5 cursor-pointer text-primary"
                    >
                      <FolderPlus className="h-2.5 w-2.5" />
                    </Button>
                  </div>
                }
              >
                <div className="p-3 space-y-2">
                  <p className="text-2xs text-muted-foreground">Frequency distribution with clickable topic tags for interactive filtering.</p>
                  <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto p-1 bg-secondary/20 rounded-lg border border-border/40">
                    {tagData.slice(0, 24).map((t) => (
                      <span
                        key={t.rawName}
                        onClick={() => onSelectTag?.(t.rawName)}
                        className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground border border-border/60 hover:bg-primary hover:text-primary-foreground cursor-pointer transition-colors"
                      >
                        #{t.rawName} ({t.count})
                      </span>
                    ))}
                  </div>
                </div>
              </DashboardWidgetBox>
            )}

            {!hiddenStudioUnits.includes("unit_engagement_spectrum") && (
              <DashboardWidgetBox
                id="unit_engagement_spectrum"
                tabRef="T4"
                title="Engagement Spectrum Tiers"
                icon={<TrendingUp className="h-4 w-4 text-emerald-500" />}
                initialColSpan={4}
                minHeight={260}
                badgeText={`${engagementData.totalVisits} VISITS`}
                onDeleteWidget={() => onHideStudioUnit("unit_engagement_spectrum")}
                extraHeaderAction={
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      title="Pin Engagement Spectrum to Dashboard Home"
                      aria-label="Pin Engagement Spectrum to Dashboard Home"
                      onClick={() => onPinAnyVisual({ id: `eng_${Date.now()}`, title: "Engagement Spectrum", kind: "engagement" })}
                      className="text-xs h-6 px-1.5 cursor-pointer"
                    >
                      <Pin className="h-2.5 w-2.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      title="Export Engagement Spectrum to folder or page tab"
                      aria-label="Export Engagement Spectrum to folder or page tab"
                      onClick={() => onOpenExportTarget({ id: `eng_${Date.now()}`, title: "Engagement Spectrum", kind: "engagement" })}
                      className="text-xs h-6 px-1.5 cursor-pointer text-primary"
                    >
                      <FolderPlus className="h-2.5 w-2.5" />
                    </Button>
                  </div>
                }
              >
                <div className="p-3 space-y-2">
                  <p className="text-2xs text-muted-foreground">Frequent, Active, Occasional, and Dormant tier segmentation.</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {engagementData.tiers.map((tier) => (
                      <div key={tier.key} className="p-2 rounded-lg border border-border bg-secondary/30 text-xs">
                        <span className="text-3xs text-muted-foreground block truncate">{tier.tier}</span>
                        <span className="font-bold text-foreground font-mono">{tier.count} sites</span>
                      </div>
                    ))}
                  </div>
                </div>
              </DashboardWidgetBox>
            )}

            {!hiddenStudioUnits.includes("unit_favicon_wall") && (
              <DashboardWidgetBox
                id="unit_favicon_wall"
                tabRef="T4"
                title="Visual Favicon Wall"
                icon={<LayoutGrid className="h-4 w-4 text-amber-500" />}
                initialColSpan={4}
                minHeight={260}
                badgeText={`${bookmarks.length} SITES`}
                onDeleteWidget={() => onHideStudioUnit("unit_favicon_wall")}
                extraHeaderAction={
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      title="Pin Visual Favicon Wall to Dashboard Home"
                      aria-label="Pin Visual Favicon Wall to Dashboard Home"
                      onClick={() => onPinAnyVisual({ id: `wall_${Date.now()}`, title: "Visual Favicon Wall", kind: "wall" })}
                      className="text-xs h-6 px-1.5 cursor-pointer"
                    >
                      <Pin className="h-2.5 w-2.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      title="Export Visual Favicon Wall to folder or page tab"
                      aria-label="Export Visual Favicon Wall to folder or page tab"
                      onClick={() => onOpenExportTarget({ id: `wall_${Date.now()}`, title: "Visual Favicon Wall", kind: "wall" })}
                      className="text-xs h-6 px-1.5 cursor-pointer text-primary"
                    >
                      <FolderPlus className="h-2.5 w-2.5" />
                    </Button>
                  </div>
                }
              >
                <div className="p-3 space-y-2">
                  <p className="text-2xs text-muted-foreground">High-density favicon matrix for rapid optical recognition.</p>
                  <div className="grid grid-cols-6 sm:grid-cols-8 gap-1 max-h-36 overflow-y-auto p-1 bg-secondary/20 rounded-lg border border-border/40">
                    {bookmarks.slice(0, 32).map((bm) => (
                      <button
                        type="button"
                        key={bm.id}
                        onClick={() => window.open(bm.url, "_blank")}
                        className="p-1.5 rounded bg-card border border-border flex items-center justify-center cursor-pointer hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        title={bm.title}
                        aria-label={`Open ${bm.title} in new tab`}
                      >
                        <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-4 w-4 object-contain" />
                      </button>
                    ))}
                  </div>
                </div>
              </DashboardWidgetBox>
            )}
          </div>
        </section>
      )}

      {customWidgets.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Your Custom Visuals ({customWidgets.length})</h2>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Live on Dashboard Home</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {customWidgets.map((widget) => {
              const siteCfg = widget.siteConfig || widget.vizConfig?.siteConfig;
              const plotCfg = widget.plotConfig || widget.vizConfig?.plotConfig;
              const intelCfg = widget.intelConfig || widget.vizConfig?.intelConfig;
              const siteItems = siteCfg ? filterAndSortSites(bookmarks, folders, siteCfg) : [];

              return (
                <DashboardWidgetBox
                  key={widget.id}
                  id={widget.id}
                  title={widget.vizConfig?.title || widget.label}
                  icon={<BarChart3 className="h-4 w-4 text-primary" />}
                  initialColSpan={widget.colSpan || 6}
                  minHeight={280}
                  badgeText={String(widget.category || (siteCfg ? "sites" : plotCfg ? "plot" : intelCfg ? "intel" : "chart")).toUpperCase()}
                  viewMode={siteCfg ? siteCfg.viewMode || "grid" : undefined}
                  availableViews={siteCfg ? ["cards", "grid", "list", "table", "compact"] : undefined}
                  onDeleteWidget={() => onDeleteWidget(widget.id)}
                  onEditWidget={() => {
                    onEditCustomWidget({
                      id: widget.id,
                      title: widget.vizConfig?.title || widget.label,
                      category: (widget.category || (siteCfg ? "sites" : plotCfg ? "plot" : intelCfg ? "intel" : "chart")) as VisualCategory,
                      colSpan: widget.colSpan || 6,
                      rowSpan: widget.rowSpan || (widget.span === "2" ? 2 : 1),
                      icon: widget.icon,
                      color: widget.color,
                      siteConfig: siteCfg,
                      plotConfig: plotCfg,
                      chartConfig: widget.chartConfig || widget.vizConfig,
                      intelConfig: intelCfg,
                    });
                  }}
                  extraHeaderAction={
                    widget.vizConfig ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onOpenExportTarget({
                            id: widget.id,
                            title: widget.vizConfig?.title || widget.label,
                            kind: "chart",
                            chartConfig: widget.vizConfig,
                          })
                        }
                        className="text-xs h-6 px-1.5 cursor-pointer text-primary"
                      >
                        <FolderPlus className="h-3 w-3 mr-1" />
                        <span>+ Folder</span>
                      </Button>
                    ) : undefined
                  }
                >
                  <div className="p-3">
                    {siteCfg ? (
                      <BookmarkItemsView items={siteItems} mode={siteCfg.viewMode || "grid"} onOpenPreview={onOpenPreview} />
                    ) : plotCfg ? (
                      <ObservablePlotView
                        data={computePlotData(bookmarks, folders, {
                          type: plotCfg.type || "barX",
                          dimension: plotCfg.dimension || "domain",
                          measure: plotCfg.measure || "count",
                          group: plotCfg.group || "none",
                          transform: plotCfg.transform || "raw",
                          sortOrder: plotCfg.sortOrder || "desc",
                          limit: plotCfg.limit ?? 10,
                          colorScheme: plotCfg.colorScheme || "tableau10",
                          curve: plotCfg.curve || "natural",
                          showGrid: plotCfg.showGrid ?? true,
                          showTip: plotCfg.showTip ?? true,
                          showLegend: plotCfg.showLegend ?? false,
                          filters: plotCfg.filters,
                        })}
                        config={{
                          ...plotCfg,
                          type: plotCfg.type || "barX",
                          x: plotCfg.type === "barX" || plotCfg.type === "stackedBarX" ? "value" : "dimension",
                          y: plotCfg.type === "barX" || plotCfg.type === "stackedBarX" ? "dimension" : "value",
                          z: plotCfg.group && plotCfg.group !== "none" ? "group" : undefined,
                          height: 220,
                          colorScheme: plotCfg.colorScheme || "tableau10",
                          curve: plotCfg.curve || "natural",
                          grid: plotCfg.showGrid ?? true,
                          tip: plotCfg.showTip ?? true,
                          legend: plotCfg.showLegend ?? false,
                        }}
                      />
                    ) : intelCfg?.type === "heatmap" || widget.category === "heatmap" ? (
                      <div className="w-full min-h-56">
                        <ActivityHeatmap365 bookmarks={bookmarks} onOpenPreview={onOpenPreview} bare={true} />
                      </div>
                    ) : intelCfg?.type === "engagement" || widget.category === "engagement" ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        {engagementData.tiers.map((tier) => (
                          <div key={tier.key} className="p-2 rounded-lg border border-border bg-secondary/30 text-xs">
                            <span className="text-3xs text-muted-foreground block truncate">{tier.tier}</span>
                            <span className="font-bold text-foreground font-mono">{tier.count} sites</span>
                          </div>
                        ))}
                      </div>
                    ) : intelCfg?.type === "wall" || widget.category === "wall" ? (
                      <div className="grid grid-cols-6 sm:grid-cols-8 gap-1 max-h-44 overflow-y-auto p-1 bg-secondary/20 rounded-lg border border-border/40">
                        {bookmarks.slice(0, intelCfg?.wallLimit || 32).map((bm) => (
                          <button
                            type="button"
                            key={bm.id}
                            onClick={() => onOpenPreview?.(bm)}
                            className="p-1.5 rounded bg-card border border-border flex items-center justify-center cursor-pointer hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            title={bm.title}
                            aria-label={`Preview ${bm.title}`}
                          >
                            <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-4 w-4 object-contain" />
                          </button>
                        ))}
                      </div>
                    ) : intelCfg?.type === "graph" || widget.category === "graph" ? (
                      <div className="w-full h-48 rounded-lg overflow-hidden border border-border">
                        <KnowledgeGraph
                          mode={intelCfg?.folderId ? "folder" : "global"}
                          folderId={intelCfg?.folderId}
                          depth={intelCfg?.graphDepth ?? 2}
                          onlyFavorites={intelCfg?.onlyFavorites ?? false}
                          onlyAlive={intelCfg?.onlyAlive ?? false}
                          excludeArchived={intelCfg?.excludeArchived ?? true}
                          showControls={false}
                          onSelectDomain={onSelectDomain}
                        />
                      </div>
                    ) : intelCfg?.type === "tags" || widget.category === "tags" ? (
                      <div className="flex flex-wrap gap-1.5 p-2 bg-secondary/15 rounded-lg border border-border/40">
                        {tagData.slice(0, intelCfg?.tagLimit || 20).map((t) => (
                          <button
                            key={t.rawName}
                            type="button"
                            onClick={() => onSelectTag?.(t.rawName)}
                            className="px-2 py-0.5 rounded-md text-xs font-mono bg-secondary hover:bg-secondary/80 text-foreground border border-border/60 flex items-center gap-1 cursor-pointer"
                          >
                            <span>#{t.rawName}</span>
                            <span className="text-3xs text-muted-foreground">({t.count})</span>
                          </button>
                        ))}
                      </div>
                    ) : widget.vizConfig ? (
                      <VizChart
                        config={widget.vizConfig}
                        bookmarks={bookmarks}
                        folders={folders}
                        height={200}
                        onSelectDomain={onSelectDomain}
                        onSelectTag={onSelectTag}
                        onSelectFolder={onSelectFolder}
                        bare={true}
                      />
                    ) : null}
                  </div>
                </DashboardWidgetBox>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Core Workspace Visuals Library ({coreVisualsList.length})</h2>
          </div>
          {coreVisualsList.length < INITIAL_CORE_VISUALS.length && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRestoreCoreVisuals}
              className="text-xs h-7 cursor-pointer gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Restore Core Visuals</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          {coreVisualsList.map((viz) => (
            <DashboardWidgetBox
              key={viz.id}
              id={viz.id}
              title={viz.title}
              icon={<BarChart3 className="h-4 w-4 text-primary" />}
              initialColSpan={6}
              minHeight={280}
              onDeleteWidget={() => onDeleteCoreVisual(viz.id)}
              extraHeaderAction={
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    title={`Pin ${viz.title} to Dashboard Home`}
                    aria-label={`Pin ${viz.title} to Dashboard Home`}
                    onClick={() => onPinAnyVisual({ id: viz.id, title: viz.title, kind: "chart", chartConfig: viz })}
                    className="text-xs h-6 px-1.5 cursor-pointer"
                  >
                    <Pin className="h-2.5 w-2.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    title={`Export ${viz.title} to folder or page tab`}
                    aria-label={`Export ${viz.title} to folder or page tab`}
                    onClick={() => onOpenExportTarget({ id: viz.id, title: viz.title, kind: "chart", chartConfig: viz })}
                    className="text-xs h-6 px-1.5 cursor-pointer text-primary"
                  >
                    <FolderPlus className="h-2.5 w-2.5" />
                  </Button>
                </div>
              }
            >
              <div className="p-3">
                <VizChart
                  config={viz}
                  bookmarks={bookmarks}
                  folders={folders}
                  height={200}
                  onSelectDomain={onSelectDomain}
                  onSelectTag={onSelectTag}
                  onSelectFolder={onSelectFolder}
                  bare={true}
                />
              </div>
            </DashboardWidgetBox>
          ))}
        </div>
      </section>
    </>
  );
}
