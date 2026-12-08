"use client";

import * as React from "react";
import {
  Calendar,
  CheckCircle2,
  Compass,
  Folders,
  Ghost,
  Globe,
  Hash,
  History,
  Inbox,
  Star,
  StickyNote,
  Tag,
  TrendingUp,
} from "lucide-react";
import { ActivityHeatmap365 } from "./activity-heatmap-365";
import { ScratchpadWidget } from "./scratchpad-widget";
import {
  DashboardWidgetBox,
  BookmarkItemsView,
  type WidgetItemLimit,
  type WidgetViewMode,
} from "./dashboard-widget-box";
import type { HomeWidgetConfig, HomeWidgetKey, WidgetColSpan } from "./home-layout-modal";
import { VizChart } from "@/components/viz/viz-chart";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";
import {
  DotSpectrumMatrix,
  DotSpectrumThresholdControls,
  computeSpectrumData,
} from "./home-visit-matrix";

interface BuiltinWidgetRendererProps {
  widget: HomeWidgetConfig;
  bookmarks: BookmarkWithDetails[];
  folders: Folder[];
  quickAccessList: BookmarkWithDetails[];
  recentlyVisited: BookmarkWithDetails[];
  favorites: BookmarkWithDetails[];
  unorganized: BookmarkWithDetails[];
  topTags: Array<{ name: string; count: number; color: string }>;
  totalCount: number;
  totalFavoritesCount: number;
  totalUnsortedCount: number;
  inactiveThreshold: number;
  onChangeThreshold: (val: number) => void;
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
  onEditBuiltinWidget: (id: string) => void;
  onDeleteWidget: (id: string) => void;
  onSelectFolder: (folderId: string | null) => void;
  onSelectView: (view: "home" | "all" | "collections" | "visuals" | "favorites" | "recent" | "unsorted" | "archive" | "database") => void;
  onSelectDomain?: (domain: string) => void;
  onSelectTag?: (tag: string | null) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: (id: string, title?: string) => void;
  handleSiteVisit: (bm: BookmarkWithDetails) => void;
  formatTimeAgo: (ts: string | number | Date | null | undefined) => string;
  getParentName: (bm: BookmarkWithDetails) => string;
}

export function HomeBuiltinWidgetRenderer(p: BuiltinWidgetRendererProps) {
  const { widget, bookmarks, folders } = p;
  const commonProps = {
    id: widget.id,
    span: widget.span ?? ("1" as const),
    colSpan: widget.colSpan ?? (widget.span === "2" ? 12 : 6),
    onColSpanChange: (span: WidgetColSpan) => p.onColSpanChange(widget.id, span),
    rowSpan: widget.rowSpan || 1,
    onRowSpanChange: (rSpan: 1 | 2) => p.onRowSpanChange(widget.id, rSpan),
    isFirst: p.isFirst,
    isLast: p.isLast,
    onToggleSpan: () => p.onToggleSpan(widget.id),
    onMoveUp: () => p.onMove(widget.id, "up"),
    onMoveDown: () => p.onMove(widget.id, "down"),
    onDragStart: (e: React.DragEvent) => p.onDragStart(e, widget.id),
    onDragOver: p.onDragOver,
    onDrop: (e: React.DragEvent) => p.onDrop(e, widget.id),
    onDeleteWidget: () => p.onDeleteWidget(widget.id),
  };

  switch (widget.id) {
    case "folders":
      return (
        <DashboardWidgetBox
          key="folders"
          {...commonProps}
          title="Quick Access"
          icon={<Compass className="h-4 w-4 text-muted-foreground" />}
          badgeText={`${p.quickAccessList.length} sites`}
          viewMode={p.widgetViews["folders"] ?? "grid"}
          availableViews={["cards", "grid", "list", "table", "compact"]}
          onViewModeChange={(m) => p.onSetWidgetView("folders", m)}
          onViewAll={() => {
            p.onSelectFolder(null);
            p.onSelectView("all");
          }}
          viewAllLabel="View all"
          showItemLimitPicker={true}
          itemLimit={p.widgetItemLimits["folders"] ?? "auto"}
          onItemLimitChange={(lim) => p.onSetWidgetLimit("folders", lim)}
          onEditWidget={() => p.onEditBuiltinWidget("folders")}
        >
          <BookmarkItemsView
            items={p.quickAccessList}
            mode={p.widgetViews["folders"] ?? "grid"}
            limit={p.widgetItemLimits["folders"] ?? "auto"}
            emptyMessage="No bookmarks available yet in Quick Access"
            onOpenPreview={p.onOpenPreview}
            onEditBookmark={p.onEditBookmark}
            onToggleArchive={p.onToggleArchive}
            onDeleteBookmark={p.onDeleteBookmark}
            handleSiteVisit={p.handleSiteVisit}
            formatTimeAgo={p.formatTimeAgo}
            getParentName={p.getParentName}
          />
        </DashboardWidgetBox>
      );

    case "recent":
      return (
        <DashboardWidgetBox
          key="recent"
          {...commonProps}
          title="Recently Visited"
          icon={<History className="h-4 w-4 text-muted-foreground" />}
          badgeText={`${p.recentlyVisited.length} sites`}
          viewMode={p.widgetViews["recent"] ?? "list"}
          availableViews={["cards", "grid", "list", "table", "compact"]}
          onViewModeChange={(m) => p.onSetWidgetView("recent", m)}
          onViewAll={() => {
            p.onSelectFolder(null);
            p.onSelectView("recent");
          }}
          viewAllLabel="View history"
          showItemLimitPicker={true}
          itemLimit={p.widgetItemLimits["recent"] ?? "auto"}
          onItemLimitChange={(lim) => p.onSetWidgetLimit("recent", lim)}
          onEditWidget={() => p.onEditBuiltinWidget("recent")}
        >
          <BookmarkItemsView
            items={p.recentlyVisited}
            mode={p.widgetViews["recent"] ?? "list"}
            limit={p.widgetItemLimits["recent"] ?? "auto"}
            emptyMessage="No recently visited links recorded. Click any bookmark to start building history."
            onOpenPreview={p.onOpenPreview}
            onEditBookmark={p.onEditBookmark}
            onToggleFavorite={p.onToggleFavorite}
            onToggleArchive={p.onToggleArchive}
            onDeleteBookmark={p.onDeleteBookmark}
            handleSiteVisit={p.handleSiteVisit}
            formatTimeAgo={p.formatTimeAgo}
            getParentName={p.getParentName}
          />
        </DashboardWidgetBox>
      );

    case "favorites":
      return (
        <DashboardWidgetBox
          key="favorites"
          {...commonProps}
          title="Starred Favorites"
          icon={<Star className="h-4 w-4 text-amber-500 fill-amber-500" />}
          badgeText={p.totalFavoritesCount > 0 ? `${p.totalFavoritesCount} ${p.totalFavoritesCount === 1 ? "site" : "sites"}` : undefined}
          viewMode={p.widgetViews["favorites"] ?? "grid"}
          availableViews={["cards", "grid", "list", "table", "compact"]}
          onViewModeChange={(m) => p.onSetWidgetView("favorites", m)}
          onViewAll={() => {
            p.onSelectFolder(null);
            p.onSelectView("favorites");
          }}
          viewAllLabel="View favorites"
          showItemLimitPicker={true}
          itemLimit={p.widgetItemLimits["favorites"] ?? "auto"}
          onItemLimitChange={(lim) => p.onSetWidgetLimit("favorites", lim)}
          onEditWidget={() => p.onEditBuiltinWidget("favorites")}
        >
          <BookmarkItemsView
            items={p.favorites}
            mode={p.widgetViews["favorites"] ?? "grid"}
            limit={p.widgetItemLimits["favorites"] ?? "auto"}
            emptyMessage="No favorites starred yet. Click the star on any bookmark to pin it here."
            onOpenPreview={p.onOpenPreview}
            onEditBookmark={p.onEditBookmark}
            onToggleArchive={p.onToggleArchive}
            onDeleteBookmark={p.onDeleteBookmark}
            handleSiteVisit={p.handleSiteVisit}
            formatTimeAgo={p.formatTimeAgo}
            getParentName={p.getParentName}
          />
        </DashboardWidgetBox>
      );

    case "unsorted":
      return (
        <DashboardWidgetBox
          key="unsorted"
          {...commonProps}
          title="Inbox / Unsorted Sites"
          icon={<Inbox className="h-4 w-4 text-muted-foreground" />}
          badgeText={p.totalUnsortedCount === 0 ? "Inbox Zero" : `${p.totalUnsortedCount} unfiled`}
          viewMode={p.widgetViews["unsorted"] ?? "compact"}
          availableViews={["cards", "grid", "list", "table", "compact"]}
          onViewModeChange={(m) => p.onSetWidgetView("unsorted", m)}
          onViewAll={() => {
            p.onSelectFolder(null);
            p.onSelectView("unsorted");
          }}
          viewAllLabel={`Open inbox (${p.totalUnsortedCount})`}
          showItemLimitPicker={true}
          itemLimit={p.widgetItemLimits["unsorted"] ?? "auto"}
          onItemLimitChange={(lim) => p.onSetWidgetLimit("unsorted", lim)}
          onEditWidget={() => p.onEditBuiltinWidget("unsorted")}
        >
          {p.totalUnsortedCount === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto" />
              <div className="text-xs font-semibold text-foreground">Inbox Zero</div>
              <p className="text-xs text-muted-foreground">
                All bookmarks in your workspace are filed into folder collections.
              </p>
            </div>
          ) : (
            <BookmarkItemsView
              items={p.unorganized}
              mode={p.widgetViews["unsorted"] ?? "compact"}
              limit={p.widgetItemLimits["unsorted"] ?? "auto"}
              emptyMessage="All bookmarks organized"
              onOpenPreview={p.onOpenPreview}
              onEditBookmark={p.onEditBookmark}
              onToggleFavorite={p.onToggleFavorite}
              onToggleArchive={p.onToggleArchive}
              onDeleteBookmark={p.onDeleteBookmark}
              handleSiteVisit={p.handleSiteVisit}
              formatTimeAgo={p.formatTimeAgo}
              getParentName={p.getParentName}
            />
          )}
        </DashboardWidgetBox>
      );

    case "scratchpad":
      return (
        <DashboardWidgetBox
          key="scratchpad"
          {...commonProps}
          title="Scratchpad & Notes"
          icon={<StickyNote className="h-4 w-4 text-muted-foreground" />}
          badgeText="Auto-saved"
          onEditWidget={() => p.onEditBuiltinWidget("scratchpad")}
        >
          <ScratchpadWidget bare={true} />
        </DashboardWidgetBox>
      );

    case "heatmap":
      return (
        <DashboardWidgetBox
          key="heatmap"
          {...commonProps}
          title="Annual Activity Heatmap"
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
          badgeText="365 Days"
          onEditWidget={() => p.onEditBuiltinWidget("heatmap")}
        >
          <ActivityHeatmap365 bookmarks={bookmarks} onOpenPreview={p.onOpenPreview} bare={true} />
        </DashboardWidgetBox>
      );

    case "spectrum": {
      const sp = computeSpectrumData(bookmarks, p.inactiveThreshold);
      return (
        <DashboardWidgetBox
          key="spectrum"
          {...commonProps}
          title="Activity Spectrum"
          icon={<Ghost className="h-4 w-4 text-muted-foreground" />}
          badgeText={sp.isHourly ? "24h Activity" : `${p.inactiveThreshold}d Division`}
          extraHeaderAction={
            <DotSpectrumThresholdControls
              inactiveThreshold={p.inactiveThreshold}
              inactiveCount={sp.inactiveCount}
              onChangeThreshold={p.onChangeThreshold}
            />
          }
          onEditWidget={() => p.onEditBuiltinWidget("spectrum")}
        >
          <DotSpectrumMatrix
            bookmarks={bookmarks}
            inactiveThreshold={p.inactiveThreshold}
            getParentName={p.getParentName}
            onOpenPreview={p.onOpenPreview}
            onSiteVisit={p.handleSiteVisit}
          />
        </DashboardWidgetBox>
      );
    }

    case "analytics":
      return (
        <DashboardWidgetBox
          key="analytics"
          {...commonProps}
          title="Workspace Analytics"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          badgeText={`${p.totalCount} bookmarks`}
          onEditWidget={() => p.onEditBuiltinWidget("analytics_overview")}
        >
          <div className="p-3">
            <VizChart
              config={{
                version: 1,
                id: "builtin_analytics_overview",
                title: "Workspace Analytics",
                chartType: "bar",
                dimension: "domain",
                measure: "count",
                filters: {},
                sort: { by: "measure", direction: "desc" },
                limit: 10,
                otherBucket: true,
              }}
              bookmarks={bookmarks}
              folders={folders}
              onSelectDomain={p.onSelectDomain}
              onSelectTag={p.onSelectTag}
              onSelectFolder={(fId) => p.onSelectFolder(fId)}
              bare={false}
            />
          </div>
        </DashboardWidgetBox>
      );

    case "analytics_velocity":
      return (
        <DashboardWidgetBox
          key="analytics_velocity"
          {...commonProps}
          title="Activity Velocity Momentum"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          badgeText="Bookmarks over time"
          onEditWidget={() => p.onEditBuiltinWidget("analytics_velocity")}
        >
          <div className="p-3">
            <VizChart
              config={{
                version: 1,
                id: "builtin_velocity",
                title: "Activity Velocity Momentum",
                chartType: "area",
                dimension: "created_month",
                measure: "count",
                filters: {},
                sort: { by: "dimension", direction: "asc" },
                limit: 12,
                otherBucket: false,
              }}
              bookmarks={bookmarks}
              folders={folders}
              onSelectDomain={p.onSelectDomain}
              onSelectTag={p.onSelectTag}
              onSelectFolder={(fId) => p.onSelectFolder(fId)}
              bare={false}
            />
          </div>
        </DashboardWidgetBox>
      );

    case "analytics_domains":
      return (
        <DashboardWidgetBox
          key="analytics_domains"
          {...commonProps}
          title="Top Web Ecosystems"
          icon={<Globe className="h-4 w-4 text-muted-foreground" />}
          badgeText="Domain breakdown"
          onEditWidget={() => p.onEditBuiltinWidget("analytics_domains")}
        >
          <div className="p-3">
            <VizChart
              config={{
                version: 1,
                id: "builtin_domains",
                title: "Top Web Ecosystems",
                chartType: "bar",
                dimension: "domain",
                measure: "count",
                filters: {},
                sort: { by: "measure", direction: "desc" },
                limit: 8,
                otherBucket: true,
              }}
              bookmarks={bookmarks}
              folders={folders}
              onSelectDomain={p.onSelectDomain}
              onSelectTag={p.onSelectTag}
              onSelectFolder={(fId) => p.onSelectFolder(fId)}
              bare={false}
            />
          </div>
        </DashboardWidgetBox>
      );

    case "analytics_radar":
      return (
        <DashboardWidgetBox
          key="analytics_radar"
          {...commonProps}
          title="Collection Distribution"
          icon={<Folders className="h-4 w-4 text-muted-foreground" />}
          badgeText="Top-level folders"
          onEditWidget={() => p.onEditBuiltinWidget("analytics_radar")}
        >
          <div className="p-3">
            <VizChart
              config={{
                version: 1,
                id: "builtin_radar",
                title: "Collection Distribution",
                chartType: "donut",
                dimension: "folder_top",
                measure: "count",
                filters: {},
                sort: { by: "measure", direction: "desc" },
                limit: 7,
                otherBucket: true,
              }}
              bookmarks={bookmarks}
              folders={folders}
              onSelectDomain={p.onSelectDomain}
              onSelectTag={p.onSelectTag}
              onSelectFolder={(fId) => p.onSelectFolder(fId)}
              bare={false}
            />
          </div>
        </DashboardWidgetBox>
      );

    case "analytics_tags":
      return (
        <DashboardWidgetBox
          key="analytics_tags"
          {...commonProps}
          title="Tag Distribution Donut"
          icon={<Tag className="h-4 w-4 text-muted-foreground" />}
          badgeText={`${p.topTags.length} tags`}
          onEditWidget={() => p.onEditBuiltinWidget("analytics_tags")}
        >
          <div className="p-3">
            <VizChart
              config={{
                version: 1,
                id: "builtin_tags",
                title: "Tag Distribution Donut",
                chartType: "donut",
                dimension: "tag",
                measure: "count",
                filters: {},
                sort: { by: "measure", direction: "desc" },
                limit: 8,
                otherBucket: true,
              }}
              bookmarks={bookmarks}
              folders={folders}
              onSelectDomain={p.onSelectDomain}
              onSelectTag={p.onSelectTag}
              onSelectFolder={(fId) => p.onSelectFolder(fId)}
              bare={false}
            />
          </div>
        </DashboardWidgetBox>
      );

    case "tags":
      return (
        <DashboardWidgetBox
          key="tags"
          {...commonProps}
          title="Workspace Topics & Tags"
          icon={<Tag className="h-4 w-4 text-muted-foreground" />}
          badgeText={`${p.topTags.length} topics`}
          onViewAll={() => {
            p.onSelectFolder(null);
            p.onSelectView("all");
          }}
          viewAllLabel="Browse all"
        >
          <div className="p-4 space-y-3">
            {p.topTags.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No tags added yet. Add tags to bookmarks to see topics here.
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {p.topTags.map((tag) => (
                  <button
                    key={tag.name}
                    type="button"
                    onClick={() => {
                      p.onSelectTag?.(tag.name);
                      p.onSelectFolder(null);
                      p.onSelectView("all");
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-border bg-card hover:border-border-strong hover:bg-muted/40 transition-colors cursor-pointer group"
                  >
                    <Hash className="h-3 w-3 text-muted-foreground" />
                    <span className="text-foreground group-hover:text-primary transition-colors">{tag.name}</span>
                    <span className="text-xs bg-secondary text-muted-foreground px-1.5 py-0.5 rounded font-mono tabular-nums">
                      {tag.count}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </DashboardWidgetBox>
      );

    default:
      return null;
  }
}
