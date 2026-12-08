"use client";

import * as React from "react";
import { Activity, BarChart3, Bookmark, Layers, Tag, TrendingUp } from "lucide-react";
import { BRAND_COLORS } from "@/lib/theme/palettes";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { ActivityHeatmap365 } from "./activity-heatmap-365";
import {
  DashboardWidgetBox,
  BookmarkItemsView,
  type WidgetItemLimit,
  type WidgetViewMode,
} from "./dashboard-widget-box";
import type { HomeWidgetConfig, HomeWidgetKey, WidgetColSpan } from "./home-layout-modal";
import { VizChart } from "@/components/viz/viz-chart";
import { ObservablePlotStudioBox } from "@/components/viz/observable-plot-studio-box";
import { ClassicChartsStudioBox } from "@/components/viz/classic-charts-studio-box";
import { IntelligenceSystemsStudioBox } from "@/components/viz/intelligence-systems-studio-box";
import { SitesMatrixStudioBox } from "@/components/viz/sites-matrix-studio-box";
import { FolderTreeStudioBox } from "@/components/viz/folder-tree-studio-box";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { ObservablePlotView } from "@/components/viz/observable-plot-view";
import { computePlotData } from "@/lib/viz/plot-engine";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";

interface CustomWidgetRendererProps {
  widget: HomeWidgetConfig;
  bookmarks: BookmarkWithDetails[];
  folders: Folder[];
  topTags: Array<{ name: string; count: number; color: string }>;
  widgetViews: Record<string, WidgetViewMode>;
  widgetItemLimits: Record<string, WidgetItemLimit>;
  isFirst: boolean;
  isLast: boolean;
  onColSpanChange: (id: string, span: WidgetColSpan) => void;
  onRowSpanChange: (id: string, span: 1 | 2) => void;
  onToggleSpan: (id: HomeWidgetKey) => void;
  onMove: (id: HomeWidgetKey, dir: "up" | "down") => void;
  onDragStart: (e: React.DragEvent, id: HomeWidgetKey) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, id: HomeWidgetKey) => void;
  onSetWidgetView: (id: string, mode: WidgetViewMode) => void;
  onSetWidgetLimit: (id: string, lim: WidgetItemLimit) => void;
  onEditWidget: (w: HomeWidgetConfig) => void;
  onDuplicateWidget: (w: HomeWidgetConfig) => void;
  onDeleteWidget: (id: string) => void;
  onSelectFolder: (folderId: string | null) => void;
  onSelectView: (view: "all") => void;
  onSelectDomain?: (domain: string) => void;
  onSelectTag?: (tag: string | null) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: (id: string, title?: string) => void;
}

export function HomeCustomWidgetRenderer(p: CustomWidgetRendererProps) {
  const { widget, bookmarks, folders } = p;
  const wId = String(widget.id || "").replace(/^custom:/, "");
  const wCat = String(widget.category || "");
  const wLabel = String(widget.label || widget.vizConfig?.title || "");

  const studioProps = {
    id: widget.id,
    bookmarks,
    folders,
    initialColSpan: widget.colSpan || 12,
    rowSpan: widget.rowSpan || 2,
    onColSpanChange: (span: WidgetColSpan) => p.onColSpanChange(widget.id, span),
    onRowSpanChange: (span: number) => p.onRowSpanChange(widget.id, span as 1 | 2),
    onDeleteWidget: () => p.onDeleteWidget(widget.id),
  };

  if (wId === "studio_observable_plot" || wCat === "plot_studio" || wId.includes("observable_plot") || wLabel.includes("Observable Plot")) {
    return <ObservablePlotStudioBox key={widget.id} {...studioProps} />;
  }
  if (wId === "studio_classic_charts" || wCat === "chart_studio" || wId.includes("classic_charts") || wLabel.includes("Classic Charts")) {
    return <ClassicChartsStudioBox key={widget.id} {...studioProps} />;
  }
  if (wId === "studio_intel_systems" || wCat === "intel_studio" || wId.includes("intel_systems") || wId.includes("intel_suite") || wLabel.includes("Intelligence Systems")) {
    return <IntelligenceSystemsStudioBox key={widget.id} {...studioProps} />;
  }
  if (wId === "studio_sites_matrix" || wCat === "sites_studio" || wId.includes("sites_matrix") || wLabel.includes("Sites Matrix")) {
    return <SitesMatrixStudioBox key={widget.id} {...studioProps} />;
  }
  if (wId === "studio_folder_tree" || wCat === "tree_studio" || wId.includes("folder_tree") || wLabel.includes("Folder Hierarchy") || wLabel.includes("Folder Tree")) {
    return <FolderTreeStudioBox key={widget.id} {...studioProps} />;
  }

  const siteCfg = widget.siteConfig || widget.vizConfig?.siteConfig;
  const plotCfg = widget.plotConfig || widget.vizConfig?.plotConfig;
  const intelCfg = widget.intelConfig || widget.vizConfig?.intelConfig;
  const chartCfg = widget.chartConfig || widget.vizConfig;
  const vKind =
    widget.category ||
    (siteCfg ? "sites" : plotCfg ? "plot" : intelCfg ? "intel" : widget.vizConfig?.kind || widget.vizConfig?.chartType || "chart");

  let customSiteItems = bookmarks.filter((b) => !b.isArchived);
  if (siteCfg) {
    if (siteCfg.source === "favorites") {
      customSiteItems = customSiteItems.filter((b) => b.isFavorite);
    } else if (siteCfg.source === "recent") {
      customSiteItems = [...customSiteItems].sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
    } else if (siteCfg.source === "unsorted") {
      customSiteItems = customSiteItems.filter((b) => !b.folderId);
    } else if (siteCfg.source === "folder") {
      if (!siteCfg.folderId) {
        customSiteItems = [];
      } else {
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
        customSiteItems = customSiteItems.filter((b) => b.folderId && folderIds.has(b.folderId));
      }
    } else if (siteCfg.source === "tag") {
      const targetTag = siteCfg.tag?.toLowerCase();
      customSiteItems = targetTag
        ? customSiteItems.filter((b) => (b.tags || []).some((t) => (typeof t === "string" ? t : t.name).toLowerCase() === targetTag))
        : [];
    }

    const sort = siteCfg.sortBy || "recent";
    if (sort === "recent") customSiteItems.sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
    else if (sort === "created") customSiteItems.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    else if (sort === "visits") customSiteItems.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
    else if (sort === "alpha" || sort === "title") customSiteItems.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  }

  const activeView = p.widgetViews[widget.id] || siteCfg?.viewMode || "grid";
  const activeLimit = p.widgetItemLimits[widget.id] || siteCfg?.limit || "auto";

  const iconEl =
    vKind === "sites" ? (
      <FolderIconRenderer icon={widget.icon || "compass"} color={widget.color || BRAND_COLORS.emerald} className="h-4 w-4" />
    ) : vKind === "graph" ? (
      <Layers className="h-4 w-4 text-muted-foreground" />
    ) : vKind === "tags" ? (
      <Tag className="h-4 w-4 text-muted-foreground" />
    ) : vKind === "heatmap" || intelCfg?.type === "heatmap" ? (
      <Activity className="h-4 w-4 text-emerald-500" />
    ) : vKind === "engagement" || intelCfg?.type === "engagement" ? (
      <TrendingUp className="h-4 w-4 text-blue-500" />
    ) : vKind === "wall" ? (
      <Bookmark className="h-4 w-4 text-muted-foreground" />
    ) : (
      <BarChart3 className="h-4 w-4 text-muted-foreground" />
    );

  return (
    <DashboardWidgetBox
      key={widget.id}
      id={widget.id}
      span={widget.span ?? "1"}
      colSpan={widget.colSpan ?? (widget.span === "2" ? 12 : 6)}
      onColSpanChange={(span) => p.onColSpanChange(widget.id, span)}
      rowSpan={widget.rowSpan || 1}
      onRowSpanChange={(rSpan) => p.onRowSpanChange(widget.id, rSpan)}
      isFirst={p.isFirst}
      isLast={p.isLast}
      onToggleSpan={() => p.onToggleSpan(widget.id)}
      onMoveUp={() => p.onMove(widget.id, "up")}
      onMoveDown={() => p.onMove(widget.id, "down")}
      onDragStart={(e) => p.onDragStart(e, widget.id)}
      onDragOver={p.onDragOver}
      onDrop={(e) => p.onDrop(e, widget.id)}
      title={widget.vizConfig?.title || widget.label || "Custom Visual"}
      icon={iconEl}
      badgeText={String(vKind || "visual").toUpperCase()}
      viewMode={vKind === "sites" ? activeView : undefined}
      availableViews={vKind === "sites" ? ["cards", "grid", "list", "table", "compact"] : undefined}
      onViewModeChange={vKind === "sites" ? (mode) => p.onSetWidgetView(widget.id, mode) : undefined}
      itemLimit={vKind === "sites" ? activeLimit : undefined}
      showItemLimitPicker={vKind === "sites"}
      onItemLimitChange={vKind === "sites" ? (lim) => p.onSetWidgetLimit(widget.id, lim) : undefined}
      onEditWidget={() => p.onEditWidget(widget)}
      onDuplicateWidget={() => p.onDuplicateWidget(widget)}
      onDeleteWidget={() => p.onDeleteWidget(widget.id)}
      widgetConfig={widget}
    >
      <div className="p-3 flex-1 flex flex-col min-h-0">
        {vKind === "sites" || siteCfg ? (
          <div className="flex-1 min-h-56 overflow-y-auto">
            <BookmarkItemsView
              items={customSiteItems}
              mode={activeView}
              limit={activeLimit}
              onOpenPreview={p.onOpenPreview}
              onEditBookmark={p.onEditBookmark}
              onToggleFavorite={p.onToggleFavorite}
              onToggleArchive={p.onToggleArchive}
              onDeleteBookmark={p.onDeleteBookmark}
            />
          </div>
        ) : vKind === "heatmap" || intelCfg?.type === "heatmap" ? (
          <div className="w-full flex-1 min-h-56">
            <ActivityHeatmap365 bookmarks={bookmarks} onOpenPreview={p.onOpenPreview} bare={true} />
          </div>
        ) : vKind === "engagement" || intelCfg?.type === "engagement" ? (
          <div className="space-y-3 flex-1">
            <p className="text-2xs text-muted-foreground">
              Workspace visit intensity segmentation across 4 non-overlapping engagement tiers.
            </p>
            {(() => {
              let f = 0, a = 0, o = 0, d = 0;
              for (const bm of bookmarks) {
                const v = bm.visitCount || 0;
                if (v >= 21) f++;
                else if (v >= 6) a++;
                else if (v >= 1) o++;
                else d++;
              }
              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: "Frequent (21+)", count: f, color: "text-blue-500", bg: "bg-blue-500/10 border-blue-500/30" },
                    { label: "Active (6–20)", count: a, color: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/30" },
                    { label: "Occasional (1–5)", count: o, color: "text-amber-500", bg: "bg-amber-500/10 border-amber-500/30" },
                    { label: "Dormant (0)", count: d, color: "text-slate-500", bg: "bg-slate-500/10 border-slate-500/30" },
                  ].map((t) => (
                    <div key={t.label} className={`p-2.5 rounded-lg border ${t.bg} text-center`}>
                      <span className={`text-xs font-mono font-bold block ${t.color}`}>{t.label}</span>
                      <span className="text-lg font-bold font-mono text-foreground">{t.count}</span>
                      <span className="text-3xs text-muted-foreground block">sites</span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        ) : vKind === "graph" || intelCfg?.type === "graph" ? (
          <div className="w-full h-full min-h-96 flex-1 rounded-lg overflow-hidden border border-border">
            <KnowledgeGraph
              mode={intelCfg?.folderId ? "folder" : "global"}
              folderId={intelCfg?.folderId}
              depth={intelCfg?.graphDepth ?? 2}
              onlyFavorites={intelCfg?.onlyFavorites ?? false}
              onlyAlive={intelCfg?.onlyAlive ?? false}
              excludeArchived={intelCfg?.excludeArchived ?? true}
              showControls={false}
              onSelectDomain={p.onSelectDomain}
            />
          </div>
        ) : vKind === "plot" || plotCfg ? (
          <ObservablePlotView
            data={computePlotData(bookmarks, folders, {
              type: plotCfg?.type || "barX",
              dimension: plotCfg?.dimension || "domain",
              measure: plotCfg?.measure || "count",
              group: plotCfg?.group || "none",
              transform: plotCfg?.transform || "raw",
              sortOrder: plotCfg?.sortOrder || "desc",
              limit: plotCfg?.limit ?? 10,
              colorScheme: plotCfg?.colorScheme || "tableau10",
              curve: plotCfg?.curve || "natural",
              showGrid: plotCfg?.showGrid ?? true,
              showTip: plotCfg?.showTip ?? true,
              showLegend: plotCfg?.showLegend ?? false,
              filters: plotCfg?.filters,
            })}
            config={{
              type: plotCfg?.type || "barX",
              x: plotCfg?.type === "barX" || plotCfg?.type === "stackedBarX" ? "value" : "dimension",
              y: plotCfg?.type === "barX" || plotCfg?.type === "stackedBarX" ? "dimension" : "value",
              z: plotCfg?.group && plotCfg?.group !== "none" ? "group" : undefined,
              height: 220,
              colorScheme: plotCfg?.colorScheme || "tableau10",
              curve: plotCfg?.curve || "natural",
              grid: plotCfg?.showGrid ?? true,
              tip: plotCfg?.showTip ?? true,
              legend: plotCfg?.showLegend ?? false,
            }}
          />
        ) : vKind === "wall" || intelCfg?.type === "wall" ? (
          (() => {
            let wallItems = bookmarks;
            if (intelCfg?.excludeArchived !== false) wallItems = wallItems.filter((b) => !b.isArchived);
            if (intelCfg?.onlyFavorites) wallItems = wallItems.filter((b) => b.isFavorite);
            if (intelCfg?.onlyAlive) wallItems = wallItems.filter((b) => b.status === "alive");
            const sort = intelCfg?.wallSort || "visits";
            if (sort === "visits") wallItems = [...wallItems].sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
            else if (sort === "alpha") wallItems = [...wallItems].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
            else if (sort === "recent") wallItems = [...wallItems].sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
            wallItems = wallItems.slice(0, intelCfg?.wallLimit || 40);
            const densityClass =
              intelCfg?.wallDensity === "compact"
                ? "grid-cols-8 sm:grid-cols-12 gap-1"
                : intelCfg?.wallDensity === "cozy"
                ? "grid-cols-4 sm:grid-cols-6 gap-2"
                : "grid-cols-6 sm:grid-cols-10 gap-1.5";
            return (
              <div className={`grid ${densityClass} max-h-52 overflow-y-auto p-1.5 bg-secondary/15 rounded-lg border border-border/40`}>
                {wallItems.map((bm) => (
                  <button
                    type="button"
                    key={bm.id}
                    onClick={() => p.onOpenPreview?.(bm)}
                    className="p-1 rounded bg-card border border-border flex items-center justify-center cursor-pointer hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title={`${bm.title} (${bm.domain})`}
                    aria-label={`Preview ${bm.title} (${bm.domain})`}
                  >
                    <BookmarkIcon src={bm.iconUrl} alt={bm.title} domain={bm.domain} className="h-4 w-4 object-contain" />
                  </button>
                ))}
              </div>
            );
          })()
        ) : vKind === "tags" || intelCfg?.type === "tags" ? (
          <div className="flex flex-wrap gap-1.5 p-2 bg-secondary/15 rounded-lg border border-border/40">
            {p.topTags.map((tag) => (
              <button
                key={tag.name}
                type="button"
                onClick={() => {
                  p.onSelectTag?.(tag.name);
                  p.onSelectFolder(null);
                  p.onSelectView("all");
                }}
                className="px-2 py-0.5 rounded-md text-xs font-mono bg-secondary hover:bg-secondary/80 text-foreground border border-border/60 flex items-center gap-1 cursor-pointer"
              >
                <span>#{tag.name}</span>
                <span className="text-3xs text-muted-foreground">({tag.count})</span>
              </button>
            ))}
          </div>
        ) : (
          <VizChart
            config={
              chartCfg || {
                version: 1,
                id: widget.id,
                title: widget.label || "Visual Chart",
                chartType: "bar",
                dimension: "domain",
                measure: "count",
                filters: {},
                sort: { by: "measure", direction: "desc" },
                limit: 8,
                otherBucket: true,
              }
            }
            bookmarks={bookmarks}
            folders={folders}
            onSelectDomain={p.onSelectDomain}
            onSelectTag={p.onSelectTag}
            onSelectFolder={p.onSelectFolder}
            bare={false}
          />
        )}
      </div>
    </DashboardWidgetBox>
  );
}
