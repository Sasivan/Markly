import { z } from "zod";
import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import type { WidgetViewMode } from "@/components/home/dashboard-widget-box";
import type { ObservablePlotType, ObservableCurveType } from "./observable-plot-view";
import type { VizChartType, VizConfig, VizDimension, VizMeasure, VizSplitByDimension } from "@/lib/viz";
import type { PlotDimension, PlotFilterConstraints, PlotMeasure, PlotSortOrder, PlotTransform } from "@/lib/viz/plot-engine";
import type {
  CuratedIntelType,
  CuratedPlotType,
  T1SiteLayout,
  T1SiteLimit,
  T1SiteSort,
  T1SiteSource,
} from "@/lib/viz/builder-catalog";

export type VisualCategory =
  | "sites"
  | "plot"
  | "chart"
  | "intel"
  | "plot_studio"
  | "chart_studio"
  | "intel_studio"
  | "sites_studio";

export interface UniversalVisualConfig {
  id: string;
  title: string;
  category: VisualCategory;
  colSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  icon?: string;
  color?: string;
  siteConfig?: {
    source: T1SiteSource;
    folderId?: string;
    includeSubfolders?: boolean;
    tag?: string;
    limit: number | "all" | "auto";
    viewMode: WidgetViewMode;
    sortBy: "recent" | "created" | "visits" | "title" | "alpha";
    accentColor?: string;
    icon?: string;
  };
  plotConfig?: {
    type: ObservablePlotType;
    dimension: PlotDimension;
    measure: PlotMeasure;
    group?: PlotDimension | "none";
    transform?: PlotTransform;
    sortOrder?: PlotSortOrder;
    limit?: number | "all";
    colorScheme: string;
    curve?: ObservableCurveType;
    showGrid?: boolean;
    showTip?: boolean;
    showLegend?: boolean;
    crosshair?: boolean;
    fill?: string;
    stroke?: string;
    filters?: PlotFilterConstraints;
  };
  chartConfig?: VizConfig;
  intelConfig?: {
    type: "tags" | "engagement" | "wall" | "graph" | "heatmap" | "tree" | "domains" | "health";
    graphDepth?: number;
    tagLimit?: number;
    minTagCount?: number;
    tagSort?: "count" | "alpha";
    wallLimit?: number;
    wallDensity?: "compact" | "standard" | "cozy";
    wallSort?: "visits" | "recent" | "alpha";
    folderId?: string;
    onlyFavorites?: boolean;
    onlyAlive?: boolean;
    excludeArchived?: boolean;
  };
}

export const visualBuilderCoreSchema = z.object({
  activeTab: z.enum([
    "sites",
    "plot",
    "chart",
    "intel",
    "plot_studio",
    "chart_studio",
    "intel_studio",
    "sites_studio",
  ]),
  title: z.string(),
  icon: z.string(),
  color: z.string(),
  colSpan: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(8), z.literal(9), z.literal(12)]),
  rowSpan: z.union([z.literal(1), z.literal(2)]),
  showAppearanceSettings: z.boolean(),
});

export interface VisualBuilderState {
  activeTab: VisualCategory;
  title: string;
  icon: string;
  color: string;
  colSpan: WidgetColSpan;
  rowSpan: 1 | 2;
  showAppearanceSettings: boolean;

  targetDestination: string;
  selectedTargetTabId: string;
  targetTabMode: "existing" | "custom_new";
  customTabName: string;

  t1PresetId: string | null;
  t2PresetId: string | null;
  t3PresetId: string | null;
  t4PresetId: string | null;

  siteSource: T1SiteSource;
  selectedFolderId: string;
  siteIncludeSubfolders: boolean;
  selectedTag: string;
  siteLimit: T1SiteLimit;
  siteViewMode: T1SiteLayout;
  siteSortBy: T1SiteSort;

  plotType: CuratedPlotType;
  plotDimension: PlotDimension;
  plotMeasure: PlotMeasure;
  plotGroup: PlotDimension | "none";
  plotTransform: PlotTransform;
  plotSortOrder: PlotSortOrder;
  plotLimit: number | "all";
  plotColorScheme: string;
  plotCurve: ObservableCurveType;
  plotShowGrid: boolean;
  plotShowTip: boolean;
  plotShowLegend: boolean;
  filterFolderId: string | "all";
  filterMinVisits: number;
  filterOnlyFavorites: boolean;
  filterOnlyAlive: boolean;
  filterExcludeArchived: boolean;
  filterProtocol: "all" | "https" | "http";

  chartType: VizChartType;
  chartDimension: VizDimension;
  chartMeasure: VizMeasure;
  chartSplitBy: VizSplitByDimension | "none";
  chartSortBy: "measure" | "dimension";
  chartSortDir: "asc" | "desc";
  chartLimit: number;
  chartOtherBucket: boolean;
  chartShowGrid: boolean;
  chartShowLegend: boolean;
  chartUnitLabel: string;
  chartValuePrefix: string;
  chartValueSuffix: string;
  chartFilterFolderId: string | "all";
  chartFilterIncludeSubfolders: boolean;
  chartFilterFavorite: "all" | "favorites_only";
  chartFilterStatus: "all" | "alive" | "dead" | "pending";
  chartFilterDateRange: "all" | "24h" | "7d" | "30d" | "90d" | "1y";
  chartFilterSearch: string;
  chartFilterExcludeArchived: boolean;

  intelType: CuratedIntelType;
  intelScopeFolderId: string | "all";
  intelGraphDepth: 1 | 2 | 3;
  intelTagLimit: number;
  intelMinTagCount: number;
  intelTagSort: "count" | "alpha";
  intelWallLimit: number;
  intelWallSort: "visits" | "recent" | "alpha";
  intelWallDensity: "compact" | "standard" | "cozy";
  intelOnlyFavorites: boolean;
  intelOnlyAlive: boolean;
  intelExcludeArchived: boolean;
}

export const T3_ALL_DIMENSIONS: { id: VizDimension; label: string }[] = [
  { id: "domain", label: "Domain" },
  { id: "folder_top", label: "Top Folder" },
  { id: "folder_leaf", label: "Leaf Folder" },
  { id: "tag", label: "Tag (Multi-valued)" },
  { id: "status", label: "Link Health Status" },
  { id: "favorite", label: "Favorite" },
  { id: "has_notes", label: "Has Notes" },
  { id: "created_day", label: "Created Day" },
  { id: "created_week", label: "Created Week" },
  { id: "created_month", label: "Created Month" },
  { id: "created_year", label: "Created Year" },
  { id: "last_opened_bucket", label: "Last Opened Recency" },
  { id: "visit_count_bucket", label: "Visit Count Bucket" },
];

export const T3_ALL_MEASURES: { id: VizMeasure; label: string }[] = [
  { id: "count", label: "Bookmark Count" },
  { id: "sum_visits", label: "Total Visits" },
  { id: "avg_visits", label: "Average Visits" },
  { id: "max_visits", label: "Maximum Visits" },
  { id: "distinct_domains", label: "Unique Domains" },
  { id: "percent_of_total", label: "Bookmark Share (%)" },
  { id: "percent_of_visits", label: "Visit Share (%)" },
];

export const T3_SPLIT_DIMENSIONS: { id: VizSplitByDimension; label: string }[] = [
  { id: "status", label: "Link Health Status" },
  { id: "favorite", label: "Favorite" },
  { id: "folder_top", label: "Top Folder" },
  { id: "folder_leaf", label: "Leaf Folder" },
  { id: "has_notes", label: "Has Notes" },
  { id: "visit_count_bucket", label: "Visit Count Bucket" },
  { id: "last_opened_bucket", label: "Last Opened Recency" },
];

export type VisualBuilderAction =
  | { type: "PATCH"; patch: Partial<VisualBuilderState> }
  | { type: "HYDRATE_CONFIG"; config: UniversalVisualConfig }
  | { type: "APPLY_T1_PRESET"; presetId: string }
  | { type: "APPLY_T2_PRESET"; presetId: string }
  | { type: "APPLY_T3_PRESET"; presetId: string }
  | { type: "APPLY_T4_PRESET"; presetId: string }
  | { type: "SELECT_PLOT_TYPE"; plotType: CuratedPlotType }
  | { type: "SELECT_CHART_TYPE"; chartType: VizChartType };
