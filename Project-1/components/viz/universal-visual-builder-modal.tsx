"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Compass,
  Star,
  History,
  Inbox,
  Folder,
  Tag,
  BarChart3,
  LineChart,
  AreaChart,
  PieChart,
  Activity,
  Layers,
  Sparkles,
  TrendingUp,
  LayoutGrid,
  Check,
  X,
  Eye,
  Sliders,
  Palette,
  Pin,
  FolderPlus,
  Filter,
  ArrowUpDown,
  SlidersHorizontal,
  Hash,
  Globe,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Info,
} from "lucide-react";
import { useResizableModal, ModalResizeHandles } from "@/lib/use-resizable-modal";
import { ModalFormatControls } from "@/components/ui/modal-format-controls";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import { UniversalColorPicker } from "@/components/ui/universal-color-picker";
import { UniversalIconPicker } from "@/components/ui/universal-icon-picker";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { ObservablePlotView, type ObservablePlotType, type ObservableCurveType } from "./observable-plot-view";
import { VizChart } from "./viz-chart";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { BookmarkItemsView, type WidgetViewMode } from "@/components/home/dashboard-widget-box";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { ActivityHeatmap365 } from "@/components/home/activity-heatmap-365";
import { BuilderPresetStrip } from "./builder-preset-strip";
import type { VizConfig, VizChartType, VizDimension, VizMeasure, VizSplitByDimension } from "@/lib/viz";
import {
  computePlotData,
  OBSERVABLE_PLOT_VARIATIONS,
  isTemporalDimension,
  TEMPORAL_DIMENSIONS,
  type PlotDimension,
  type PlotMeasure,
  type PlotTransform,
  type PlotSortOrder,
  type PlotFilterConstraints,
} from "@/lib/viz/plot-engine";
import {
  T1_PRESETS,
  T1_DISPLAY_LAYOUTS,
  T1_SOURCES,
  T1_LIMIT_OPTIONS,
  T1_SORT_OPTIONS,
  filterAndSortT1Sites,
  CURATED_PLOT_CATALOG,
  T2_DIMENSIONS,
  T2_TIME_DIMENSIONS,
  T2_MEASURES,
  T2_GROUP_DIMENSIONS,
  T2_PRESETS,
  CLASSIC_CHART_CATALOG,
  T3_TIME_DIMENSIONS,
  T3_PRESETS,
  CURATED_INTEL_CATALOG,
  ENGAGEMENT_TIERS,
  T4_PRESETS,
  filterIntelBookmarks,
  validateT1Config,
  validateT2Config,
  validateT3Config,
  validateT4Config,
  type T1SiteSource,
  type T1SiteLayout,
  type T1SiteSort,
  type T1SiteLimit,
  type CuratedPlotType,
  type CuratedIntelType,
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

  // 1. Site Reference Box Config (T1)
  siteConfig?: {
    source: "all" | "favorites" | "recent" | "unsorted" | "folder" | "tag";
    source: T1SiteSource;
    folderId?: string;
    includeSubfolders?: boolean;
    tag?: string;
    limit: number | "all" | "auto";
    viewMode: WidgetViewMode;
    sortBy: "recent" | "created" | "visits" | "title";
    sortBy: "recent" | "created" | "visits" | "title" | "alpha";
    accentColor?: string;
    icon?: string;
  };

  // 2. Observable Plot Config (T2)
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

  // 3. Classic Chart Config (T3)
  chartConfig?: VizConfig;

  // 4. Intelligence Visual Config (T4)
  intelConfig?: {
    type: "tags" | "engagement" | "wall" | "graph" | "heatmap";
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

export const CLASSIC_CHART_PRESETS = [
  {
    id: "top_domains_visits",
    label: "Top Domains (Visits)",
    desc: "Ranked horizontal bars of most visited domains",
    chartType: "horizontal_bar" as VizChartType,
    dimension: "domain" as VizDimension,
    measure: "sum_visits" as VizMeasure,
    limit: 10,
    otherBucket: true,
    sort: { by: "measure" as const, direction: "desc" as const },
  },
  {
    id: "collection_share_donut",
    label: "Collection Share",
    desc: "Proportional donut chart of bookmarks by top folder",
    chartType: "donut" as VizChartType,
    dimension: "folder_top" as VizDimension,
    measure: "count" as VizMeasure,
    limit: 7,
    otherBucket: true,
    sort: { by: "measure" as const, direction: "desc" as const },
  },
  {
    id: "monthly_velocity_area",
    label: "Monthly Ingestion",
    desc: "Cumulative bookmark ingestion momentum over months",
    chartType: "area" as VizChartType,
    dimension: "created_month" as VizDimension,
    measure: "count" as VizMeasure,
    limit: 12,
    otherBucket: false,
    sort: { by: "dimension" as const, direction: "asc" as const },
  },
  {
    id: "link_health_status",
    label: "Link Health Status",
    desc: "Breakdown of alive, dead, and pending sites",
    chartType: "donut" as VizChartType,
    dimension: "status" as VizDimension,
    measure: "count" as VizMeasure,
    limit: 5,
    otherBucket: false,
    sort: { by: "measure" as const, direction: "desc" as const },
  },
  {
    id: "visit_intensity_tiers",
    label: "Visit Intensity Tiers",
    desc: "Distribution across heavy, active, and light usage",
    chartType: "bar" as VizChartType,
    dimension: "visit_count_bucket" as VizDimension,
    measure: "count" as VizMeasure,
    limit: 5,
    otherBucket: false,
    sort: { by: "dimension" as const, direction: "asc" as const },
  },
  {
    id: "tag_frequency_bars",
    label: "Tag Frequency",
    desc: "Most frequent bookmark tags in the workspace",
    chartType: "bar" as VizChartType,
    dimension: "tag" as VizDimension,
    measure: "count" as VizMeasure,
    limit: 8,
    otherBucket: true,
    sort: { by: "measure" as const, direction: "desc" as const },
  },
  {
    id: "domain_diversity_stacked",
    label: "Folder Domain Diversity",
    desc: "Unique domains per folder split by favorite star",
    chartType: "stacked_bar" as VizChartType,
    dimension: "folder_top" as VizDimension,
    measure: "distinct_domains" as VizMeasure,
    splitBy: "favorite" as VizSplitByDimension,
    limit: 8,
    otherBucket: true,
    sort: { by: "measure" as const, direction: "desc" as const },
  },
  {
    id: "weekly_wave_line",
    label: "Weekly Trend Wave",
    desc: "Smooth activity line across weekly intervals",
    chartType: "line" as VizChartType,
    dimension: "created_week" as VizDimension,
    measure: "count" as VizMeasure,
    limit: 14,
    otherBucket: false,
    sort: { by: "dimension" as const, direction: "asc" as const },
  },
];

export const INTEL_PRESETS = [
  {
    id: "topic_cloud",
    label: "Active Topic Cloud",
    desc: "Interactive weighted tag pills with direct click filtering",
    type: "tags" as const,
    tagLimit: 30,
    minTagCount: 1,
    tagSort: "count" as const,
  },
  {
    id: "engagement_spectrum",
    label: "Engagement Spectrum",
    desc: "Frequent, active, occasional, and dormant visit tiers",
    type: "engagement" as const,
    excludeArchived: true,
  },
  {
    id: "starred_wall",
    label: "Starred Favicons Constellation",
    desc: "Grid of your favorite websites and platforms",
    type: "wall" as const,
    onlyFavorites: true,
    wallLimit: 48,
    wallSort: "visits" as const,
  },
  {
    id: "deep_graph",
    label: "Architecture Knowledge Graph",
    desc: "Interactive physics network of interconnected collections",
    type: "graph" as const,
    graphDepth: 2,
  },
  {
    id: "activity_heatmap",
    label: "365-Day Activity Heatmap",
    desc: "Interactive GitHub-style annual ingestion and activity grid",
    type: "heatmap" as const,
    excludeArchived: true,
  },
  {
    id: "density_wall",
    label: "High-Density Favicon Wall",
    desc: "Maximum density matrix of most visited web destinations",
    type: "wall" as const,
    wallLimit: 72,
    wallSort: "visits" as const,
  },
];

function getDescendantFolderIds(folderId: string, folders: FolderType[]): Set<string> {
  const ids = new Set<string>([folderId]);
  const queue = [folderId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const f of folders) {
      if (f.parentId === current && !ids.has(f.id)) {
        ids.add(f.id);
        queue.push(f.id);
      }
    }
  }
  return ids;
}

export interface UniversalVisualBuilderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialConfig?: UniversalVisualConfig | null;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  onSave: (config: UniversalVisualConfig) => void;
  destinationName?: string;
  destinationType?: "home" | "visuals" | "folder" | "universal_folders";
  currentFolderId?: string | null;
}

const T3_ALL_DIMENSIONS: { id: VizDimension; label: string }[] = [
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

const T3_ALL_MEASURES: { id: VizMeasure; label: string }[] = [
  { id: "count", label: "Bookmark Count" },
  { id: "sum_visits", label: "Total Visits" },
  { id: "avg_visits", label: "Average Visits" },
  { id: "max_visits", label: "Maximum Visits" },
  { id: "distinct_domains", label: "Unique Domains" },
  { id: "percent_of_total", label: "Bookmark Share (%)" },
  { id: "percent_of_visits", label: "Visit Share (%)" },
];

const T3_SPLIT_DIMENSIONS: { id: VizSplitByDimension; label: string }[] = [
  { id: "status", label: "Link Health Status" },
  { id: "favorite", label: "Favorite" },
  { id: "folder_top", label: "Top Folder" },
  { id: "folder_leaf", label: "Leaf Folder" },
  { id: "has_notes", label: "Has Notes" },
  { id: "visit_count_bucket", label: "Visit Count Bucket" },
  { id: "last_opened_bucket", label: "Last Opened Recency" },
];

export function UniversalVisualBuilderModal({
  open,
  onOpenChange,
  initialConfig,
  bookmarks,
  folders,
  onSave,
  destinationName = "current view",
  destinationType,
  currentFolderId,
}: UniversalVisualBuilderModalProps) {
  // Category tab (T1-T4)
  const [activeTab, setActiveTab] = React.useState<VisualCategory>(() => {
    return initialConfig?.category || "chart";
  });
  const [activeTab, setActiveTab] = React.useState<VisualCategory>(() => initialConfig?.category || "chart");

  // Common Header State
  const [title, setTitle] = React.useState(initialConfig?.title || "Custom Visual Box");
  const [title, setTitle] = React.useState(initialConfig?.title || "Top Domains by Visits");
  const [icon, setIcon] = React.useState(initialConfig?.icon || "bar-chart-3");
  const [color, setColor] = React.useState(initialConfig?.color || "#2f5fb3");
  const [colSpan, setColSpan] = React.useState<WidgetColSpan>(initialConfig?.colSpan || 6);
  const [rowSpan, setRowSpan] = React.useState<1 | 2>(initialConfig?.rowSpan || 1);
  const [showAppearanceSettings, setShowAppearanceSettings] = React.useState(false);

  // Adaptive Resizable Modal state
  // Adaptive Resizable Modal state (default horizontal so Live Preview stays on the right)
  const {
    format: modalFormat,
    toggleFormat: toggleModalFormat,
    modalStyle,
    hasCustomSize,
    handleRestoreDefaults,
    startResize,
  } = useResizableModal({
    modalId: "universal_visual_builder",
    defaultVerticalWidth: 720,
    defaultHorizontalWidth: 1080,
    defaultVerticalHeight: 680,
    defaultHorizontalHeight: 660,
    minWidth: 500,
    minHeight: 420,
    defaultVerticalWidth: 740,
    defaultHorizontalWidth: 1120,
    defaultVerticalHeight: 700,
    defaultHorizontalHeight: 680,
    minWidth: 540,
    minHeight: 460,
  });

  // Resolve initial destination based on caller's context
  // Destination state
  const resolveInitialDestination = React.useCallback((): string => {
    if (destinationType === "folder" && currentFolderId) return `folder:${currentFolderId}`;
    if (destinationType === "universal_folders") return "universal_folders";
    if (destinationType === "visuals") return "visuals";
    if (destinationType === "home") return "home";

    if (currentFolderId) return `folder:${currentFolderId}`;
    const dLower = (destinationName || "").toLowerCase();
    if (dLower.includes("home")) return "home";
    if (dLower.includes("visual")) return "visuals";
    if (dLower.includes("universal")) return "universal_folders";
    const matchedFolder = folders.find((f) => f.name.toLowerCase() === dLower || f.id === destinationName);
    if (matchedFolder) return `folder:${matchedFolder.id}`;
    const lower = (destinationName || "").toLowerCase();
    if (lower.includes("visual")) return "visuals";
    if (lower.includes("folder") && currentFolderId) return `folder:${currentFolderId}`;
    return "home";
  }, [destinationType, currentFolderId, destinationName, folders]);
}, [destinationType, currentFolderId, destinationName]);

const [targetDestination, setTargetDestination] = React.useState<string>(resolveInitialDestination);
const [selectedTargetTabId, setSelectedTargetTabId] = React.useState<string>("tab_default");
const [targetTabMode, setTargetTabMode] = React.useState<"existing" | "custom_new">("existing");
const [selectedTargetTabId, setSelectedTargetTabId] = React.useState<string>("tab_default");
const [customTabName, setCustomTabName] = React.useState<string>("");

React.useEffect(() => {
  if (open) setTargetDestination(resolveInitialDestination());
}, [open, resolveInitialDestination]);

const availableDestinationTabs = React.useMemo(() => {
  if (typeof window === "undefined") return [{ id: "tab_default", label: "Overview" }];
  try {
    if (targetDestination === "universal_folders") {
      const raw = localStorage.getItem("markly_universal_folder_tabs");
      const parsed = raw ? JSON.parse(raw) : null;
      const storageKey = targetDestination.startsWith("folder:")
        ? `markly_folder_tabs_${targetDestination.replace("folder:", "")}`
        : "markly_universal_folder_tabs";
      const raw = localStorage.getItem(storageKey) || localStorage.getItem("markly_universal_folder_tabs");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } else if (targetDestination.startsWith("folder:")) {
        const fid = targetDestination.replace("folder:", "");
        const raw = localStorage.getItem(`markly_folder_tabs_${fid}`) || localStorage.getItem("markly_universal_folder_tabs");
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [{ id: "tab_default", label: "Overview" }];
  }, [targetDestination]);

React.useEffect(() => {
  if (availableDestinationTabs.length > 0) {
    if (!availableDestinationTabs.some((t: any) => t.id === selectedTargetTabId)) {
      setSelectedTargetTabId(availableDestinationTabs[0].id);
    }
  }
}, [availableDestinationTabs, selectedTargetTabId]);
// Preset Selection Tracking per tab
const [t1PresetId, setT1PresetId] = React.useState<string | null>("quick_access");
const [t2PresetId, setT2PresetId] = React.useState<string | null>("tag_popularity");
const [t3PresetId, setT3PresetId] = React.useState<string | null>("top_domains_visits");
const [t4PresetId, setT4PresetId] = React.useState<string | null>("active_topic_cloud");

React.useEffect(() => {
  if (open) {
    setTargetDestination(resolveInitialDestination());
    setTargetTabMode("existing");
    setCustomTabName("");
  }
}, [open, resolveInitialDestination]);
// -------------------------------------------------------------
// T1: SITES REFERENCE BOX STATE
// -------------------------------------------------------------
const [siteSource, setSiteSource] = React.useState<T1SiteSource>("all");
const [selectedFolderId, setSelectedFolderId] = React.useState<string>("");
const [siteIncludeSubfolders, setSiteIncludeSubfolders] = React.useState<boolean>(true);
const [selectedTag, setSelectedTag] = React.useState<string>("");
const [siteLimit, setSiteLimit] = React.useState<T1SiteLimit>("auto");
const [siteViewMode, setSiteViewMode] = React.useState<T1SiteLayout>("grid");
const [siteSortBy, setSiteSortBy] = React.useState<T1SiteSort>("recent");

// -------------------------------------------------------------
// 1. T1 SITES REFERENCE BOX STATE
// T2: OBSERVABLEHQ PLOT STATE (7 curated types)
// -------------------------------------------------------------
const [siteSource, setSiteSource] = React.useState<"all" | "favorites" | "recent" | "unsorted" | "folder" | "tag">(
  initialConfig?.siteConfig?.source || (currentFolderId ? "folder" : "all")
);
const [selectedFolderId, setSelectedFolderId] = React.useState<string>(
  initialConfig?.siteConfig?.folderId || currentFolderId || (folders[0]?.id || "")
);
const [siteIncludeSubfolders, setSiteIncludeSubfolders] = React.useState<boolean>(
  initialConfig?.siteConfig?.includeSubfolders ?? true
);
const [selectedTag, setSelectedTag] = React.useState<string>(
  initialConfig?.siteConfig?.tag || ""
);
const [siteLimit, setSiteLimit] = React.useState<number | "all" | "auto">(
  initialConfig?.siteConfig?.limit || "auto"
);
const [siteViewMode, setSiteViewMode] = React.useState<WidgetViewMode>(
  initialConfig?.siteConfig?.viewMode || "grid"
);
const [siteSortBy, setSiteSortBy] = React.useState<"recent" | "created" | "visits" | "title">(
  initialConfig?.siteConfig?.sortBy || "recent"
);
const [plotType, setPlotType] = React.useState<CuratedPlotType>("lollipop");
const [plotDimension, setPlotDimension] = React.useState<PlotDimension>("tag");
const [plotMeasure, setPlotMeasure] = React.useState<PlotMeasure>("count");
const [plotGroup, setPlotGroup] = React.useState<PlotDimension | "none">("none");
const [plotTransform, setPlotTransform] = React.useState<PlotTransform>("raw");
const [plotSortOrder, setPlotSortOrder] = React.useState<PlotSortOrder>("desc");
const [plotLimit, setPlotLimit] = React.useState<number | "all">(12);
const [plotColorScheme, setPlotColorScheme] = React.useState<string>("tableau10");
const [plotCurve, setPlotCurve] = React.useState<ObservableCurveType>("natural");
const [plotShowGrid, setPlotShowGrid] = React.useState(true);
const [plotShowTip, setPlotShowTip] = React.useState(true);
const [plotShowLegend, setPlotShowLegend] = React.useState(false);

React.useEffect(() => {
  if (open && currentFolderId) {
    setSelectedFolderId(currentFolderId);
  }
}, [open, currentFolderId]);
const [filterFolderId, setFilterFolderId] = React.useState<string | "all">("all");
const [filterMinVisits, setFilterMinVisits] = React.useState<number>(0);
const [filterOnlyFavorites, setFilterOnlyFavorites] = React.useState<boolean>(false);
const [filterOnlyAlive, setFilterOnlyAlive] = React.useState<boolean>(false);
const [filterExcludeArchived, setFilterExcludeArchived] = React.useState<boolean>(true);
const [filterProtocol, setFilterProtocol] = React.useState<"all" | "https" | "http">("all");

// -------------------------------------------------------------
// 2. T2 OBSERVABLE PLOT STATE
// T3: CLASSIC CHARTS STATE (8 curated types)
// -------------------------------------------------------------
const [plotType, setPlotType] = React.useState<ObservablePlotType>(
  initialConfig?.plotConfig?.type || "barX"
);
const [plotDimension, setPlotDimension] = React.useState<PlotDimension>(
  initialConfig?.plotConfig?.dimension || "domain"
);
const [plotMeasure, setPlotMeasure] = React.useState<PlotMeasure>(
  initialConfig?.plotConfig?.measure || "count"
);
const [plotGroup, setPlotGroup] = React.useState<PlotDimension | "none">(
  initialConfig?.plotConfig?.group || "none"
);
const [plotTransform, setPlotTransform] = React.useState<PlotTransform>(
  initialConfig?.plotConfig?.transform || "raw"
);
const [plotSortOrder, setPlotSortOrder] = React.useState<PlotSortOrder>(
  initialConfig?.plotConfig?.sortOrder || "desc"
);
const [plotLimit, setPlotLimit] = React.useState<number | "all">(
  initialConfig?.plotConfig?.limit ?? 10
);
const [plotColorScheme, setPlotColorScheme] = React.useState<string>(
  initialConfig?.plotConfig?.colorScheme || "tableau10"
);
const [plotCurve, setPlotCurve] = React.useState<ObservableCurveType>(
  initialConfig?.plotConfig?.curve || "natural"
);
const [plotShowGrid, setPlotShowGrid] = React.useState<boolean>(
  initialConfig?.plotConfig?.showGrid ?? true
);
const [plotShowTip, setPlotShowTip] = React.useState<boolean>(
  initialConfig?.plotConfig?.showTip ?? true
);
const [plotShowLegend, setPlotShowLegend] = React.useState<boolean>(
  initialConfig?.plotConfig?.showLegend ?? false
);
const [chartType, setChartType] = React.useState<VizChartType>("horizontal_bar");
const [chartDimension, setChartDimension] = React.useState<VizDimension>("domain");
const [chartMeasure, setChartMeasure] = React.useState<VizMeasure>("sum_visits");
const [chartSplitBy, setChartSplitBy] = React.useState<VizSplitByDimension | "none">("none");
const [chartSortBy, setChartSortBy] = React.useState<"measure" | "dimension">("measure");
const [chartSortDir, setChartSortDir] = React.useState<"asc" | "desc">("desc");
const [chartLimit, setChartLimit] = React.useState<number>(10);
const [chartOtherBucket, setChartOtherBucket] = React.useState<boolean>(true);
const [chartShowGrid, setChartShowGrid] = React.useState<boolean>(true);
const [chartShowLegend, setChartShowLegend] = React.useState<boolean>(false);
const [chartUnitLabel, setChartUnitLabel] = React.useState<string>("");
const [chartValuePrefix, setChartValuePrefix] = React.useState<string>("");
const [chartValueSuffix, setChartValueSuffix] = React.useState<string>("");

// Plot Filter Constraints
const [filterFolderId, setFilterFolderId] = React.useState<string>(
  initialConfig?.plotConfig?.filters?.folderId || "all"
);
const [filterMinVisits, setFilterMinVisits] = React.useState<number>(
  initialConfig?.plotConfig?.filters?.minVisits || 0
);
const [filterOnlyFavorites, setFilterOnlyFavorites] = React.useState<boolean>(
  initialConfig?.plotConfig?.filters?.onlyFavorites || false
);
const [filterOnlyAlive, setFilterOnlyAlive] = React.useState<boolean>(
  initialConfig?.plotConfig?.filters?.onlyAlive || false
);
const [filterExcludeArchived, setFilterExcludeArchived] = React.useState<boolean>(
  initialConfig?.plotConfig?.filters?.excludeArchived ?? true
);
const [filterProtocol, setFilterProtocol] = React.useState<"all" | "https" | "http">(
  initialConfig?.plotConfig?.filters?.protocol || "all"
);
const [chartFilterFolderId, setChartFilterFolderId] = React.useState<string | "all">("all");
const [chartFilterIncludeSubfolders, setChartFilterIncludeSubfolders] = React.useState<boolean>(true);
const [chartFilterFavorite, setChartFilterFavorite] = React.useState<"all" | "favorites_only">("all");
const [chartFilterStatus, setChartFilterStatus] = React.useState<"all" | "alive" | "dead" | "pending">("all");
const [chartFilterDateRange, setChartFilterDateRange] = React.useState<"all" | "24h" | "7d" | "30d" | "90d" | "1y">("all");
const [chartFilterSearch, setChartFilterSearch] = React.useState<string>("");
const [chartFilterExcludeArchived, setChartFilterExcludeArchived] = React.useState<boolean>(true);

// Active variation metadata from centralized engine
const activePlotMeta = React.useMemo(() => {
  return (
    OBSERVABLE_PLOT_VARIATIONS.find((v) => v.type === plotType) ||
    OBSERVABLE_PLOT_VARIATIONS[0]
  );
}, [plotType]);

// Adjust dimension and sort when switching to a temporal chart
const handleSelectPlotType = (newType: ObservablePlotType) => {
  setPlotType(newType);
  const meta = OBSERVABLE_PLOT_VARIATIONS.find((v) => v.type === newType);
  if (meta?.requiresTemporal) {
    if (!isTemporalDimension(plotDimension)) {
      setPlotDimension("month");
    }
    setPlotSortOrder("chrono");
  }
  if (meta?.requiresGroup && (plotGroup === "none" || plotGroup === plotDimension)) {
    setPlotGroup(plotDimension === "folder" ? "status" : "folder");
  }
};

// -------------------------------------------------------------
// 3. T3 CLASSIC CHART STATE
// T4: INTELLIGENCE SYSTEMS STATE (4 curated systems)
// -------------------------------------------------------------
const [chartType, setChartType] = React.useState<VizChartType>(
  initialConfig?.chartConfig?.chartType || "bar"
);
const [chartDimension, setChartDimension] = React.useState<VizDimension>(
  initialConfig?.chartConfig?.dimension || "domain"
);
const [chartMeasure, setChartMeasure] = React.useState<VizMeasure>(
  initialConfig?.chartConfig?.measure || "count"
);
const [chartSplitBy, setChartSplitBy] = React.useState<VizSplitByDimension | "none">(
  initialConfig?.chartConfig?.splitBy || "none"
);
const [chartSortBy, setChartSortBy] = React.useState<"measure" | "dimension">(
  initialConfig?.chartConfig?.sort?.by || "measure"
);
const [chartSortDir, setChartSortDir] = React.useState<"desc" | "asc">(
  initialConfig?.chartConfig?.sort?.direction || "desc"
);
const [chartLimit, setChartLimit] = React.useState<number>(
  initialConfig?.chartConfig?.limit ?? 10
);
const [chartOtherBucket, setChartOtherBucket] = React.useState<boolean>(
  initialConfig?.chartConfig?.otherBucket ?? true
);
const [chartShowGrid, setChartShowGrid] = React.useState<boolean>(
  initialConfig?.chartConfig?.displayOptions?.showGrid ?? true
);
const [chartShowLegend, setChartShowLegend] = React.useState<boolean>(
  initialConfig?.chartConfig?.displayOptions?.showLegend ?? true
);
const [chartUnitLabel, setChartUnitLabel] = React.useState<string>(
  initialConfig?.chartConfig?.displayOptions?.unitLabel || ""
);
const [chartValuePrefix, setChartValuePrefix] = React.useState<string>(
  initialConfig?.chartConfig?.displayOptions?.valuePrefix || ""
);
const [chartValueSuffix, setChartValueSuffix] = React.useState<string>(
  initialConfig?.chartConfig?.displayOptions?.valueSuffix || ""
);
const [intelType, setIntelType] = React.useState<CuratedIntelType>("tags");
const [intelScopeFolderId, setIntelScopeFolderId] = React.useState<string | "all">("all");
const [intelGraphDepth, setIntelGraphDepth] = React.useState<1 | 2 | 3>(2);
const [intelTagLimit, setIntelTagLimit] = React.useState<number>(30);
const [intelMinTagCount, setIntelMinTagCount] = React.useState<number>(1);
const [intelTagSort, setIntelTagSort] = React.useState<"count" | "alpha">("count");
const [intelWallLimit, setIntelWallLimit] = React.useState<number>(48);
const [intelWallSort, setIntelWallSort] = React.useState<"visits" | "recent" | "alpha">("visits");
const [intelWallDensity, setIntelWallDensity] = React.useState<"compact" | "standard" | "cozy">("standard");
const [intelOnlyFavorites, setIntelOnlyFavorites] = React.useState<boolean>(false);
const [intelOnlyAlive, setIntelOnlyAlive] = React.useState<boolean>(false);
const [intelExcludeArchived, setIntelExcludeArchived] = React.useState<boolean>(true);

// Classic Chart Filters
const [chartFilterFolderId, setChartFilterFolderId] = React.useState<string>(
  initialConfig?.chartConfig?.filters?.folderId || "all"
);
const [chartFilterIncludeSubfolders, setChartFilterIncludeSubfolders] = React.useState<boolean>(
  initialConfig?.chartConfig?.filters?.includeSubfolders ?? true
);
const [chartFilterFavorite, setChartFilterFavorite] = React.useState<"all" | "favorites_only">(
  initialConfig?.chartConfig?.filters?.favorite ? "favorites_only" : "all"
);
const [chartFilterStatus, setChartFilterStatus] = React.useState<"all" | "alive" | "dead">(
  initialConfig?.chartConfig?.filters?.status?.includes("alive")
    ? "alive"
    : initialConfig?.chartConfig?.filters?.status?.includes("dead")
      ? "dead"
      : "all"
);
const [chartFilterDateRange, setChartFilterDateRange] = React.useState<"all" | "24h" | "7d" | "30d" | "90d" | "1y">("all");
const [chartFilterSearch, setChartFilterSearch] = React.useState<string>(
  initialConfig?.chartConfig?.filters?.searchQuery || ""
);
const [chartFilterExcludeArchived, setChartFilterExcludeArchived] = React.useState<boolean>(
  !(initialConfig?.chartConfig?.filters?.includeArchived ?? false)
);

const handleSelectChartType = (newType: VizChartType) => {
  setChartType(newType);
  if (newType === "line" || newType === "area") {
    const isTemporal =
      chartDimension === "created_month" ||
      chartDimension === "created_week" ||
      chartDimension === "created_day" ||
      chartDimension === "created_year" ||
      chartDimension === "last_opened_date";
    if (!isTemporal) {
      setChartDimension("created_month");
      // Extract unique tags
      const uniqueTags = React.useMemo(() => {
        const map = new Map<string, number>();
        for (const bm of bookmarks) {
          for (const t of bm.tags || []) {
            const name = typeof t === "string" ? t : t.name;
            map.set(name, (map.get(name) || 0) + 1);
          }
          setChartSortBy("dimension");
          setChartSortDir("asc");
        } else if (newType === "stacked_bar") {
          if (chartSplitBy === "none" || chartSplitBy === chartDimension) {
            setChartSplitBy(chartDimension === "folder_top" ? "favorite" : "folder_top");
          }
        }
      };
      return Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([name]) => name);
    }, [bookmarks]);

    // -------------------------------------------------------------
    // 4. T4 INTELLIGENCE VISUAL STATE
    // PRESET APPLICATION HANDLERS (COMPLETE RESET OF STALE SETTINGS)
    // -------------------------------------------------------------
    const [intelType, setIntelType] = React.useState<"tags" | "engagement" | "wall" | "graph" | "heatmap">(
      initialConfig?.intelConfig?.type || "tags"
    );
    const [intelScopeFolderId, setIntelScopeFolderId] = React.useState<string>(
      initialConfig?.intelConfig?.folderId || "all"
    );
    const [intelGraphDepth, setIntelGraphDepth] = React.useState<number>(
      initialConfig?.intelConfig?.graphDepth ?? 2
    );
    const [intelTagLimit, setIntelTagLimit] = React.useState<number>(
      initialConfig?.intelConfig?.tagLimit ?? 30
    );
    const [intelMinTagCount, setIntelMinTagCount] = React.useState<number>(
      initialConfig?.intelConfig?.minTagCount ?? 1
    );
    const [intelTagSort, setIntelTagSort] = React.useState<"count" | "alpha">(
      initialConfig?.intelConfig?.tagSort || "count"
    );
    const [intelWallLimit, setIntelWallLimit] = React.useState<number>(
      initialConfig?.intelConfig?.wallLimit ?? 48
    );
    const [intelWallSort, setIntelWallSort] = React.useState<"visits" | "recent" | "alpha">(
      initialConfig?.intelConfig?.wallSort || "visits"
    );
    const [intelWallDensity, setIntelWallDensity] = React.useState<"compact" | "standard" | "cozy">(
      initialConfig?.intelConfig?.wallDensity || "standard"
    );
    const [intelOnlyFavorites, setIntelOnlyFavorites] = React.useState<boolean>(
      initialConfig?.intelConfig?.onlyFavorites || false
    );
    const [intelOnlyAlive, setIntelOnlyAlive] = React.useState<boolean>(
      initialConfig?.intelConfig?.onlyAlive || false
    );
    const [intelExcludeArchived, setIntelExcludeArchived] = React.useState<boolean>(
      initialConfig?.intelConfig?.excludeArchived ?? true
    );
    const applyT1Preset = React.useCallback((presetId: string) => {
      const preset = T1_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setT1PresetId(preset.id);
      setSiteSource(preset.config.source);
      setSiteViewMode(preset.config.viewMode);
      setSiteLimit(preset.config.limit);
      setSiteSortBy(preset.config.sortBy);
      setSiteIncludeSubfolders(preset.config.includeSubfolders ?? true);
      if (preset.config.source !== "folder") setSelectedFolderId("");
      if (preset.config.source !== "tag") setSelectedTag("");
      setTitle(preset.label);
    }, []);

    // -------------------------------------------------------------
    // DETERMINISTIC PRESET HANDLERS
    // -------------------------------------------------------------
    const handleApplyClassicPreset = (preset: (typeof CLASSIC_CHART_PRESETS)[number]) => {
      const applyT2Preset = React.useCallback((presetId: string) => {
        const preset = T2_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        setT2PresetId(preset.id);
        setPlotType(preset.type);
        setPlotDimension(preset.dimension);
        setPlotMeasure(preset.measure);
        setPlotGroup(preset.group);
        setPlotTransform(preset.transform);
        setPlotSortOrder(preset.sortOrder);
        setPlotLimit(preset.limit);
        setPlotColorScheme(preset.colorScheme);
        setPlotShowLegend(preset.showLegend);
        setPlotShowGrid(preset.showGrid);
        setPlotShowTip(preset.showTip);
        setPlotCurve("natural");
        // Reset stale filters
        setFilterFolderId("all");
        setFilterMinVisits(0);
        setFilterOnlyFavorites(false);
        setFilterOnlyAlive(false);
        setFilterExcludeArchived(true);
        setFilterProtocol("all");
        setTitle(preset.label);
      }, []);

      const applyT3Preset = React.useCallback((presetId: string) => {
        const preset = T3_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        setT3PresetId(preset.id);
        setChartType(preset.chartType);
        setChartDimension(preset.dimension);
        setChartMeasure(preset.measure);
        setChartSplitBy(preset.splitBy || "none");
        setChartLimit(preset.limit);
        setChartOtherBucket(preset.otherBucket);
        setChartSortBy(preset.sort.by);
        setChartSortDir(preset.sort.direction);

        // Deterministically reset filters to default
        setChartSortBy(preset.sortBy);
        setChartSortDir(preset.sortDirection);
        setChartShowGrid(preset.showGrid);
        setChartShowLegend(preset.showLegend);
        setChartUnitLabel(preset.unitLabel || "");
        setChartValuePrefix("");
        setChartValueSuffix("");
        // Reset stale filters
        setChartFilterFolderId("all");
        setChartFilterIncludeSubfolders(true);
        setChartFilterFavorite("all");
        setChartFilterStatus("all");
        setChartFilterDateRange("all");
        setChartFilterSearch("");
        setChartFilterExcludeArchived(true);
      };
      setTitle(preset.label);
    }, []);

    const handleApplyIntelPreset = (preset: (typeof INTEL_PRESETS)[number]) => {
      const applyT4Preset = React.useCallback((presetId: string) => {
        const preset = T4_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        setT4PresetId(preset.id);
        setIntelType(preset.type);
        setIntelScopeFolderId(preset.folderId);
        setIntelOnlyFavorites(preset.onlyFavorites);
        setIntelOnlyAlive(preset.onlyAlive);
        setIntelExcludeArchived(preset.excludeArchived);
        setIntelTagLimit(preset.tagLimit);
        setIntelMinTagCount(preset.minTagCount);
        setIntelTagSort(preset.tagSort);
        setIntelWallLimit(preset.wallLimit);
        setIntelWallSort(preset.wallSort);
        setIntelWallDensity(preset.wallDensity);
        setIntelGraphDepth(preset.graphDepth);
        setTitle(preset.label);
        setIntelType(preset.type);
      }, []);

      // Reset base filters
      setIntelScopeFolderId("all");
      setIntelOnlyFavorites(false);
      setIntelOnlyAlive(false);
      setIntelExcludeArchived(true);
      // Hydrate initialConfig when editing an existing visual
      React.useEffect(() => {
        if (!initialConfig) return;
        setActiveTab(initialConfig.category || "chart");
        setTitle(initialConfig.title || "Custom Visual");
        if (initialConfig.icon) setIcon(initialConfig.icon);
        if (initialConfig.color) setColor(initialConfig.color);
        if (initialConfig.colSpan) setColSpan(initialConfig.colSpan);
        if (initialConfig.rowSpan) setRowSpan(initialConfig.rowSpan);

        if ("tagLimit" in preset && preset.tagLimit) setIntelTagLimit(preset.tagLimit);
        if ("minTagCount" in preset && preset.minTagCount) setIntelMinTagCount(preset.minTagCount);
        if ("tagSort" in preset && preset.tagSort) setIntelTagSort(preset.tagSort);
        if ("wallLimit" in preset && preset.wallLimit) setIntelWallLimit(preset.wallLimit);
        if ("wallSort" in preset && preset.wallSort) setIntelWallSort(preset.wallSort);
        if ("graphDepth" in preset && preset.graphDepth) setIntelGraphDepth(preset.graphDepth);
        if ("onlyFavorites" in preset && preset.onlyFavorites !== undefined) setIntelOnlyFavorites(preset.onlyFavorites);
        if ("excludeArchived" in preset && preset.excludeArchived !== undefined) setIntelExcludeArchived(preset.excludeArchived);
      };
      if (initialConfig.siteConfig) {
        setT1PresetId(null);
        setSiteSource(initialConfig.siteConfig.source || "all");
        if (initialConfig.siteConfig.folderId) setSelectedFolderId(initialConfig.siteConfig.folderId);
        setSiteIncludeSubfolders(initialConfig.siteConfig.includeSubfolders ?? true);
        if (initialConfig.siteConfig.tag) setSelectedTag(initialConfig.siteConfig.tag);
        if (initialConfig.siteConfig.limit) setSiteLimit(initialConfig.siteConfig.limit as T1SiteLimit);
        if (initialConfig.siteConfig.viewMode) {
          const vm = initialConfig.siteConfig.viewMode;
          setSiteViewMode((vm === "cards" ? "grid" : vm) as T1SiteLayout);
        }
        if (initialConfig.siteConfig.sortBy) {
          const sb = initialConfig.siteConfig.sortBy;
          setSiteSortBy((sb === "title" ? "alpha" : sb) as T1SiteSort);
        }
      }

      // Sync when initialConfig changes
      React.useEffect(() => {
        if (initialConfig) {
          setActiveTab(initialConfig.category || "chart");
          setTitle(initialConfig.title || "Custom Visual Box");
          if (initialConfig.colSpan) setColSpan(initialConfig.colSpan);
          if (initialConfig.rowSpan) setRowSpan(initialConfig.rowSpan);
          if (initialConfig.icon) setIcon(initialConfig.icon);
          if (initialConfig.color) setColor(initialConfig.color);
          if (initialConfig.plotConfig) {
            setT2PresetId(null);
            const validPlot = CURATED_PLOT_CATALOG.some((p) => p.type === initialConfig.plotConfig!.type);
            setPlotType(validPlot ? (initialConfig.plotConfig.type as CuratedPlotType) : "lollipop");
            if (initialConfig.plotConfig.dimension) setPlotDimension(initialConfig.plotConfig.dimension);
            if (initialConfig.plotConfig.measure) setPlotMeasure(initialConfig.plotConfig.measure);
            setPlotGroup(initialConfig.plotConfig.group || "none");
            setPlotTransform(initialConfig.plotConfig.transform || "raw");
            setPlotSortOrder(initialConfig.plotConfig.sortOrder || "desc");
            if (initialConfig.plotConfig.limit !== undefined) setPlotLimit(initialConfig.plotConfig.limit);
            if (initialConfig.plotConfig.colorScheme) setPlotColorScheme(initialConfig.plotConfig.colorScheme);
            if (initialConfig.plotConfig.curve) setPlotCurve(initialConfig.plotConfig.curve);
            if (initialConfig.plotConfig.showGrid !== undefined) setPlotShowGrid(initialConfig.plotConfig.showGrid);
            if (initialConfig.plotConfig.showTip !== undefined) setPlotShowTip(initialConfig.plotConfig.showTip);
            if (initialConfig.plotConfig.showLegend !== undefined) setPlotShowLegend(initialConfig.plotConfig.showLegend);
            if (initialConfig.plotConfig.filters) {
              const f = initialConfig.plotConfig.filters;
              setFilterFolderId(f.folderId || "all");
              setFilterMinVisits(f.minVisits || 0);
              setFilterOnlyFavorites(Boolean(f.onlyFavorites));
              setFilterOnlyAlive(Boolean(f.onlyAlive));
              setFilterExcludeArchived(f.excludeArchived ?? true);
              setFilterProtocol(f.protocol || "all");
            }
          }

          if (initialConfig.siteConfig) {
            setSiteSource(initialConfig.siteConfig.source || "all");
            setSelectedFolderId(initialConfig.siteConfig.folderId || (folders[0]?.id ?? ""));
            setSiteIncludeSubfolders(initialConfig.siteConfig.includeSubfolders ?? true);
            setSelectedTag(initialConfig.siteConfig.tag || "");
            setSiteLimit(initialConfig.siteConfig.limit || "auto");
            setSiteViewMode(initialConfig.siteConfig.viewMode || "grid");
            setSiteSortBy(initialConfig.siteConfig.sortBy || "recent");
            if (initialConfig.chartConfig) {
              setT3PresetId(null);
              const cc = initialConfig.chartConfig;
              setChartType(cc.chartType || "bar");
              setChartDimension(cc.dimension || "domain");
              setChartMeasure(cc.measure || "count");
              setChartSplitBy(cc.splitBy || "none");
              if (cc.sort) {
                setChartSortBy(cc.sort.by || "measure");
                setChartSortDir(cc.sort.direction || "desc");
              }
              if (initialConfig.plotConfig) {
                setPlotType(initialConfig.plotConfig.type || "barX");
                setPlotDimension(initialConfig.plotConfig.dimension || "domain");
                setPlotMeasure(initialConfig.plotConfig.measure || "count");
                setPlotGroup(initialConfig.plotConfig.group || "none");
                setPlotTransform(initialConfig.plotConfig.transform || "raw");
                setPlotSortOrder(initialConfig.plotConfig.sortOrder || "desc");
                setPlotLimit(initialConfig.plotConfig.limit ?? 10);
                setPlotColorScheme(initialConfig.plotConfig.colorScheme || "tableau10");
                setPlotCurve(initialConfig.plotConfig.curve || "natural");
                setPlotShowGrid(initialConfig.plotConfig.showGrid ?? true);
                setPlotShowTip(initialConfig.plotConfig.showTip ?? true);
                setPlotShowLegend(initialConfig.plotConfig.showLegend ?? false);
                if (initialConfig.plotConfig.filters) {
                  setFilterFolderId(initialConfig.plotConfig.filters.folderId || "all");
                  setFilterMinVisits(initialConfig.plotConfig.filters.minVisits || 0);
                  setFilterOnlyFavorites(initialConfig.plotConfig.filters.onlyFavorites || false);
                  setFilterOnlyAlive(initialConfig.plotConfig.filters.onlyAlive || false);
                  setFilterExcludeArchived(initialConfig.plotConfig.filters.excludeArchived ?? true);
                  setFilterProtocol(initialConfig.plotConfig.filters.protocol || "all");
                }
                if (cc.limit) setChartLimit(cc.limit);
                if (cc.otherBucket !== undefined) setChartOtherBucket(cc.otherBucket);
                if (cc.displayOptions) {
                  setChartShowGrid(cc.displayOptions.showGrid ?? true);
                  setChartShowLegend(cc.displayOptions.showLegend ?? false);
                  setChartUnitLabel(cc.displayOptions.unitLabel || "");
                  setChartValuePrefix(cc.displayOptions.valuePrefix || "");
                  setChartValueSuffix(cc.displayOptions.valueSuffix || "");
                }
                if (initialConfig.chartConfig) {
                  setChartType(initialConfig.chartConfig.chartType || "bar");
                  setChartDimension(initialConfig.chartConfig.dimension || "domain");
                  setChartMeasure(initialConfig.chartConfig.measure || "count");
                  setChartSplitBy(initialConfig.chartConfig.splitBy || "none");
                  setChartLimit(initialConfig.chartConfig.limit ?? 10);
                  setChartOtherBucket(initialConfig.chartConfig.otherBucket ?? true);
                  if (initialConfig.chartConfig.sort) {
                    setChartSortBy(initialConfig.chartConfig.sort.by || "measure");
                    setChartSortDir(initialConfig.chartConfig.sort.direction || "desc");
                  }
                  if (initialConfig.chartConfig.displayOptions) {
                    setChartShowGrid(initialConfig.chartConfig.displayOptions.showGrid ?? true);
                    setChartShowLegend(initialConfig.chartConfig.displayOptions.showLegend ?? true);
                    setChartUnitLabel(initialConfig.chartConfig.displayOptions.unitLabel || "");
                    setChartValuePrefix(initialConfig.chartConfig.displayOptions.valuePrefix || "");
                    setChartValueSuffix(initialConfig.chartConfig.displayOptions.valueSuffix || "");
                  }
                  if (initialConfig.chartConfig.filters) {
                    setChartFilterFolderId(initialConfig.chartConfig.filters.folderId || "all");
                    setChartFilterIncludeSubfolders(initialConfig.chartConfig.filters.includeSubfolders ?? true);
                    setChartFilterFavorite(initialConfig.chartConfig.filters.favorite ? "favorites_only" : "all");
                    if (initialConfig.chartConfig.filters.status?.includes("alive")) setChartFilterStatus("alive");
                    else if (initialConfig.chartConfig.filters.status?.includes("dead")) setChartFilterStatus("dead");
                    else setChartFilterStatus("all");
                    setChartFilterSearch(initialConfig.chartConfig.filters.searchQuery || "");
                    setChartFilterExcludeArchived(!(initialConfig.chartConfig.filters.includeArchived ?? false));
                  }
                  if (cc.filters) {
                    setChartFilterFolderId(cc.filters.folderId || "all");
                    setChartFilterIncludeSubfolders(cc.filters.includeSubfolders ?? true);
                    setChartFilterFavorite(cc.filters.favorite ? "favorites_only" : "all");
                    if (cc.filters.status?.includes("alive")) setChartFilterStatus("alive");
                    else if (cc.filters.status?.includes("dead")) setChartFilterStatus("dead");
                    else if (cc.filters.status?.includes("pending")) setChartFilterStatus("pending");
                    else setChartFilterStatus("all");
                    setChartFilterSearch(cc.filters.searchQuery || "");
                    setChartFilterExcludeArchived(!(cc.filters.includeArchived ?? false));
                  }
                  if (initialConfig.intelConfig) {
                    setIntelType(initialConfig.intelConfig.type || "tags");
                    if (initialConfig.intelConfig.folderId) setIntelScopeFolderId(initialConfig.intelConfig.folderId);
                    if (initialConfig.intelConfig.graphDepth) setIntelGraphDepth(initialConfig.intelConfig.graphDepth);
                    if (initialConfig.intelConfig.tagLimit) setIntelTagLimit(initialConfig.intelConfig.tagLimit);
                    if (initialConfig.intelConfig.minTagCount) setIntelMinTagCount(initialConfig.intelConfig.minTagCount);
                    if (initialConfig.intelConfig.tagSort) setIntelTagSort(initialConfig.intelConfig.tagSort);
                    if (initialConfig.intelConfig.wallLimit) setIntelWallLimit(initialConfig.intelConfig.wallLimit);
                    if (initialConfig.intelConfig.wallSort) setIntelWallSort(initialConfig.intelConfig.wallSort);
                    if (initialConfig.intelConfig.wallDensity) setIntelWallDensity(initialConfig.intelConfig.wallDensity);
                    if (initialConfig.intelConfig.onlyFavorites !== undefined) setIntelOnlyFavorites(initialConfig.intelConfig.onlyFavorites);
                    if (initialConfig.intelConfig.onlyAlive !== undefined) setIntelOnlyAlive(initialConfig.intelConfig.onlyAlive);
                    if (initialConfig.intelConfig.excludeArchived !== undefined) setIntelExcludeArchived(initialConfig.intelConfig.excludeArchived);
                  }
                }
              }, [initialConfig, folders]);

      if (initialConfig.intelConfig) {
        setT4PresetId(null);
        const ic = initialConfig.intelConfig;
        const validIntel = CURATED_INTEL_CATALOG.some((i) => i.id === ic.type);
        setIntelType(validIntel ? (ic.type as CuratedIntelType) : "tags");
        setIntelScopeFolderId(ic.folderId || "all");
        if (ic.graphDepth === 1 || ic.graphDepth === 2 || ic.graphDepth === 3) setIntelGraphDepth(ic.graphDepth);
        if (ic.tagLimit) setIntelTagLimit(ic.tagLimit);
        if (ic.minTagCount) setIntelMinTagCount(ic.minTagCount);
        if (ic.tagSort) setIntelTagSort(ic.tagSort);
        if (ic.wallLimit) setIntelWallLimit(ic.wallLimit);
        if (ic.wallSort) setIntelWallSort(ic.wallSort);
        if (ic.wallDensity) setIntelWallDensity(ic.wallDensity);
        if (ic.onlyFavorites !== undefined) setIntelOnlyFavorites(ic.onlyFavorites);
        if (ic.onlyAlive !== undefined) setIntelOnlyAlive(ic.onlyAlive);
        if (ic.excludeArchived !== undefined) setIntelExcludeArchived(ic.excludeArchived);
      }
    }, [initialConfig]);

    // -------------------------------------------------------------
    // DESTINATION DISPATCHER
    // CAPABILITY METADATA LOOKUPS
    // -------------------------------------------------------------
    const dispatchToDestination = (config: UniversalVisualConfig) => {
      onSave(config);
      const plotMeta = React.useMemo(
        () => CURATED_PLOT_CATALOG.find((p) => p.type === plotType) || CURATED_PLOT_CATALOG[0],
        [plotType]
      );

      if (typeof window !== "undefined") {
        try {
          const isStudio =
            config.category === "plot_studio" ||
            config.category === "chart_studio" ||
            config.category === "intel_studio" ||
            config.category === "sites_studio" ||
            config.id.startsWith("studio_");
          const chartMeta = React.useMemo(
            () => CLASSIC_CHART_CATALOG.find((c) => c.type === chartType) || CLASSIC_CHART_CATALOG[0],
            [chartType]
          );

          const targetId = isStudio ? config.id.replace(/^custom:/, "") : config.id;
          const targetKind = isStudio ? config.category : (config.category === "plot" ? "plot" : config.category);
          // Automatic state coherence when plotType changes manually
          const handleSelectPlotType = (newType: CuratedPlotType) => {
            setT2PresetId(null);
            setPlotType(newType);
            const meta = CURATED_PLOT_CATALOG.find((p) => p.type === newType);
            if (!meta) return;

            if (targetDestination === "home" || targetDestination === "visuals") {
              const stored = localStorage.getItem("markly_home_widgets");
              let list = stored ? JSON.parse(stored) : [];
              if (!Array.isArray(list)) list = [];
              if (meta.requiresTemporal) {
                if (!T2_TIME_DIMENSIONS.includes(plotDimension)) setPlotDimension("month");
                setPlotSortOrder("chrono");
                setPlotLimit("all");
              } else {
                if (plotSortOrder === "chrono") setPlotSortOrder("desc");
                if (plotLimit === "all") setPlotLimit(12);
              }

              list = list.filter((w: any) => w.id !== targetId && w.id !== `custom:${targetId}` && w.id !== config.id);

              list.unshift({
                id: targetId,
                label: config.title,
                visible: true,
                kind: isStudio ? "studio" : "custom",
                category: config.category,
                colSpan: config.colSpan || 12,
                rowSpan: config.rowSpan || 2,
                icon: config.icon,
                color: config.color,
                plotConfig: config.plotConfig,
                chartConfig: config.chartConfig,
                intelConfig: config.intelConfig,
                siteConfig: config.siteConfig,
                vizConfig: (config as any).chartConfig || {
                  version: 1,
                  id: targetId,
                  title: config.title,
                  chartType: (config as any).chartConfig?.chartType || "bar",
                  dimension: (config as any).chartConfig?.dimension || "domain",
                  measure: (config as any).chartConfig?.measure || "count",
                  filters: (config as any).chartConfig?.filters || {},
                  sort: (config as any).chartConfig?.sort || { by: "measure", direction: "desc" },
                  limit: (config as any).chartConfig?.limit || 8,
                  otherBucket: true,
                },
              });
              localStorage.setItem("markly_home_widgets", JSON.stringify(list));
              window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
              window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));

              if (targetDestination === "visuals") {
                try {
                  const hidden = localStorage.getItem("markly_hidden_visual_studio_units");
                  if (hidden) {
                    const hiddenList = JSON.parse(hidden).filter((i: string) => i !== targetId && i !== config.id);
                    localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(hiddenList));
                  }
                } catch { }
                window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: targetId } }));
                window.dispatchEvent(new CustomEvent("markly-visuals-preset-applied", { detail: { unhiddenId: targetId } }));
              }
            } else if (targetDestination === "universal_folders") {
              const raw = localStorage.getItem("markly_universal_folder_tabs");
              let tabs = raw ? JSON.parse(raw) : [];
              if (!Array.isArray(tabs) || tabs.length === 0) {
                tabs = [{ id: "tab_default", label: "Overview", visuals: [] }];
              }
              let targetTab: any;
              if (targetTabMode === "custom_new" && customTabName.trim()) {
                const newTabId = `tab_custom_${Date.now()}`;
                targetTab = { id: newTabId, label: customTabName.trim(), visuals: [] };
                tabs.push(targetTab);
              } else {
                targetTab = tabs.find((t: any) => t.id === selectedTargetTabId) || tabs[0];
              }
              targetTab.visuals = (targetTab.visuals || []).filter((v: any) => v.id !== targetId && v.id !== `custom:${targetId}` && v.id !== config.id);
              targetTab.visuals.unshift({
                id: targetId,
                title: config.title,
                kind: targetKind,
                category: config.category,
                colSpan: config.colSpan || 12,
                rowSpan: config.rowSpan || 2,
                plotConfig: config.plotConfig,
                chartConfig: config.chartConfig,
                intelConfig: config.intelConfig,
                siteConfig: config.siteConfig,
                vizConfig: (config as any).chartConfig,
              });
              localStorage.setItem("markly_universal_folder_tabs", JSON.stringify(tabs));
              window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: tabs }));
              window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: targetTab.id } }));
              window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
            } else if (targetDestination.startsWith("folder:")) {
              const folderId = targetDestination.replace("folder:", "");
              const updateFolderTabs = (key: string) => {
                const raw = localStorage.getItem(key) || localStorage.getItem("markly_universal_folder_tabs");
                let tabs = raw ? JSON.parse(raw) : [];
                if (!Array.isArray(tabs) || tabs.length === 0) {
                  tabs = [{ id: "tab_default", label: "Overview", visuals: [] }];
                }
                let targetTab: any;
                if (targetTabMode === "custom_new" && customTabName.trim()) {
                  const newTabId = `tab_custom_${Date.now()}`;
                  targetTab = { id: newTabId, label: customTabName.trim(), visuals: [] };
                  tabs.push(targetTab);
                  localStorage.setItem(`markly_folder_viz_is_custom_${folderId}`, "true");
                } else {
                  targetTab = tabs.find((t: any) => t.id === selectedTargetTabId) || tabs[0];
                }
                targetTab.visuals = (targetTab.visuals || []).filter((v: any) => v.id !== targetId && v.id !== `custom:${targetId}` && v.id !== config.id);
                targetTab.visuals.unshift({
                  id: targetId,
                  title: config.title,
                  kind: targetKind,
                  category: config.category,
                  colSpan: config.colSpan || 12,
                  rowSpan: config.rowSpan || 2,
                  plotConfig: config.plotConfig,
                  chartConfig: config.chartConfig,
                  intelConfig: config.intelConfig,
                  siteConfig: config.siteConfig,
                });
                localStorage.setItem(key, JSON.stringify(tabs));
                return targetTab;
              };

              const targetTab = updateFolderTabs(`markly_folder_tabs_${folderId}`);
              window.dispatchEvent(
                new CustomEvent("markly-folder-tabs-updated", {
                  detail: { folderId, scope: "custom", activeTabId: targetTab?.id },
                })
              );
              if (targetTab?.id) {
                window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: targetTab.id } }));
              }
              window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated"));
              window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
            }
          } catch (err) {
            console.error("dispatchToDestination error:", err);
            if (meta.requiresGroup) {
              if (plotGroup === "none" || plotGroup === plotDimension) {
                const fallbackGroup = T2_GROUP_DIMENSIONS.find((g) => g.id !== plotDimension)?.id || "status";
                setPlotGroup(fallbackGroup);
              }
            } else {
              setPlotGroup("none");
            }

            setPlotShowLegend(meta.defaultShowLegend);
            if (!meta.compatibleTransforms.includes(plotTransform)) {
              setPlotTransform("raw");
            }
          };

          // -------------------------------------------------------------
          // PREVIEW DATA COMPUTATIONS
          // -------------------------------------------------------------
          // Automatic state coherence when chartType changes manually
          const handleSelectChartType = (newType: VizChartType) => {
            setT3PresetId(null);
            setChartType(newType);
            const meta = CLASSIC_CHART_CATALOG.find((c) => c.type === newType);
            if (!meta) return;

            // All distinct tags for tag filtering
            const allTags = React.useMemo(() => {
              const s = new Set<string>();
              bookmarks.forEach((b) => {
                (b.tags || []).forEach((t: any) => s.add(typeof t === "string" ? t : t.name));
              });
              return Array.from(s).sort();
            }, [bookmarks]);

            // T1 Sites Reference Box Preview dataset
            const previewSiteValidation = React.useMemo(() => {
              if (siteSource === "folder" && !selectedFolderId) {
                return { valid: false, message: "Please choose a folder collection to display bookmarks." };
                if (meta.requiresTimeDimension) {
                  if (!T3_TIME_DIMENSIONS.includes(chartDimension)) setChartDimension("created_month");
                  setChartSortBy("dimension");
                  setChartSortDir("asc");
                  setChartOtherBucket(false);
                } else {
                  setChartSortBy("measure");
                  setChartSortDir("desc");
                }
                if (siteSource === "tag" && !selectedTag) {
                  return { valid: false, message: "Please select a topic tag to display bookmarks." };
                }
                return { valid: true, message: "" };
              }, [siteSource, selectedFolderId, selectedTag]);

            const previewSiteItems = React.useMemo(() => {
              if (!previewSiteValidation.valid) {
                return [];
                if (!meta.allowsTagDimension && chartDimension === "tag") {
                  setChartDimension("status");
                }

                let result = bookmarks.filter((b) => !b.isArchived);

                if (siteSource === "favorites") {
                  result = result.filter((b) => b.isFavorite);
                } else if (siteSource === "recent") {
                  result = result.filter((b) => (b.visitCount || 0) > 0 || b.lastVisitedAt || b.lastClickedAt);
                } else if (siteSource === "unsorted") {
                  result = result.filter((b) => !b.folderId);
                } else if (siteSource === "folder") {
                  if (siteIncludeSubfolders) {
                    const descendants = getDescendantFolderIds(selectedFolderId, folders);
                    result = result.filter((b) => b.folderId && descendants.has(b.folderId));
                  } else {
                    result = result.filter((b) => b.folderId === selectedFolderId);
                    if (meta.requiresBreakdown) {
                      if (chartSplitBy === "none" || chartSplitBy === (chartDimension as string)) {
                        const fallbackSplit = T3_SPLIT_DIMENSIONS.find((s) => s.id !== (chartDimension as string))?.id || "status";
                        setChartSplitBy(fallbackSplit);
                      }
                    } else if (siteSource === "tag") {
                      const lower = selectedTag.toLowerCase().trim();
                      result = result.filter((b) =>
                        b.tags?.some((t: any) => (typeof t === "string" ? t : t.name).toLowerCase().trim() === lower)
                      );
                    }

                    if (siteSortBy === "visits") {
                      result.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
                    } else if (siteSortBy === "created") {
                      result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                    } else if (siteSortBy === "title") {
                      result.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
                      setChartShowLegend(true);
                    } else {
                      result.sort((a, b) => {
                        const tA = new Date(a.lastClickedAt || a.lastVisitedAt || a.createdAt).getTime();
                        const tB = new Date(b.lastClickedAt || b.lastVisitedAt || b.createdAt).getTime();
                        return tB - tA;
                      });
                      setChartSplitBy("none");
                    }

                    return result;
                  }, [bookmarks, folders, siteSource, selectedFolderId, siteIncludeSubfolders, selectedTag, siteSortBy, previewSiteValidation]);
            if (!meta.supportsOtherBucket) setChartOtherBucket(false);
            setChartShowLegend(meta.supportsLegend);
            setChartShowGrid(meta.supportsGrid);
          };

          // T2 Observable Plot Preview dataset & validation
          const previewPlotValidation = React.useMemo(() => {
            if (activePlotMeta.requiresGroup && (plotGroup === "none" || plotGroup === plotDimension)) {
              return {
                valid: false,
                message: `${activePlotMeta.label} requires a secondary grouping category distinct from ${plotDimension}.`,
              };
              // -------------------------------------------------------------
              // VALIDATION (SHARED BETWEEN PREVIEW & SAVE BUTTON)
              // -------------------------------------------------------------
              const activeValidation = React.useMemo(() => {
                if (activeTab === "sites") {
                  return validateT1Config({ source: siteSource, folderId: selectedFolderId, tag: selectedTag });
                }
                if (activePlotMeta.requiresTemporal && !isTemporalDimension(plotDimension)) {
                  return {
                    valid: false,
                    message: `${activePlotMeta.label} requires a chronological time dimension (Month, Week, Day, Year, or Recency).`,
                  };
                  if (activeTab === "plot") {
                    return validateT2Config({
                      type: plotType,
                      dimension: plotDimension,
                      measure: plotMeasure,
                      group: plotGroup,
                      transform: plotTransform,
                    });
                  }
                  return { valid: true, message: "" };
                }, [activePlotMeta, plotGroup, plotDimension]);
              if (activeTab === "chart") {
                return validateT3Config({
                  chartType,
                  dimension: chartDimension,
                  measure: chartMeasure,
                  splitBy: chartSplitBy,
                });
              }
              if (activeTab === "intel") {
                return validateT4Config({ type: intelType });
              }
              return { valid: true, errors: [], warnings: [] };
            }, [
              activeTab,
              siteSource,
              selectedFolderId,
              selectedTag,
              plotType,
              plotDimension,
              plotMeasure,
              plotGroup,
              plotTransform,
              chartType,
              chartDimension,
              chartMeasure,
              chartSplitBy,
              intelType,
            ]);

          // -------------------------------------------------------------
          // REAL-TIME PREVIEW COMPUTATIONS
          // -------------------------------------------------------------
          const previewSiteItems = React.useMemo(() => {
            return filterAndSortT1Sites(bookmarks, folders, {
              source: siteSource,
              folderId: selectedFolderId,
              includeSubfolders: siteIncludeSubfolders,
              tag: selectedTag,
              viewMode: siteViewMode,
              limit: siteLimit,
              sortBy: siteSortBy,
            });
          }, [bookmarks, folders, siteSource, selectedFolderId, siteIncludeSubfolders, selectedTag, siteViewMode, siteLimit, siteSortBy]);

          const previewPlotData = React.useMemo(() => {
            if (!previewPlotValidation.valid) {
              return [];
            }
            if (activeTab === "plot" && !activeValidation.valid) return [];
            return computePlotData(bookmarks, folders, {
              type: plotType,
              dimension: plotDimension,
              measure: plotMeasure,
              group: plotGroup,
              transform: plotTransform,
              sortOrder: plotSortOrder,
              limit: plotLimit,
              colorScheme: plotColorScheme,
              curve: plotCurve,
              showGrid: plotShowGrid,
              showTip: plotShowTip,
              showLegend: plotShowLegend,
              filters: {
                folderId: filterFolderId,
                minVisits: filterMinVisits,
                onlyFavorites: filterOnlyFavorites,
                onlyAlive: filterOnlyAlive,
                excludeArchived: filterExcludeArchived,
                protocol: filterProtocol,
              },
            });
          }, [
            activeTab,
            activeValidation.valid,
            bookmarks,
            folders,
            plotType,
            plotDimension,
            plotMeasure,
            plotGroup,
            plotTransform,
            plotSortOrder,
            plotLimit,
            plotColorScheme,
            plotCurve,
            plotShowGrid,
            plotShowTip,
            plotShowLegend,
            filterFolderId,
            filterMinVisits,
            filterOnlyFavorites,
            filterOnlyAlive,
            filterExcludeArchived,
            filterProtocol,
            previewPlotValidation,
          ]);

          // T3 Classic Chart Preview dataset & validation
          const previewChartValidation = React.useMemo(() => {
            if (chartType === "stacked_bar") {
              if (!chartSplitBy || chartSplitBy === "none" || chartSplitBy === chartDimension) {
                return {
                  valid: false,
                  message: "Stacked Bar chart requires a distinct secondary breakdown category (Break down by).",
                };
              }
            }
            if (chartType === "line" || chartType === "area") {
              const isTemporal =
                chartDimension === "created_month" ||
                chartDimension === "created_week" ||
                chartDimension === "created_day" ||
                chartDimension === "created_year" ||
                chartDimension === "last_opened_date";
              if (!isTemporal) {
                return {
                  valid: false,
                  message: `${chartType === "line" ? "Line" : "Area"} chart requires a chronological date dimension.`,
                };
              }
            }
            return { valid: true, message: "" };
          }, [chartType, chartSplitBy, chartDimension]);

          const previewChartConfig: VizConfig = React.useMemo(() => {
            const filters: any = {};
            if (chartFilterFolderId !== "all") {
              filters.folderId = chartFilterFolderId;
              filters.includeSubfolders = chartFilterIncludeSubfolders;
            }
            if (chartFilterFavorite === "favorites_only") {
              filters.favorite = true;
            }
            if (chartFilterStatus === "alive") {
              filters.status = ["alive"];
            } else if (chartFilterStatus === "dead") {
              filters.status = ["dead"];
            }
            if (chartFilterFavorite === "favorites_only") filters.favorite = true;
            if (chartFilterStatus !== "all") filters.status = [chartFilterStatus];
            if (chartFilterDateRange !== "all") {
              const now = Date.now();
              const days =
                chartFilterDateRange === "24h"
                  ? 1
                  : chartFilterDateRange === "7d"
                    ? 7
                    : chartFilterDateRange === "30d"
                      ? 30
                      : chartFilterDateRange === "90d"
                        ? 90
                        : 365;
              const daysMap = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "1y": 365 };
              filters.dateRangeField = "created";
              filters.dateAfter = now - days * 24 * 60 * 60 * 1000;
              filters.dateAfter = now - daysMap[chartFilterDateRange] * 24 * 60 * 60 * 1000;
            }
            if (chartFilterSearch.trim()) {
              filters.searchQuery = chartFilterSearch.trim();
            }
            if (chartFilterSearch.trim()) filters.searchQuery = chartFilterSearch.trim();
            filters.includeArchived = !chartFilterExcludeArchived;

            return {
              version: 1,
              id: "preview_chart",
              title: title || "Classic Chart Preview",
              id: "preview",
              title: title || "Chart Preview",
              chartType,
              dimension: chartDimension,
              splitBy: chartSplitBy === "none" ? undefined : chartSplitBy,
              measure: chartMeasure,
              filters,
              sort: { by: chartSortBy, direction: chartSortDir },
              limit: chartLimit,
              otherBucket: chartOtherBucket,
              displayOptions: {
                showGrid: chartShowGrid,
                showLegend: chartShowLegend,
                colorAccent: color || "#2f5fb3",
                unitLabel: chartUnitLabel || undefined,
                valuePrefix: chartValuePrefix || undefined,
                valueSuffix: chartValueSuffix || undefined,
              },
            };
          }, [
            title,
            color,
            chartType,
            chartDimension,
            chartSplitBy,
            chartMeasure,
            chartSplitBy,
            chartSortBy,
            chartSortDir,
            chartLimit,
            chartOtherBucket,
            chartShowGrid,
            chartShowLegend,
            color,
            chartUnitLabel,
            chartValuePrefix,
            chartValueSuffix,
            chartFilterFolderId,
            chartFilterIncludeSubfolders,
            chartFilterFavorite,
            chartFilterStatus,
            chartFilterDateRange,
            chartFilterSearch,
            chartFilterExcludeArchived,
          ]);

          // T4 Intelligence Preview dataset
          const filteredIntelBookmarks = React.useMemo(() => {
            let list = bookmarks;
            if (intelScopeFolderId !== "all") {
              list = list.filter((b) => b.folderId === intelScopeFolderId);
            }
            if (intelOnlyFavorites) {
              list = list.filter((b) => b.isFavorite);
            }
            if (intelOnlyAlive) {
              list = list.filter((b) => b.status === "alive");
            }
            if (intelExcludeArchived) {
              list = list.filter((b) => !b.isArchived);
            }
            return list;
          }, [bookmarks, intelScopeFolderId, intelOnlyFavorites, intelOnlyAlive, intelExcludeArchived]);
          return filterIntelBookmarks(bookmarks, folders, {
            folderId: intelScopeFolderId,
            onlyFavorites: intelOnlyFavorites,
            onlyAlive: intelOnlyAlive,
            excludeArchived: intelExcludeArchived,
          });
        }, [bookmarks, folders, intelScopeFolderId, intelOnlyFavorites, intelOnlyAlive, intelExcludeArchived]);

        const liveIntelTags = React.useMemo(() => {
          const intelTagItems = React.useMemo(() => {
            const counts = new Map<string, number>();
            for (const b of filteredIntelBookmarks) {
              if (Array.isArray(b.tags)) {
                for (const t of b.tags as any[]) {
                  const rawName = typeof t === "string" ? t : t?.name;
                  if (rawName && typeof rawName === "string") {
                    const clean = rawName.trim().toLowerCase();
                    if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
                  }
                }
                for (const bm of filteredIntelBookmarks) {
                  for (const t of bm.tags || []) {
                    const name = typeof t === "string" ? t : t.name;
                    counts.set(name, (counts.get(name) || 0) + 1);
                  }
                }
                let list = Array.from(counts.entries()).map(([tag, count]) => ({ tag, count }));
                list = list.filter((x) => x.count >= intelMinTagCount);
                if (intelTagSort === "count") {
                  list.sort((a, b) => b.count - a.count);
                } else {
                  list.sort((a, b) => a.tag.localeCompare(b.tag));
                }
                return list.slice(0, intelTagLimit);
                let items = Array.from(counts.entries())
                  .map(([name, count]) => ({ name, count }))
                  .filter((t) => t.count >= intelMinTagCount);
                if (intelTagSort === "count") items.sort((a, b) => b.count - a.count);
                else items.sort((a, b) => a.name.localeCompare(b.name));
                return items.slice(0, intelTagLimit);
              }, [filteredIntelBookmarks, intelMinTagCount, intelTagSort, intelTagLimit]);

          const liveIntelEngagement = React.useMemo(() => {
            let frequent = 0;
            let active = 0;
            let occasional = 0;
            let dormant = 0;
            for (const b of filteredIntelBookmarks) {
              const v = b.visitCount || 0;
              if (v >= 21) frequent++;
              else if (v >= 6) active++;
              else if (v >= 1) occasional++;
              else dormant++;
              const intelEngagementCounts = React.useMemo(() => {
                const counts = { frequent: 0, active: 0, occasional: 0, dormant: 0 };
                for (const bm of filteredIntelBookmarks) {
                  const v = bm.visitCount || 0;
                  if (v >= 21) counts.frequent++;
                  else if (v >= 6) counts.active++;
                  else if (v >= 1) counts.occasional++;
                  else counts.dormant++;
                }
                const total = filteredIntelBookmarks.length || 1;
                return [
                  { key: "frequent", label: "Frequent (21+ visits)", count: frequent, pct: Math.round((frequent / total) * 100), color: "#2f5fb3" },
                  { key: "active", label: "Active (6-20 visits)", count: active, pct: Math.round((active / total) * 100), color: "#4c7a63" },
                  { key: "occasional", label: "Occasional (1-5 visits)", count: occasional, pct: Math.round((occasional / total) * 100), color: "#9a7b3f" },
                  { key: "dormant", label: "Dormant (0 visits)", count: dormant, pct: Math.round((dormant / total) * 100), color: "#5c6270" },
                ];
                return counts;
              }, [filteredIntelBookmarks]);

              const liveIntelWall = React.useMemo(() => {
                let list = [...filteredIntelBookmarks];
                const intelWallItems = React.useMemo(() => {
                  const list = [...filteredIntelBookmarks];
                  if (intelWallSort === "visits") {
                    list.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
                  } else if (intelWallSort === "recent") {
                    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                  } else {
                    list.sort((a, b) => (a.title || a.domain || "").localeCompare(b.title || b.domain || ""));
                  }
                  return list.slice(0, intelWallLimit);
                }, [filteredIntelBookmarks, intelWallSort, intelWallLimit]);

                // -------------------------------------------------------------
                // SAVE ACTION
                // DESTINATION DISPATCHER & SAVE
                // -------------------------------------------------------------
                const dispatchToDestination = (config: UniversalVisualConfig) => {
                  onSave(config);

                  if (typeof window === "undefined") return;
                  try {
                    const isStudio =
                      config.category === "plot_studio" ||
                      config.category === "chart_studio" ||
                      config.category === "intel_studio" ||
                      config.category === "sites_studio" ||
                      config.id.startsWith("studio_");

                    const targetId = isStudio ? config.id.replace(/^custom:/, "") : config.id;
                    const targetKind = isStudio ? config.category : config.category;

                    if (targetDestination === "home" || targetDestination === "visuals") {
                      const stored = localStorage.getItem("markly_home_widgets");
                      let list = stored ? JSON.parse(stored) : [];
                      if (!Array.isArray(list)) list = [];

                      list = list.filter((w: any) => w.id !== targetId && w.id !== `custom:${targetId}` && w.id !== config.id);
                      list.unshift({
                        id: targetId,
                        label: config.title,
                        visible: true,
                        kind: isStudio ? "studio" : "custom",
                        category: config.category,
                        colSpan: config.colSpan || 12,
                        rowSpan: config.rowSpan || 2,
                        icon: config.icon,
                        color: config.color,
                        plotConfig: config.plotConfig,
                        chartConfig: config.chartConfig,
                        intelConfig: config.intelConfig,
                        siteConfig: config.siteConfig,
                        vizConfig: config.chartConfig || {
                          version: 1,
                          id: targetId,
                          title: config.title,
                          chartType: "bar",
                          dimension: "domain",
                          measure: "count",
                          filters: {},
                          sort: { by: "measure", direction: "desc" },
                          limit: 8,
                          otherBucket: true,
                        },
                      });
                      localStorage.setItem("markly_home_widgets", JSON.stringify(list));
                      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
                      window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));

                      if (targetDestination === "visuals") {
                        try {
                          const hidden = localStorage.getItem("markly_hidden_visual_studio_units");
                          if (hidden) {
                            const hiddenList = JSON.parse(hidden).filter((i: string) => i !== targetId && i !== config.id);
                            localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(hiddenList));
                          }
                        } catch { }
                        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: targetId } }));
                        window.dispatchEvent(new CustomEvent("markly-visuals-preset-applied", { detail: { unhiddenId: targetId } }));
                      }
                    } else if (targetDestination === "universal_folders") {
                      const raw = localStorage.getItem("markly_universal_folder_tabs");
                      let tabs = raw ? JSON.parse(raw) : [];
                      if (!Array.isArray(tabs) || tabs.length === 0) tabs = [{ id: "tab_default", label: "Overview", visuals: [] }];
                      let targetTab: any;
                      if (targetTabMode === "custom_new" && customTabName.trim()) {
                        targetTab = { id: `tab_custom_${Date.now()}`, label: customTabName.trim(), visuals: [] };
                        tabs.push(targetTab);
                      } else {
                        targetTab = tabs.find((t: any) => t.id === selectedTargetTabId) || tabs[0];
                      }
                      targetTab.visuals = (targetTab.visuals || []).filter((v: any) => v.id !== targetId && v.id !== config.id);
                      targetTab.visuals.unshift({
                        id: targetId,
                        title: config.title,
                        kind: targetKind,
                        category: config.category,
                        colSpan: config.colSpan || 12,
                        rowSpan: config.rowSpan || 2,
                        plotConfig: config.plotConfig,
                        chartConfig: config.chartConfig,
                        intelConfig: config.intelConfig,
                        siteConfig: config.siteConfig,
                        vizConfig: config.chartConfig,
                      });
                      localStorage.setItem("markly_universal_folder_tabs", JSON.stringify(tabs));
                      window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: tabs }));
                      window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: targetTab.id } }));
                      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
                    } else if (targetDestination.startsWith("folder:")) {
                      const folderId = targetDestination.replace("folder:", "");
                      const key = `markly_folder_tabs_${folderId}`;
                      const raw = localStorage.getItem(key) || localStorage.getItem("markly_universal_folder_tabs");
                      let tabs = raw ? JSON.parse(raw) : [];
                      if (!Array.isArray(tabs) || tabs.length === 0) tabs = [{ id: "tab_default", label: "Overview", visuals: [] }];
                      let targetTab: any;
                      if (targetTabMode === "custom_new" && customTabName.trim()) {
                        targetTab = { id: `tab_custom_${Date.now()}`, label: customTabName.trim(), visuals: [] };
                        tabs.push(targetTab);
                        localStorage.setItem(`markly_folder_viz_is_custom_${folderId}`, "true");
                      } else {
                        targetTab = tabs.find((t: any) => t.id === selectedTargetTabId) || tabs[0];
                      }
                      targetTab.visuals = (targetTab.visuals || []).filter((v: any) => v.id !== targetId && v.id !== config.id);
                      targetTab.visuals.unshift({
                        id: targetId,
                        title: config.title,
                        kind: targetKind,
                        category: config.category,
                        colSpan: config.colSpan || 12,
                        rowSpan: config.rowSpan || 2,
                        plotConfig: config.plotConfig,
                        chartConfig: config.chartConfig,
                        intelConfig: config.intelConfig,
                        siteConfig: config.siteConfig,
                        vizConfig: config.chartConfig,
                      });
                      localStorage.setItem(key, JSON.stringify(tabs));
                      window.dispatchEvent(new CustomEvent(`markly-folder-tabs-updated-${folderId}`, { detail: tabs }));
                      window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: targetTab.id } }));
                      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
                    }
                  } catch (err) {
                    console.error("Failed to dispatch visual to destination:", err);
                  }
                };

                const handleSave = () => {
                  if (!activeValidation.valid) return;

                  const finalId = initialConfig?.id || `viz_${Date.now()}`;
                  const builtConfig: UniversalVisualConfig = {
                    id: finalId,
                    title: title.trim() || "Visual Box",
                    category: activeTab,
                    colSpan,
                    rowSpan,
                    icon,
                    color,
                  };

                  if (activeTab === "sites") {
                    builtConfig.siteConfig = {
                      source: siteSource,
                      folderId: siteSource === "folder" ? selectedFolderId : undefined,
                      includeSubfolders: siteSource === "folder" ? siteIncludeSubfolders : undefined,
                      tag: siteSource === "tag" ? selectedTag : undefined,
                      limit: siteLimit,
                      viewMode: siteViewMode,
                      sortBy: siteSortBy,
                      accentColor: color || "#4c7a63",
                      icon: icon || "compass",
                    };
                  } else if (activeTab === "plot") {
                    builtConfig.plotConfig = {
                      type: plotType,
                      dimension: plotDimension,
                      measure: plotMeasure,
                      group: plotGroup,
                      group: plotMeta.requiresGroup ? plotGroup : "none",
                      transform: plotTransform,
                      sortOrder: plotSortOrder,
                      limit: plotLimit,
                      colorScheme: plotColorScheme,
                      curve: plotCurve,
                      showGrid: plotShowGrid,
                      showTip: plotShowTip,
                      showLegend: plotShowLegend,
                      crosshair: true,
                      fill: color || "#2f5fb3",
                      stroke: color || "#2f5fb3",
                      filters: {
                        folderId: filterFolderId,
                        minVisits: filterMinVisits,
                        onlyFavorites: filterOnlyFavorites,
                        onlyAlive: filterOnlyAlive,
                        excludeArchived: filterExcludeArchived,
                        protocol: filterProtocol,
                      },
                    };
                  } else if (activeTab === "chart") {
                    const filters: any = {};
                    if (chartFilterFolderId !== "all") {
                      filters.folderId = chartFilterFolderId;
                      filters.includeSubfolders = chartFilterIncludeSubfolders;
                    }
                    if (chartFilterFavorite === "favorites_only") {
                      filters.favorite = true;
                    }
                    if (chartFilterStatus === "alive") {
                      filters.status = ["alive"];
                    } else if (chartFilterStatus === "dead") {
                      filters.status = ["dead"];
                    }
                    if (chartFilterDateRange !== "all") {
                      const now = Date.now();
                      const days =
                        chartFilterDateRange === "24h"
                          ? 1
                          : chartFilterDateRange === "7d"
                            ? 7
                            : chartFilterDateRange === "30d"
                              ? 30
                              : chartFilterDateRange === "90d"
                                ? 90
                                : 365;
                      filters.dateRangeField = "created";
                      filters.dateAfter = now - days * 24 * 60 * 60 * 1000;
                    }
                    if (chartFilterSearch.trim()) {
                      filters.searchQuery = chartFilterSearch.trim();
                    }
                    filters.includeArchived = !chartFilterExcludeArchived;

                    builtConfig.chartConfig = {
                      version: 1,
                      ...previewChartConfig,
                      id: finalId,
                      title: title.trim() || "Classic Chart",
                      chartType,
                      dimension: chartDimension,
                      splitBy: chartSplitBy === "none" ? undefined : chartSplitBy,
                      measure: chartMeasure,
                      filters,
                      sort: { by: chartSortBy, direction: chartSortDir },
                      limit: chartLimit,
                      otherBucket: chartOtherBucket,
                      displayOptions: {
                        showGrid: chartShowGrid,
                        showLegend: chartShowLegend,
                        colorAccent: color || "#2f5fb3",
                        unitLabel: chartUnitLabel || undefined,
                        valuePrefix: chartValuePrefix || undefined,
                        valueSuffix: chartValueSuffix || undefined,
                      },
                    };
                  } else if (activeTab === "intel") {
                    builtConfig.intelConfig = {
                      type: intelType,
                      folderId: intelScopeFolderId !== "all" ? intelScopeFolderId : undefined,
                      graphDepth: intelGraphDepth,
                      tagLimit: intelTagLimit,
                      minTagCount: intelMinTagCount,
                      tagSort: intelTagSort,
                      wallLimit: intelWallLimit,
                      wallSort: intelWallSort,
                      wallDensity: intelWallDensity,
                      onlyFavorites: intelOnlyFavorites,
                      onlyAlive: intelOnlyAlive,
                      excludeArchived: intelExcludeArchived,
                    };
                  }

                  dispatchToDestination(builtConfig);
                  onOpenChange(false);
                };

                // Specialist Studios
                const handlePlaceSampleSitesMatrix = () => {
                  // Specialist Studio Placement Handlers
                  const handlePlaceStudioUnit = (studioId: string, studioTitle: string, category: VisualCategory, studioIcon: string, studioColor: string) => {
                    dispatchToDestination({
                      id: "studio_sites_matrix",
                      title: "All Sites Matrix Studio Unit",
                      category: "sites_studio" as any,
                      id: studioId,
                      title: studioTitle,
                      category,
                      colSpan: 12,
                      rowSpan: 2,
                      icon: "compass",
                      color: "#4c7a63",
                      icon: studioIcon,
                      color: studioColor,
                    });
                    try {
                      const stored = localStorage.getItem("markly_hidden_visual_studio_units");
                      if (stored) {
                        const parsed = JSON.parse(stored);
                        const filtered = parsed.filter((id: string) => id !== "studio_sites_matrix");
                        const filtered = JSON.parse(stored).filter((id: string) => id !== studioId);
                        localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(filtered));
                        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: "studio_sites_matrix" } }));
                        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: studioId } }));
                      }
                    } catch { }
                    onOpenChange(false);
                  };

                  const handlePlaceSamplePlotStudio = () => {
                    dispatchToDestination({
                      id: "studio_observable_plot",
                      title: `Observable Plot Layered Graphics Studio (${OBSERVABLE_PLOT_VARIATIONS.length} Variations)`,
                      category: "plot_studio" as any,
                      colSpan: 12,
                      rowSpan: 2,
                      icon: "activity",
                      color: "#4f7d8c",
                    });
                    try {
                      const stored = localStorage.getItem("markly_hidden_visual_studio_units");
                      if (stored) {
                        const parsed = JSON.parse(stored);
                        const filtered = parsed.filter((id: string) => id !== "studio_observable_plot");
                        localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(filtered));
                        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: "studio_observable_plot" } }));
                      }
                    } catch { }
                    onOpenChange(false);
                  };
                  const activeCategoryLabel = React.useMemo(() => {
                    if (activeTab === "sites") return T1_DISPLAY_LAYOUTS.find((l) => l.id === siteViewMode)?.label || "Sites";
                    if (activeTab === "plot") return plotMeta.label;
                    if (activeTab === "chart") return chartMeta.label;
                    return CURATED_INTEL_CATALOG.find((i) => i.id === intelType)?.label || "Intelligence";
                  }, [activeTab, siteViewMode, plotMeta, chartMeta, intelType]);

                  const handlePlaceSampleChartStudio = () => {
                    dispatchToDestination({
                      id: "studio_classic_charts",
                      title: "Recharts Classic Analytics Studio (8 Formats)",
                      category: "chart_studio" as any,
                      colSpan: 12,
                      rowSpan: 2,
                      icon: "bar-chart-3",
                      color: "#2f5fb3",
                    });
                    try {
                      const stored = localStorage.getItem("markly_hidden_visual_studio_units");
                      if (stored) {
                        const parsed = JSON.parse(stored);
                        const filtered = parsed.filter((id: string) => id !== "studio_classic_charts");
                        localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(filtered));
                        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: "studio_classic_charts" } }));
                      }
                    } catch { }
                    onOpenChange(false);
                  };

                  const handlePlaceSampleIntelSuite = () => {
                    dispatchToDestination({
                      id: "studio_intel_systems",
                      title: "Knowledge Architecture & Intel Systems Studio",
                      category: "intel_studio" as any,
                      colSpan: 12,
                      rowSpan: 2,
                      icon: "layers",
                      color: "#7a5f8d",
                    });
                    try {
                      const stored = localStorage.getItem("markly_hidden_visual_studio_units");
                      if (stored) {
                        const parsed = JSON.parse(stored);
                        const filtered = parsed.filter((id: string) => id !== "studio_intel_systems");
                        localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(filtered));
                        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: "studio_intel_systems" } }));
                      }
                    } catch { }
                    onOpenChange(false);
                  };

                  return (
                    <Dialog open={open} onOpenChange={onOpenChange}>
                      <DialogContent
                        style={modalStyle}
                        className="relative flex flex-col p-0 overflow-hidden bg-card border-border shadow-overlay rounded-xl max-w-[98vw] max-h-[96vh]"
                      >
                        <ModalResizeHandles onStartResize={startResize} />

                        {/* Header with Title Input, Universal Icon Picker, and Universal Color Picker */}
                        {/* HEADER: Title, Universal Icon/Color Pickers, Appearance Toggle, & 4 Master Tabs */}
                        <DialogHeader className="p-4 sm:px-6 border-b border-border bg-secondary/30 flex-shrink-0">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div
                                className="flex items-center gap-1.5 p-1 rounded-xl bg-background border shadow-surface transition-colors"
                                style={{ borderColor: `${color}60` }}
                              >
                                <UniversalIconPicker
                                  icon={icon}
                                  color={color}
                                  onChange={setIcon}
                                  label="Choose visual icon"
                                  compact={true}
                                  contextKey="builder_icon"
                                />
                                <UniversalColorPicker
                                  color={color}
                                  onChange={setColor}
                                  label="Choose visual accent color"
                                  compact={true}
                                  contextKey="builder_color"
                                />
                                <UniversalIconPicker icon={icon} color={color} onChange={setIcon} />
                                <UniversalColorPicker color={color} onChange={setColor} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <FolderIconRenderer icon={icon} color={color} className="h-4 w-4 shrink-0" />
                                  <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Visual Box Title..."
                                    className="w-full text-base font-bold bg-transparent border-b border-transparent hover:border-border focus:border-primary focus:outline-none px-1 text-foreground"
                                  />
                                </div>
                                <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate flex items-center gap-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                  <span>Configuring for {destinationName} • Multi-format Visual Intelligence</span>

                                  <div className="min-w-0 flex-1">
                                    <DialogTitle className="sr-only">Add Visual Builder</DialogTitle>
                                    <DialogDescription className="sr-only">
                                      Configure and preview bookmarks, ObservableHQ plots, Classic Charts, and Intelligence Systems.
                                    </DialogDescription>
                                    <input
                                      type="text"
                                      value={title}
                                      onChange={(e) => setTitle(e.target.value)}
                                      placeholder="Enter visual title..."
                                      className="w-full text-base sm:text-lg font-bold bg-transparent text-foreground border-b border-transparent hover:border-border focus:border-primary focus:outline-none px-1 py-0.5 transition-colors"
                                    />
                                  </div>
                              </div>

                              {/* Layout & Appearance Options */}
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setShowAppearanceSettings(!showAppearanceSettings)}
                                  onClick={() => setShowAppearanceSettings((v) => !v)}
                                  className={`h-7 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${showAppearanceSettings
                                      ? "bg-secondary text-foreground border-border font-semibold"
                                      : "border-border/60 hover:bg-secondary text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                  <Sliders className="h-3 w-3" />
                                  <span>Layout & Size</span>
                                  <span>Layout &amp; Size</span>
                                  {showAppearanceSettings ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                </button>

                                <ModalFormatControls
                                  format={modalFormat}
                                  onToggleFormat={toggleModalFormat}
                                  hasCustomSize={hasCustomSize}
                                  onRestoreDefaults={handleRestoreDefaults}
                                />
                              </div>
                            </div>

                            {/* Collapsible Appearance & Layout Section */}
                            {/* Collapsible Appearance & Layout Settings */}
                            {showAppearanceSettings && (
                              <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap items-center gap-4 text-xs bg-background/50 p-2.5 rounded-lg">
                                <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap items-center gap-4 text-xs bg-background/60 p-2.5 rounded-lg">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-3xs font-mono uppercase text-muted-foreground">Width:</span>
                                    {[
                                      { label: "1/3", val: 4 as WidgetColSpan },
                                      { label: "1/2", val: 6 as WidgetColSpan },
                                      { label: "2/3", val: 8 as WidgetColSpan },
                                      { label: "Full", val: 12 as WidgetColSpan },
                                    ].map((s) => (
                                      <button
                                        key={s.val}
                                        type="button"
                                        onClick={() => setColSpan(s.val)}
                                        className={`px-2 py-0.5 rounded text-2xs font-mono font-semibold cursor-pointer transition-colors ${colSpan === s.val
                                            ? "bg-primary text-primary-foreground font-bold shadow-surface"
                                            : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                                          }`}
                                      >
                                        {s.label}
                                      </button>
                                    ))}
                                  </div>

                                  <div className="h-4 w-[1px] bg-border" />

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-3xs font-mono uppercase text-muted-foreground">Height:</span>
                                    <button
                                      type="button"
                                      onClick={() => setRowSpan(rowSpan === 2 ? 1 : 2)}
                                      className={`px-2 py-0.5 rounded text-2xs font-medium cursor-pointer transition-colors ${rowSpan === 2
                                          ? "bg-primary text-primary-foreground font-bold shadow-surface"
                                          : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                                        }`}
                                    >
                                      {rowSpan === 2 ? "2x Tall (Bento)" : "1x Standard"}
                                    </button>
                                  </div>
                                </div>
          )}

                                {/* Master Visual Category Tabs (Strictly Preserving T1-T4) */}
                                {/* Master Category Tabs (Strictly Preserving T1-T4) */}
                                <div className="flex items-center gap-2 pt-3 border-t border-border/40 mt-3 text-xs overflow-x-auto">
                                  {[
                                    { id: "sites" as const, tabRef: "T1", label: "Sites Reference Box", icon: Compass, desc: "Quick access, favorites, recent, or folder site cards" },
                                    { id: "plot" as const, tabRef: "T2", label: "ObservableHQ Plots", icon: Activity, desc: "Grammar of graphics layered marks and distributions" },
                                    { id: "chart" as const, tabRef: "T3", label: "Classic Charts", icon: BarChart3, desc: "Standard bars, lines, donuts, tables, and stat metrics" },
                                    { id: "intel" as const, tabRef: "T4", label: "Intelligence Systems", icon: Layers, desc: "Knowledge graph, tags cloud, engagement, favicon wall, activity" },
                                    { id: "sites" as const, tabRef: "T1", label: "Sites Reference Box", icon: Compass },
                                    { id: "plot" as const, tabRef: "T2", label: "ObservableHQ Plots", icon: Activity },
                                    { id: "chart" as const, tabRef: "T3", label: "Classic Charts", icon: BarChart3 },
                                    { id: "intel" as const, tabRef: "T4", label: "Intelligence Systems", icon: Layers },
                                  ].map((cat) => {
                                    const IconComp = cat.icon;
                                    const isSelected = activeTab === cat.id;
                                    return (
                                      <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => {
                                          setActiveTab(cat.id);
                                          if (title === "Custom Visual Box") {
                                            setTitle(
                                              cat.id === "sites"
                                                ? "Quick Access Sites"
                                                : cat.id === "plot"
                                                  ? "Ranked Bar Distribution"
                                                  : cat.id === "chart"
                                                    ? "Domain Breakdown"
                                                    : "Topic Cloud"
                                            );
                                          }
                                        }}
                                        onClick={() => setActiveTab(cat.id)}
                                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left cursor-pointer transition-colors shrink-0 ${isSelected
                                            ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                                            : "bg-card text-muted-foreground border-border hover:bg-secondary hover:text-foreground"
                                          }`}
                                      >
                                        <span
                                          className={`text-3xs font-mono font-semibold px-1.5 py-0.5 rounded border tracking-wider shrink-0 ${isSelected
                                              ? "bg-primary-foreground/20 text-primary-foreground border-primary-foreground/30"
                                              : "bg-secondary text-muted-foreground border-border/60"
                                            }`}
                                        >
                                          {cat.tabRef}
                                        </span>
                                        <IconComp className="h-3.5 w-3.5" />
                                        <span>{cat.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </DialogHeader>

        {/* Modal Body: Left Controls & Right Live Preview */}
                            {/* BODY: Split-Pane with Left Scrollable Controls & Right Sticky Live Interactive Preview */}
                            <div
                              className={`flex-1 p-4 sm:p-6 overflow-y-auto ${modalFormat === "vertical" ? "flex flex-col space-y-6" : "grid grid-cols-1 lg:grid-cols-12 gap-6"
          className={`flex-1 min-h-0 p-4 sm:p-5 ${modalFormat === "vertical"
                                  ? "flex flex-col gap-5 overflow-y-auto"
                                  : "grid grid-cols-1 md:grid-cols-12 gap-5 overflow-hidden"
                                }`}
                            >
                              {/* Left Column: Category Specific Configuration Controls */}
                              <div className={modalFormat === "vertical" ? "w-full space-y-4" : "lg:col-span-5 space-y-4 pr-1"}>
                                {/* LEFT PANE: Presets & Conditional Configuration Controls */}
                                <div
                                  className={`${modalFormat === "vertical"
                                      ? "w-full space-y-4"
                                      : "md:col-span-5 h-full overflow-y-auto pr-2 space-y-4 mk-scroll"
                                    }`}
                                >
                                  {/* Validation Error Banner */}
                                  {!activeValidation.valid && (
                                    <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                                      <div className="space-y-0.5">
                                        {activeValidation.errors.map((err, i) => (
                                          <div key={i}>{err}</div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* -------------------------------------------------------- */}
                                  {/* ======================================================== */}
                                  {/* T1: SITES REFERENCE BOX */}
                                  {/* -------------------------------------------------------- */}
                                  {/* ======================================================== */}
                                  {activeTab === "sites" && (
                                    <div className="space-y-4 mk-fade-in">
                                      <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
                                        <span className="mk-eyebrow">Sites Reference Box Configuration</span>
                                        <div className="flex items-center justify-between pb-1 border-b border-border/50">
                                          <span className="mk-eyebrow">Sites Reference Box</span>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handlePlaceSampleSitesMatrix}
                                            className="h-6 px-2.5 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-semibold gap-1.5 cursor-pointer"
                                            title="Open all-patterns Sites Matrix Studio Unit"
                                            onClick={() => handlePlaceStudioUnit("studio_sites_matrix", "Sites Matrix Reference Studio", "sites_studio", "compass", "#4c7a63")}
                                            className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                                          >
                                            <Compass className="h-3 w-3 text-primary" />
                                            <span>Try Studio Unit</span>
                                            Add Full Studio to Destination
                                          </Button>
                                        </div>

                                        {/* 1. Content Source Section */}
                                        <div className="p-3 rounded-xl border border-border/80 bg-secondary/15 space-y-3">
                                          <div className="text-2xs font-semibold uppercase tracking-wider text-foreground">
                                            1. Content & Source Selection
                                          </div>
                                          <BuilderPresetStrip
                                            presets={T1_PRESETS.map((p) => ({
                                              id: p.id,
                                              label: p.label,
                                              desc: p.desc,
                                              badge: p.config.viewMode,
                                            }))}
                                            activePresetId={t1PresetId}
                                            onSelectPreset={applyT1Preset}
                                            onReset={() => applyT1Preset("quick_access")}
                                          />

                                          <div>
                                            <label className="mk-eyebrow block mb-1">Bookmark Source</label>
                                            <select
                                              value={siteSource}
                                              onChange={(e) => setSiteSource(e.target.value as any)}
                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-medium"
                                            >
                                              <option value="all">All Active Sites</option>
                                              <option value="favorites">Starred Favorites</option>
                                              <option value="recent">Recently Visited</option>
                                              <option value="unsorted">Inbox / Unfiled Sites</option>
                                              <option value="folder">Specific Folder Collection</option>
                                              <option value="tag">Specific Topic Tag</option>
                                            </select>
                                          </div>
                                          {/* Content Source */}
                                          <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                            <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">
                                              1. Content Source
                                            </span>
                                            <select
                                              value={siteSource}
                                              onChange={(e) => {
                                                setT1PresetId(null);
                                                const next = e.target.value as T1SiteSource;
                                                setSiteSource(next);
                                                if (next !== "folder") setSelectedFolderId("");
                                                if (next !== "tag") setSelectedTag("");
                                              }}
                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
                                            >
                                              {T1_SOURCES.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                  {s.label} — {s.desc}
                                                </option>
                                              ))}
                                            </select>

                                            {/* Folder source conditional selector */}
                                            {siteSource === "folder" && (
                                              <div className="space-y-2 pt-1 border-t border-border/40">
                                                <div>
                                                  <label className="mk-eyebrow block mb-1">Choose Folder</label>
                                                  <UniversalFolderSelect
                                                    folders={folders}
                                                    value={selectedFolderId}
                                                    onChange={(id) => setSelectedFolderId(id || "")}
                                                    allowRoot={false}
                                                    placeholder="Select folder collection..."
                                                  />
                                                </div>
                                                <label className="flex items-center gap-2 cursor-pointer text-xs text-muted-foreground hover:text-foreground pt-0.5">
                                                  <div className="space-y-2 pt-1">
                                                    <UniversalFolderSelect
                                                      folders={folders}
                                                      value={selectedFolderId}
                                                      onChange={(id) => {
                                                        setT1PresetId(null);
                                                        setSelectedFolderId(id || "");
                                                      }}
                                                      allowRoot={false}
                                                      placeholder="Select a target folder (required)..."
                                                    />
                                                    <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                                                      <input
                                                        type="checkbox"
                                                        checked={siteIncludeSubfolders}
                                                        onChange={(e) => setSiteIncludeSubfolders(e.target.checked)}
                                                        className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                        onChange={(e) => {
                                                          setT1PresetId(null);
                                                          setSiteIncludeSubfolders(e.target.checked);
                                                        }}
                                                        className="rounded border-border accent-primary h-3.5 w-3.5"
                                                      />
                                                      <span>Include Subfolders in Collection</span>
                                                      <span>Include bookmarks from subfolders</span>
                                                    </label>
                                                  </div>
                  )}

                                                  {/* Tag source conditional selector */}
                                                  {siteSource === "tag" && (
                                                    <div className="pt-1 border-t border-border/40">
                                                      <label className="mk-eyebrow block mb-1">Choose Tag</label>
                                                      <div className="pt-1">
                                                        <select
                                                          value={selectedTag}
                                                          onChange={(e) => setSelectedTag(e.target.value)}
                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                          onChange={(e) => {
                                                            setT1PresetId(null);
                                                            setSelectedTag(e.target.value);
                                                          }}
                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
                                                        >
                                                          <option value="">-- Choose Tag --</option>
                                                          {allTags.map((t) => (
                                                            <option value="">Select a target tag (required)...</option>
                        {
                                                              uniqueTags.map((t) => (
                                                                <option key={t} value={t}>
                                                                  #{t}
                                                                </option>
                                                              ))
                                                            }
                      </select>
                                                      </div>
                  )}
                                                    </div>

                {/* 2. Presentation Section */}
                                                  <div className="p-3 rounded-xl border border-border/80 bg-secondary/15 space-y-3">
                                                    <div className="text-2xs font-semibold uppercase tracking-wider text-foreground">
                                                      2. Presentation & Sizing
                                                      {/* Presentation & Layout */}
                                                      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                        <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">
                                                          2. Presentation &amp; Sizing
                                                        </span>
                                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                                          {T1_DISPLAY_LAYOUTS.map((l) => (
                                                            <button
                                                              key={l.id}
                                                              type="button"
                                                              onClick={() => {
                                                                setT1PresetId(null);
                                                                setSiteViewMode(l.id);
                                                              }}
                                                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${siteViewMode === l.id
                                                                  ? "bg-primary text-primary-foreground border-primary font-semibold"
                                                                  : "bg-background text-muted-foreground border-border hover:text-foreground"
                                                                }`}
                                                              title={l.desc}
                                                            >
                                                              {l.label}
                                                            </button>
                                                          ))}
                                                        </div>
                                                        {siteViewMode === "table" && (
                                                          <p className="text-3xs text-muted-foreground flex items-center gap-1">
                                                            <Info className="h-3 w-3 shrink-0 text-primary" />
                                                            <span>Displays individual bookmark records (unlike the aggregate Summary Table in T3).</span>
                                                          </p>
                                                        )}

                                                        <div className="grid grid-cols-2 gap-2.5">
                                                          <div>
                                                            <label className="mk-eyebrow block mb-1">Card Layout</label>
                                                            <select
                                                              value={siteViewMode}
                                                              onChange={(e) => setSiteViewMode(e.target.value as any)}
                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-medium"
                                                            >
                                                              <option value="grid">Grid Cards</option>
                                                              <option value="list">Document List</option>
                                                              <option value="table">Data Table</option>
                                                              <option value="compact">Compact Rows</option>
                                                            </select>
                                                          </div>

                                                          <div>
                                                            <label className="mk-eyebrow block mb-1">Item Count</label>
                                                            <select
                                                              value={String(siteLimit)}
                                                              onChange={(e) =>
                                                                setSiteLimit(
                                                                  e.target.value === "all" ? "all" : e.target.value === "auto" ? "auto" : Number(e.target.value)
                                                                )
                                                              }
                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                            >
                                                              <option value="auto">Auto-Fit (Adaptive)</option>
                                                              <option value="all">All Items</option>
                                                              <option value="4">4 items</option>
                                                              <option value="6">6 items</option>
                                                              <option value="8">8 items</option>
                                                              <option value="12">12 items</option>
                                                              <option value="16">16 items</option>
                                                              <option value="24">24 items</option>
                                                            </select>
                                                          </div>
                                                          <div className="space-y-1 pt-1">
                                                            <label className="text-2xs font-medium text-foreground block">Sites to Show</label>
                                                            <select
                                                              value={String(siteLimit)}
                                                              onChange={(e) => {
                                                                setT1PresetId(null);
                                                                const v = e.target.value;
                                                                setSiteLimit(v === "auto" || v === "all" ? v : (Number(v) as T1SiteLimit));
                                                              }}
                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
                                                            >
                                                              {T1_LIMIT_OPTIONS.map((opt) => (
                                                                <option key={String(opt.value)} value={String(opt.value)}>
                                                                  {opt.label}
                                                                </option>
                                                              ))}
                                                            </select>
                                                            <p className="text-3xs text-muted-foreground">
                                                              Auto-Fit dynamically adjusts the number of visible sites to fit the widget box dimensions.
                                                            </p>
                                                          </div>
                                                        </div>

                                                        {/* 3. Sorting Section */}
                                                        <div className="p-3 rounded-xl border border-border/80 bg-secondary/15 space-y-2">
                                                          <div className="text-2xs font-semibold uppercase tracking-wider text-foreground">
                                                            3. Sorting Order
                                                          </div>
                                                          {/* Sorting */}
                                                          <div className="space-y-2 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                            <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">
                                                              3. Sorting
                                                            </span>
                                                            <select
                                                              value={siteSortBy}
                                                              onChange={(e) => setSiteSortBy(e.target.value as any)}
                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer"
                                                              onChange={(e) => {
                                                                setT1PresetId(null);
                                                                setSiteSortBy(e.target.value as T1SiteSort);
                                                              }}
                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
                                                            >
                                                              <option value="recent">Recently Visited</option>
                                                              <option value="created">Recently Added</option>
                                                              <option value="visits">Most Visits (Frequency)</option>
                                                              <option value="title">Alphabetical (A – Z)</option>
                                                              {T1_SORT_OPTIONS.map((opt) => (
                                                                <option key={opt.id} value={opt.id}>
                                                                  {opt.label}
                                                                </option>
                                                              ))}
                                                            </select>
                                                          </div>
                                                        </div>
            )}

                                                        {/* -------------------------------------------------------- */}
                                                        {/* T2: OBSERVABLEHQ PLOTS */}
                                                        {/* -------------------------------------------------------- */}
                                                        {/* ======================================================== */}
                                                        {/* T2: OBSERVABLEHQ PLOTS (7 CURATED TYPES) */}
                                                        {/* ======================================================== */}
                                                        {activeTab === "plot" && (
                                                          <div className="space-y-4 mk-fade-in">
                                                            <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
                                                              <span className="mk-eyebrow">ObservableHQ Layered Graphics</span>
                                                              <div className="flex items-center justify-between pb-1 border-b border-border/50">
                                                                <span className="mk-eyebrow">ObservableHQ Plots (7 Curated Types)</span>
                                                                <Button
                                                                  type="button"
                                                                  variant="outline"
                                                                  size="sm"
                                                                  onClick={handlePlaceSamplePlotStudio}
                                                                  className="h-6 px-2.5 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-semibold gap-1.5 cursor-pointer"
                                                                  title={`Open Observable Plot Studio (${OBSERVABLE_PLOT_VARIATIONS.length} Variations)`}
                                                                  onClick={() =>
                                                                    handlePlaceStudioUnit(
                                                                      "studio_observable_plot",
                                                                      `Observable Plot Studio (${OBSERVABLE_PLOT_VARIATIONS.length} Variations)`,
                                                                      "plot_studio",
                                                                      "activity",
                                                                      "#4f7d8c"
                                                                    )
                                                                  }
                                                                  className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                                                                >
                                                                  <Activity className="h-3 w-3 text-primary" />
                                                                  <span>Try Studio Unit</span>
                                                                  Add Full Studio to Destination
                                                                </Button>
                                                              </div>

                                                              {/* 1. Mark Type */}
                                                              <div className="space-y-1.5">
                                                                <div className="flex items-center justify-between">
                                                                  <label className="mk-eyebrow block">Graphic Mark / Plot Type</label>
                                                                  <span className="text-3xs font-mono text-primary font-medium bg-primary/10 px-1.5 py-0.5 rounded">
                                                                    {OBSERVABLE_PLOT_VARIATIONS.length} Verified Variations
                                                                  </span>
                                                                </div>
                                                                <select
                                                                  value={plotType}
                                                                  onChange={(e) => handleSelectPlotType(e.target.value as any)}
                                                                  className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-medium"
                                                                >
                                                                  <optgroup label="Bars & Discrete Distributions (8)">
                                                                    <option value="barX">Ranked BarX (Horizontal Sorted)</option>
                                                                    <option value="barY">Column BarY (Vertical Rounded)</option>
                                                                    <option value="stackedBarY">Stacked BarY (Multi-Collection)</option>
                                                                    <option value="stackedBarX">Stacked BarX (Horizontal Stack)</option>
                                                                    <option value="groupedBar">Grouped Bar (Side-by-Side)</option>
                                                                    <option value="lollipop">Lollipop Stem (Pin & Dot)</option>
                                                                    <option value="box">Box & Whisker (Quartiles & Median)</option>
                                                                    <option value="waffle">Waffle Matrix (Unit Squares)</option>
                                                                  </optgroup>
                                                                  <optgroup label="Points & Distributions (4)">
                                                                    <option value="dot">Scatter Dot (2D Point Cloud)</option>
                                                                    <option value="bubble">Bubble Chart (Radius Sized)</option>
                                                                    <option value="tick">1D Distribution Ticks</option>
                                                                    <option value="rule">Stem Rules (Baseline Spikes)</option>
                                                                  </optgroup>
                                                                  <optgroup label="Trends & Time Series (4)">
                                                                    <option value="line">Smooth Trend Line (Spline)</option>
                                                                    <option value="stepLine">Stepped Discrete Line</option>
                                                                    <option value="multiLine">Multi-Series Line Curves</option>
                                                                    <option value="linearRegression">Linear Regression Trendline</option>
                                                                  </optgroup>
                                                                  <optgroup label="Areas & Densities (3)">
                                                                    <option value="area">Gradient Area Fill</option>
                                                                    <option value="stackedArea">Stacked Multi-Stream Area</option>
                                                                    <option value="histogram">Auto-Binned Histogram</option>
                                                                  </optgroup>
                                                                  <optgroup label="Matrix & Heatmaps (2)">
                                                                    <option value="cell">Heatmap Matrix Cells</option>
                                                                    <option value="matrix">Cross-Tabulation Matrix</option>
                                                                  </optgroup>
                                                                  <optgroup label="Hierarchy & Text (2)">
                                                                    <option value="tree">Dendrogram Hierarchy Tree</option>
                                                                    <option value="text">Direct Annotation Text Grid</option>
                                                                  </optgroup>
                                                                </select>
                                                                <p className="text-3xs text-muted-foreground">{activePlotMeta.desc}</p>
                                                              </div>
                                                              <BuilderPresetStrip
                                                                presets={T2_PRESETS.map((p) => ({
                                                                  id: p.id,
                                                                  label: p.label,
                                                                  desc: p.desc,
                                                                  badge: CURATED_PLOT_CATALOG.find((c) => c.type === p.type)?.label,
                                                                }))}
                                                                activePresetId={t2PresetId}
                                                                onSelectPreset={applyT2Preset}
                                                                onReset={() => applyT2Preset("tag_popularity")}
                                                              />

                                                              {/* 2. Category & Metric (Plain Language) */}
                                                              <div className="grid grid-cols-2 gap-2.5">
                                                                <div>
                                                                  <label className="mk-eyebrow block mb-1">Category (X-Axis)</label>
                                                                  {/* Plot Type & Mapping */}
                                                                  <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                                    <div className="space-y-1">
                                                                      <label className="text-2xs font-semibold text-foreground block">Plot Type</label>
                                                                      <select
                                                                        value={plotDimension}
                                                                        onChange={(e) => setPlotDimension(e.target.value as any)}
                                                                        className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                        value={plotType}
                                                                        onChange={(e) => handleSelectPlotType(e.target.value as CuratedPlotType)}
                                                                        className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
                                                                      >
                                                                        <optgroup label="Taxonomy & Collections">
                                                                          <option value="domain">Web Domain</option>
                                                                          <option value="folder">Folder Collection</option>
                                                                          <option value="tag">Primary Tag</option>
                                                                          <option value="tld">Top-Level Domain</option>
                                                                        </optgroup>
                                                                        <optgroup label="Time & Chronology">
                                                                          <option value="month">Month Added (YYYY-MM)</option>
                                                                          <option value="week">Week of Year</option>
                                                                          <option value="dayOfWeek">Day of Week</option>
                                                                          <option value="year">Year Created</option>
                                                                          <option value="recency">Activity Recency</option>
                                                                        </optgroup>
                                                                        <optgroup label="Health & Metadata">
                                                                          <option value="status">Health Status</option>
                                                                          <option value="favorite">Starred Status</option>
                                                                          <option value="protocol">HTTPS Protocol</option>
                                                                          <option value="visitBucket">Visit Volume Tier</option>
                                                                          <option value="urlDepth">URL Path Depth</option>
                                                                          <option value="hasNotes">Notes Presence</option>
                                                                        </optgroup>
                                                                        {CURATED_PLOT_CATALOG.map((p) => (
                                                                          <option key={p.type} value={p.type}>
                                                                            {p.label} — {p.purpose}
                                                                          </option>
                                                                        ))}
                                                                      </select>
                                                                    </div>

                                                                    <div>
                                                                      <label className="mk-eyebrow block mb-1">Metric (Y-Axis)</label>
                                                                      <select
                                                                        value={plotMeasure}
                                                                        onChange={(e) => setPlotMeasure(e.target.value as any)}
                                                                        className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                      >
                                                                        <option value="count">Bookmark Count</option>
                                                                        <option value="sum_visits">Total Visits (Sum)</option>
                                                                        <option value="avg_visits">Average Visits / Site</option>
                                                                        <option value="max_visits">Peak / Max Visits</option>
                                                                        <option value="median_visits">Median Visit Count</option>
                                                                        <option value="stale_days">Avg Days Inactive (Stale)</option>
                                                                        <option value="tag_count">Avg Tags per Bookmark</option>
                                                                        <option value="title_length">Avg Title Length</option>
                                                                      </select>
                                                                    </div>
                                                                  </div>
                                                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                                    <div className="space-y-1">
                                                                      <label className="text-2xs font-semibold text-foreground block">
                                                                        {plotMeta.requiresTemporal ? "Time Dimension (Required)" : "Primary Dimension"}
                                                                      </label>
                                                                      <select
                                                                        value={plotDimension}
                                                                        onChange={(e) => {
                                                                          setT2PresetId(null);
                                                                          setPlotDimension(e.target.value as PlotDimension);
                                                                        }}
                                                                        className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                      >
                                                                        {(plotMeta.requiresTemporal ? T2_DIMENSIONS.filter((d) => d.isTime) : T2_DIMENSIONS).map((d) => (
                                                                          <option key={d.id} value={d.id}>
                                                                            {d.label}
                                                                          </option>
                                                                        ))}
                                                                      </select>
                                                                    </div>

                                                                    {/* 3. Multi-Series Grouping & Math Transform */}
                                                                    <div className="grid grid-cols-2 gap-2.5">
                                                                      <div>
                                                                        <label className="mk-eyebrow block mb-1">
                                                                          {activePlotMeta.requiresGroup ? "Group by (Required)" : "Break down by"}
                                                                        </label>
                                                                        <select
                                                                          value={plotGroup}
                                                                          disabled={activePlotMeta.supportsGrouping === false}
                                                                          onChange={(e) => setPlotGroup(e.target.value as any)}
                                                                          className={`w-full h-8 px-2.5 rounded-lg border bg-background text-xs cursor-pointer ${activePlotMeta.requiresGroup && (plotGroup === "none" || plotGroup === plotDimension)
                                                                              ? "border-amber-500 text-foreground ring-1 ring-amber-500/50"
                                                                              : "border-border text-foreground"
                                                                            } ${activePlotMeta.supportsGrouping === false ? "opacity-50 cursor-not-allowed" : ""}`}
                                                                        >
                                                                          <option value="none">None (Single Series)</option>
                                                                          <option value="folder">By Folder Collection</option>
                                                                          <option value="status">By Health Status</option>
                                                                          <option value="favorite">By Starred Status</option>
                                                                          <option value="protocol">By Protocol (HTTPS/HTTP)</option>
                                                                          <option value="recency">By Activity Recency</option>
                                                                          <option value="tld">By TLD (.com, .org...)</option>
                                                                        </select>
                                                                        <div className="space-y-1">
                                                                          <label className="text-2xs font-semibold text-foreground block">Measure</label>
                                                                          <select
                                                                            value={plotMeasure}
                                                                            onChange={(e) => {
                                                                              setT2PresetId(null);
                                                                              const nextM = e.target.value as PlotMeasure;
                                                                              setPlotMeasure(nextM);
                                                                              const mMeta = T2_MEASURES.find((m) => m.id === nextM);
                                                                              if (plotTransform === "percentage" && mMeta && !mMeta.isAdditive) {
                                                                                setPlotTransform("raw");
                                                                              }
                                                                            }}
                                                                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                          >
                                                                            {T2_MEASURES.map((m) => (
                                                                              <option key={m.id} value={m.id}>
                                                                                {m.label}
                                                                              </option>
                                                                            ))}
                                                                          </select>
                                                                        </div>
                                                                      </div>

                                                                      <div>
                                                                        <label className="mk-eyebrow block mb-1">Math Transform</label>
                                                                        <select
                                                                          value={plotTransform}
                                                                          onChange={(e) => setPlotTransform(e.target.value as any)}
                                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                        >
                                                                          <option value="raw">Absolute Raw Values</option>
                                                                          <option value="percentage">Percentage Share (0 – 100%)</option>
                                                                          <option value="cumulative">Cumulative Running Total</option>
                                                                          <option value="log">Logarithmic Scale (log10)</option>
                                                                        </select>
                                                                      </div>
                                                                    </div>

                                                                    {/* 4. Sequence & Sizing */}
                                                                    <div className="grid grid-cols-2 gap-2.5">
                                                                      <div>
                                                                        <label className="mk-eyebrow block mb-1">Sort Sequence</label>
                                                                        <select
                                                                          value={plotSortOrder}
                                                                          onChange={(e) => setPlotSortOrder(e.target.value as any)}
                                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                        >
                                                                          <option value="desc">Highest Value First (Desc)</option>
                                                                          <option value="asc">Lowest Value First (Asc)</option>
                                                                          <option value="alpha">Alphabetical (A – Z)</option>
                                                                          <option value="chrono">Chronological Order</option>
                                                                        </select>
                                                                      </div>

                                                                      <div>
                                                                        <label className="mk-eyebrow block mb-1">Number of Items</label>
                                                                        <select
                                                                          value={String(plotLimit)}
                                                                          onChange={(e) => setPlotLimit(e.target.value === "all" ? "all" : Number(e.target.value))}
                                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                        >
                                                                          <option value="5">Top 5 Items</option>
                                                                          <option value="8">Top 8 Items</option>
                                                                          <option value="10">Top 10 Items</option>
                                                                          <option value="15">Top 15 Items</option>
                                                                          <option value="25">Top 25 Items</option>
                                                                          <option value="all">All Visible Records</option>
                                                                        </select>
                                                                      </div>
                                                                    </div>

                                                                    {/* 5. Database Constraints & Protocol Selector */}
                                                                    <div className="p-3 rounded-xl border border-border/70 bg-secondary/30 space-y-2.5">
                                                                      <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                                                        <Filter className="h-3.5 w-3.5 text-primary" />
                                                                        <span>Query Constraints &amp; Filters</span>
                                                                      </div>

                                                                      <div className="grid grid-cols-3 gap-2">
                                                                        <div>
                                                                          <label className="text-3xs text-muted-foreground block mb-0.5">Folder</label>
                                                                          <UniversalFolderSelect
                                                                            folders={folders}
                                                                            value={filterFolderId === "all" ? null : filterFolderId}
                                                                            onChange={(id) => setFilterFolderId(id || "all")}
                                                                            allowRoot={true}
                                                                            rootLabel="All Folders"
                                                                          />
                                                                          {/* Group selector ONLY when plot requires multiple series */}
                                                                          {plotMeta.requiresGroup && (
                                                                            <div className="space-y-1">
                                                                              <label className="text-2xs font-semibold text-foreground block">
                                                                                Series Group (Required)
                                                                              </label>
                                                                              <select
                                                                                value={plotGroup === "none" ? "" : plotGroup}
                                                                                onChange={(e) => {
                                                                                  setT2PresetId(null);
                                                                                  setPlotGroup(e.target.value as PlotDimension);
                                                                                }}
                                                                                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                              >
                                                                                {T2_GROUP_DIMENSIONS.filter((g) => g.id !== plotDimension).map((g) => (
                                                                                  <option key={g.id} value={g.id}>
                                                                                    {g.label}
                                                                                  </option>
                                                                                ))}
                                                                              </select>
                                                                            </div>
                                                                          )}

                                                                          <div>
                                                                            <label className="text-3xs text-muted-foreground block mb-0.5">Protocol</label>
                                                                            {/* Transform, Sort, Limit */}
                                                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                                                              <div className="space-y-1">
                                                                                <label className="text-2xs font-medium text-foreground block">Transform</label>
                                                                                <select
                                                                                  value={filterProtocol}
                                                                                  onChange={(e) => setFilterProtocol(e.target.value as any)}
                                                                                  className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-2xs cursor-pointer"
                                                                                  value={plotTransform}
                                                                                  onChange={(e) => {
                                                                                    setT2PresetId(null);
                                                                                    setPlotTransform(e.target.value as PlotTransform);
                                                                                  }}
                                                                                  className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                >
                                                                                  <option value="all">All Protocols</option>
                                                                                  <option value="https">HTTPS Only</option>
                                                                                  <option value="http">HTTP Only</option>
                                                                                  {plotMeta.compatibleTransforms.map((t) => {
                                                                                    const mMeta = T2_MEASURES.find((m) => m.id === plotMeasure);
                                                                                    const disabled = t === "percentage" && mMeta && !mMeta.isAdditive;
                                                                                    return (
                                                                                      <option key={t} value={t} disabled={disabled}>
                                                                                        {t === "raw"
                                                                                          ? "Raw Values"
                                                                                          : t === "percentage"
                                                                                            ? "Percentage Share (%)"
                                                                                            : t === "cumulative"
                                                                                              ? "Cumulative Total"
                                                                                              : "Logarithmic (log10)"}
                                                                                      </option>
                                                                                    );
                                                                                  })}
                                                                                </select>
                                                                              </div>

                                                                              <div>
                                                                                <label className="text-3xs text-muted-foreground block mb-0.5">Min Visits</label>
                                                                                <div className="space-y-1">
                                                                                  <label className="text-2xs font-medium text-foreground block">Sort Order</label>
                                                                                  <select
                                                                                    value={String(filterMinVisits)}
                                                                                    onChange={(e) => setFilterMinVisits(Number(e.target.value))}
                                                                                    className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-2xs cursor-pointer font-mono"
                                                                                    value={plotSortOrder}
                                                                                    onChange={(e) => {
                                                                                      setT2PresetId(null);
                                                                                      setPlotSortOrder(e.target.value as PlotSortOrder);
                                                                                    }}
                                                                                    className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                  >
                                                                                    <option value="0">0+ (All)</option>
                                                                                    <option value="1">1+ visits</option>
                                                                                    <option value="5">5+ visits</option>
                                                                                    <option value="10">10+ visits</option>
                                                                                    {plotMeta.requiresTemporal ? (
                                                                                      <>
                                                                                        <option value="chrono">Chronological (Oldest → Newest)</option>
                                                                                        <option value="desc">Highest Value First</option>
                                                                                      </>
                                                                                    ) : (
                                                                                      <>
                                                                                        <option value="desc">Descending</option>
                                                                                        <option value="asc">Ascending</option>
                                                                                        <option value="alpha">Alphabetical</option>
                                                                                      </>
                                                                                    )}
                                                                                  </select>
                                                                                </div>

                                                                                {plotMeta.supportsTopN && (
                                                                                  <div className="space-y-1">
                                                                                    <label className="text-2xs font-medium text-foreground block">Top N Limit</label>
                                                                                    <select
                                                                                      value={String(plotLimit)}
                                                                                      onChange={(e) => {
                                                                                        setT2PresetId(null);
                                                                                        setPlotLimit(e.target.value === "all" ? "all" : Number(e.target.value));
                                                                                      }}
                                                                                      className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                    >
                                                                                      <option value="6">Top 6</option>
                                                                                      <option value="8">Top 8</option>
                                                                                      <option value="10">Top 10</option>
                                                                                      <option value="12">Top 12</option>
                                                                                      <option value="20">Top 20</option>
                                                                                      <option value="all">All Categories</option>
                                                                                    </select>
                                                                                  </div>
                                                                                )}
                                                                              </div>

                                                                              <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-border/40 text-2xs">
                                                                                <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                  {plotTransform === "log" && (
                                                                                    <p className="text-3xs text-muted-foreground">
                                                                                      Logarithmic scale applies log10(value + 1), safely handling 0 values while compressing large outliers.
                                                                                    </p>
                                                                                  )}
                                                                              </div>

                                                                              {/* Filters */}
                                                                              <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                                                <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                                                  <Filter className="h-3 w-3" />
                                                                                  <span>Data Filters</span>
                                                                                </div>
                                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                                  <UniversalFolderSelect
                                                                                    folders={folders}
                                                                                    value={filterFolderId === "all" ? "" : filterFolderId}
                                                                                    onChange={(id) => {
                                                                                      setT2PresetId(null);
                                                                                      setFilterFolderId(id || "all");
                                                                                    }}
                                                                                    allowRoot={true}
                                                                                    rootLabel="All Folders"
                                                                                  />
                                                                                  <select
                                                                                    value={filterProtocol}
                                                                                    onChange={(e) => {
                                                                                      setT2PresetId(null);
                                                                                      setFilterProtocol(e.target.value as "all" | "https" | "http");
                                                                                    }}
                                                                                    className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                  >
                                                                                    <option value="all">All Protocols (HTTPS &amp; HTTP)</option>
                                                                                    <option value="https">HTTPS Only</option>
                                                                                    <option value="http">HTTP Only</option>
                                                                                  </select>
                                                                                </div>
                                                                                <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                                                                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                    <input
                                                                                      type="checkbox"
                                                                                      checked={filterOnlyFavorites}
                                                                                      onChange={(e) => setFilterOnlyFavorites(e.target.checked)}
                                                                                      className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                      onChange={(e) => {
                                                                                        setT2PresetId(null);
                                                                                        setFilterOnlyFavorites(e.target.checked);
                                                                                      }}
                                                                                      className="accent-primary h-3.5 w-3.5"
                                                                                    />
                                                                                    <span>Only Starred</span>
                                                                                    <span>Favorites Only</span>
                                                                                  </label>

                                                                                  <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                      <input
                                                                                        type="checkbox"
                                                                                        checked={filterOnlyAlive}
                                                                                        onChange={(e) => setFilterOnlyAlive(e.target.checked)}
                                                                                        className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                        onChange={(e) => {
                                                                                          setT2PresetId(null);
                                                                                          setFilterOnlyAlive(e.target.checked);
                                                                                        }}
                                                                                        className="accent-primary h-3.5 w-3.5"
                                                                                      />
                                                                                      <span>Only Alive</span>
                                                                                      <span>Alive Only</span>
                                                                                    </label>

                                                                                    <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                        <input
                                                                                          type="checkbox"
                                                                                          checked={filterExcludeArchived}
                                                                                          onChange={(e) => setFilterExcludeArchived(e.target.checked)}
                                                                                          className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                          onChange={(e) => {
                                                                                            setT2PresetId(null);
                                                                                            setFilterExcludeArchived(e.target.checked);
                                                                                          }}
                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                        />
                                                                                        <span>Exclude Archived</span>
                                                                                      </label>
                                                                                    </div>
                                                                                </div>

                                                                                {/* 6. Style & Palette */}
                                                                                <div className="grid grid-cols-2 gap-2.5">
                                                                                  <div>
                                                                                    <label className="mk-eyebrow block mb-1">Color Palette</label>
                                                                                    {/* Appearance */}
                                                                                    <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                                                      <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">
                                                                                        Appearance
                                                                                      </span>
                                                                                      <div className="grid grid-cols-2 gap-2">
                                                                                        <select
                                                                                          value={plotColorScheme}
                                                                                          onChange={(e) => setPlotColorScheme(e.target.value)}
                                                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                          onChange={(e) => {
                                                                                            setT2PresetId(null);
                                                                                            setPlotColorScheme(e.target.value);
                                                                                          }}
                                                                                          className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                        >
                                                                                          <option value="tableau10">Tableau 10 (Default)</option>
                                                                                          <option value="tableau10">Tableau 10</option>
                                                                                          <option value="category10">Category 10</option>
                                                                                          <option value="accent">Accent</option>
                                                                                          <option value="blues">Blues (Monochrome)</option>
                                                                                          <option value="greens">Greens</option>
                                                                                          <option value="viridis">Viridis Sequential</option>
                                                                                          <option value="spectral">Spectral Diverging</option>
                                                                                          <option value="paired">Paired</option>
                                                                                          <option value="set2">Pastel Set 2</option>
                                                                                          <option value="viridis">Viridis</option>
                                                                                        </select>
                                                                                      </div>

                                                                                      {activePlotMeta.supportsCurve && (
                                                                                        <div>
                                                                                          <label className="mk-eyebrow block mb-1">Curve Interpolation</label>
                                                                                          {plotMeta.supportsCurve && (
                                                                                            <select
                                                                                              value={plotCurve}
                                                                                              onChange={(e) => setPlotCurve(e.target.value as any)}
                                                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                              onChange={(e) => {
                                                                                                setT2PresetId(null);
                                                                                                setPlotCurve(e.target.value as ObservableCurveType);
                                                                                              }}
                                                                                              className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                            >
                                                                                              <option value="natural">Natural Spline</option>
                                                                                              <option value="linear">Direct Linear</option>
                                                                                              <option value="step">Discrete Step</option>
                                                                                              <option value="monotone-x">Monotone-X</option>
                                                                                              <option value="natural">Curve: Natural</option>
                                                                                              <option value="monotone-x">Curve: Monotone</option>
                                                                                              <option value="linear">Curve: Linear</option>
                                                                                              <option value="step">Curve: Step</option>
                                                                                            </select>
                    </div>
                                                                                      )}
                    )}
                                                                                    </div>

                                                                                    <div className="flex flex-wrap gap-3 text-xs pt-1">
                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                        <input
                                                                                          type="checkbox"
                                                                                          checked={plotShowGrid}
                                                                                          onChange={(e) => setPlotShowGrid(e.target.checked)}
                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                        />
                                                                                        <span>Gridlines</span>
                                                                                      </label>
                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                        <input
                                                                                          type="checkbox"
                                                                                          checked={plotShowTip}
                                                                                          onChange={(e) => setPlotShowTip(e.target.checked)}
                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                        />
                                                                                        <span>Value Tips</span>
                                                                                      </label>
                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                        <input
                                                                                          type="checkbox"
                                                                                          checked={plotShowLegend}
                                                                                          onChange={(e) => setPlotShowLegend(e.target.checked)}
                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                        />
                                                                                        <span>Legend</span>
                                                                                      </label>
                                                                                    </div>
                                                                                  </div>
                                                                                </div>
            )}

                                                                                {/* -------------------------------------------------------- */}
                                                                                {/* T3: CLASSIC CHARTS */}
                                                                                {/* -------------------------------------------------------- */}
                                                                                {/* ======================================================== */}
                                                                                {/* T3: CLASSIC CHARTS (8 SUPPORTED TYPES) */}
                                                                                {/* ======================================================== */}
                                                                                {activeTab === "chart" && (
                                                                                  <div className="space-y-3.5 mk-fade-in">
                                                                                    <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
                                                                                      <span className="mk-eyebrow">Classic Charts Setup</span>
                                                                                      <div className="space-y-4 mk-fade-in">
                                                                                        <div className="flex items-center justify-between pb-1 border-b border-border/50">
                                                                                          <span className="mk-eyebrow">Classic Charts (8 Formats)</span>
                                                                                          <Button
                                                                                            type="button"
                                                                                            variant="outline"
                                                                                            size="sm"
                                                                                            onClick={handlePlaceSampleChartStudio}
                                                                                            className="h-6 px-2.5 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-semibold gap-1.5 cursor-pointer"
                                                                                            title="Open 8-format Classic Charts Studio Unit"
                                                                                            onClick={() =>
                                                                                              handlePlaceStudioUnit("studio_classic_charts", "Classic Charts Analytics Studio (8 Formats)", "chart_studio", "bar-chart-3", "#2f5fb3")
                                                                                            }
                                                                                            className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                                                                                          >
                                                                                            <BarChart3 className="h-3 w-3 text-primary" />
                                                                                            <span>Try Studio Unit</span>
                                                                                            Add Full Studio to Destination
                                                                                          </Button>
                                                                                        </div>

                                                                                        {/* Presets */}
                                                                                        <div className="p-2.5 rounded-xl border border-primary/20 bg-primary/5">
                                                                                          <div className="flex items-center gap-1.5 text-2xs font-semibold text-primary mb-2">
                                                                                            <Sparkles className="h-3.5 w-3.5" />
                                                                                            <span>Quick Recipes &amp; Presets</span>
                                                                                            <BuilderPresetStrip
                                                                                              presets={T3_PRESETS.map((p) => ({
                                                                                                id: p.id,
                                                                                                label: p.label,
                                                                                                desc: p.desc,
                                                                                                badge: CLASSIC_CHART_CATALOG.find((c) => c.type === p.chartType)?.label,
                                                                                              }))}
                                                                                              activePresetId={t3PresetId}
                                                                                              onSelectPreset={applyT3Preset}
                                                                                              onReset={() => applyT3Preset("top_domains_visits")}
                                                                                            />

                                                                                            {/* Chart Type */}
                                                                                            <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                                                              <div className="space-y-1">
                                                                                                <label className="text-2xs font-semibold text-foreground block">Chart Format</label>
                                                                                                <select
                                                                                                  value={chartType}
                                                                                                  onChange={(e) => handleSelectChartType(e.target.value as VizChartType)}
                                                                                                  className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
                                                                                                >
                                                                                                  {CLASSIC_CHART_CATALOG.map((c) => (
                                                                                                    <option key={c.type} value={c.type}>
                                                                                                      {c.label} — {c.desc}
                                                                                                    </option>
                                                                                                  ))}
                                                                                                </select>
                                                                                              </div>
                                                                                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                                                                                {CLASSIC_CHART_PRESETS.map((p) => (
                                                                                                  <button
                                                                                                    key={p.id}
                                                                                                    type="button"
                                                                                                    onClick={() => handleApplyClassicPreset(p)}
                                                                                                    className="p-1.5 rounded-lg border border-border bg-background hover:border-primary/50 hover:bg-secondary/60 text-left transition-colors cursor-pointer group"
                                                                                                    title={p.desc}
                                                                                                  >
                                                                                                    <div className="text-2xs font-medium text-foreground group-hover:text-primary truncate">
                                                                                                      {p.label}
                                                                                                    </div>
                                                                                                    <div className="text-3xs text-muted-foreground font-mono truncate">
                                                                                                      {p.chartType} • {p.dimension}
                                                                                                    </div>
                                                                                                  </button>
                                                                                                ))}
                                                                                              </div>
                                                                                            </div>

                                                                                            {/* 1. Chart Format */}
                                                                                            <div>
                                                                                              <label className="mk-eyebrow block mb-1">Chart Format</label>
                                                                                              <div className="grid grid-cols-4 gap-1.5">
                                                                                                {[
                                                                                                  { id: "bar" as const, label: "Column", icon: BarChart3 },
                                                                                                  { id: "horizontal_bar" as const, label: "Ranked Bar", icon: BarChart3 },
                                                                                                  { id: "donut" as const, label: "Donut", icon: PieChart },
                                                                                                  { id: "area" as const, label: "Area Trend", icon: AreaChart },
                                                                                                  { id: "line" as const, label: "Line", icon: LineChart },
                                                                                                  { id: "stacked_bar" as const, label: "Stacked", icon: BarChart3 },
                                                                                                  { id: "number" as const, label: "Metric Stat", icon: Activity },
                                                                                                  { id: "table" as const, label: "Summary", icon: Layers },
                                                                                                ].map((c) => {
                                                                                                  const IconC = c.icon;
                                                                                                  const isSel = chartType === c.id;
                                                                                                  return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectChartType(c.id)}
                          className={`p-2 rounded-xl border text-center cursor-pointer transition-colors flex flex-col items-center gap-1 ${
                            isSel
                              ? "bg-primary/10 border-primary text-primary font-semibold shadow-surface"
                              : "bg-background border-border hover:bg-secondary text-muted-foreground"
                          }`}
                  {/* Dimension & Measure (Hidden / Conditional based on chartMeta) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {chartMeta.supportsDimension && (
                      <div className="space-y-1">
                        <label className="text-2xs font-semibold text-foreground block">
                          {chartMeta.requiresTimeDimension ? "Date Dimension (Required)" : "Category / Dimension"}
                        </label>
                        <select
                          value={chartDimension}
                          onChange={(e) => {
                            setT3PresetId(null);
                            const nextDim = e.target.value as VizDimension;
                            setChartDimension(nextDim);
                            if (nextDim === "domain" && chartMeasure === "distinct_domains") {
                              setChartMeasure("count");
                            }
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                        >
                          <IconC className="h-4 w-4" />
                          <span className="text-2xs truncate w-full">{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                          {
                                                                                                    T3_ALL_DIMENSIONS.filter((d) => {
                                                                                                      if (chartMeta.requiresTimeDimension) return T3_TIME_DIMENSIONS.includes(d.id);
                                                                                                      if (!chartMeta.allowsTagDimension && d.id === "tag") return false;
                                                                                                      return true;
                                                                                                    }).map((d) => (
                                                                                                      <option key={d.id} value={d.id}>
                                                                                                        {d.label}
                                                                                                      </option>
                                                                                                    ))
                                                                                                  }
                        </select>
                                                                                            </div>
                    )}

                                                                                            {/* 2. Category & Metric (Plain Language) */}
                                                                                            {chartType === "number" ? (
                                                                                              /* Number KPI formatting fields */
                                                                                              <div className="p-3 rounded-xl border border-border bg-secondary/15 space-y-2.5">
                                                                                                <div>
                                                                                                  <label className="mk-eyebrow block mb-1">Metric to Display</label>
                                                                                                  <div className={`space-y-1 ${!chartMeta.supportsDimension ? "sm:col-span-2" : ""}`}>
                                                                                                    <label className="text-2xs font-semibold text-foreground block">Measure</label>
                                                                                                    <select
                                                                                                      value={chartMeasure}
                                                                                                      onChange={(e) => setChartMeasure(e.target.value as any)}
                                                                                                      className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-medium"
                                                                                                      onChange={(e) => {
                                                                                                        setT3PresetId(null);
                                                                                                        setChartMeasure(e.target.value as VizMeasure);
                                                                                                      }}
                                                                                                      className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                                    >
                                                                                                      <option value="count">Bookmark Count</option>
                                                                                                      <option value="sum_visits">Total Visits (Sum)</option>
                                                                                                      <option value="avg_visits">Average Visits / Site</option>
                                                                                                      <option value="max_visits">Peak / Max Visits</option>
                                                                                                      <option value="distinct_domains">Unique Domain Count</option>
                                                                                                      {T3_ALL_MEASURES.filter((m) => !(chartDimension === "domain" && m.id === "distinct_domains")).map((m) => (
                                                                                                        <option key={m.id} value={m.id}>
                                                                                                          {m.label}
                                                                                                        </option>
                                                                                                      ))}
                                                                                                    </select>
                                                                                                  </div>
                                                                                                </div>

                                                                                                <div className="grid grid-cols-3 gap-2">
                                                                                                  <div>
                                                                                                    <label className="text-3xs text-muted-foreground block mb-0.5">Value Prefix</label>
                                                                                                    {chartDimension === "tag" && chartMeta.allowsTagDimension && (
                                                                                                      <p className="text-3xs text-muted-foreground flex items-center gap-1">
                                                                                                        <Info className="h-3 w-3 shrink-0 text-primary" />
                                                                                                        <span>Bookmarks with multiple tags contribute to each assigned tag category (overlapping totals).</span>
                                                                                                      </p>
                                                                                                    )}

                                                                                                    {/* Breakdown for Stacked Bar */}
                                                                                                    {chartMeta.requiresBreakdown && (
                                                                                                      <div className="space-y-1">
                                                                                                        <label className="text-2xs font-semibold text-foreground block">
                                                                                                          Breakdown Dimension (Required)
                                                                                                        </label>
                                                                                                        <select
                                                                                                          value={chartSplitBy === "none" ? "" : chartSplitBy}
                                                                                                          onChange={(e) => {
                                                                                                            setT3PresetId(null);
                                                                                                            setChartSplitBy(e.target.value as VizSplitByDimension);
                                                                                                          }}
                                                                                                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                                        >
                                                                                                          {T3_SPLIT_DIMENSIONS.filter((s) => s.id !== (chartDimension as string)).map((s) => (
                                                                                                            <option key={s.id} value={s.id}>
                                                                                                              {s.label}
                                                                                                            </option>
                                                                                                          ))}
                                                                                                        </select>
                                                                                                      </div>
                                                                                                    )}

                                                                                                    {/* KPI Formatting (Only for Number KPI) */}
                                                                                                    {chartMeta.supportsKpiFormat && (
                                                                                                      <div className="grid grid-cols-3 gap-2 pt-1">
                                                                                                        <div className="space-y-1">
                                                                                                          <label className="text-3xs font-medium text-muted-foreground block">Prefix</label>
                                                                                                          <input
                                                                                                            type="text"
                                                                                                            value={chartValuePrefix}
                                                                                                            onChange={(e) => setChartValuePrefix(e.target.value)}
                                                                                                            placeholder="e.g. ~"
                                                                                                            className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs"
                                                                                                            onChange={(e) => {
                                                                                                              setT3PresetId(null);
                                                                                                              setChartValuePrefix(e.target.value);
                                                                                                            }}
                                                                                                            placeholder="e.g. $"
                                                                                                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                          />
                                                                                                        </div>
                                                                                                        <div>
                                                                                                          <label className="text-3xs text-muted-foreground block mb-0.5">Value Suffix</label>
                                                                                                          <div className="space-y-1">
                                                                                                            <label className="text-3xs font-medium text-muted-foreground block">Suffix</label>
                                                                                                            <input
                                                                                                              type="text"
                                                                                                              value={chartValueSuffix}
                                                                                                              onChange={(e) => setChartValueSuffix(e.target.value)}
                                                                                                              onChange={(e) => {
                                                                                                                setT3PresetId(null);
                                                                                                                setChartValueSuffix(e.target.value);
                                                                                                              }}
                                                                                                              placeholder="e.g. +"
                                                                                                              className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs"
                                                                                                              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                            />
                                                                                                          </div>
                                                                                                          <div>
                                                                                                            <label className="text-3xs text-muted-foreground block mb-0.5">Unit Label</label>
                                                                                                            <div className="space-y-1">
                                                                                                              <label className="text-3xs font-medium text-muted-foreground block">Unit Label</label>
                                                                                                              <input
                                                                                                                type="text"
                                                                                                                value={chartUnitLabel}
                                                                                                                onChange={(e) => setChartUnitLabel(e.target.value)}
                                                                                                                placeholder="e.g. sites"
                                                                                                                className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs"
                                                                                                                onChange={(e) => {
                                                                                                                  setT3PresetId(null);
                                                                                                                  setChartUnitLabel(e.target.value);
                                                                                                                }}
                                                                                                                placeholder="e.g. Bookmarks"
                                                                                                                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                              />
                                                                                                            </div>
                                                                                                          </div>
                                                                                                        </div>
                                                                                                        ) : (
                                                                                                        <div className="grid grid-cols-2 gap-2.5">
                                                                                                          <div>
                                                                                                            <label className="mk-eyebrow block mb-1">
                                                                                                              {chartType === "line" || chartType === "area" ? "Time Interval (Date)" : "Category"}
                                                                                                            </label>
                                                                                                            <select
                                                                                                              value={chartDimension}
                                                                                                              onChange={(e) => setChartDimension(e.target.value as any)}
                                                                                                              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-medium"
                                                                                                            >
                                                                                                              {chartType === "line" || chartType === "area" ? (
                                                                                                                <optgroup label="Temporal Date Intervals">
                                                                                                                  <option value="created_month">Month Added (YYYY-MM)</option>
                                                                                                                  <option value="created_week">Week Added</option>
                                                                                                                  <option value="created_day">Day Created</option>
                                                                                                                  <option value="created_year">Year Created</option>
                                                                                                                  <option value="last_opened_date">Last Opened Date</option>
                                                                                                                </optgroup>
                                                                                                              ) : (
                                                                                                                <>
                                                                                                                  <optgroup label="Taxonomy & Collections">
                                                                                                                    <option value="domain">Web Domain</option>
                                                                                                                    <option value="folder_top">Top Folder Collection</option>
                                                                                                                    <option value="folder_leaf">Immediate Subfolder</option>
                                                                                                                    <option value="tag">Primary Tag</option>
                                                                                                                  </optgroup>
                                                                                                                  <optgroup label="Temporal Intervals">
                                                                                                                    <option value="created_month">Month Added (YYYY-MM)</option>
                                                                                                                    <option value="created_week">Week Added</option>
                                                                                                                    <option value="created_day">Day Created</option>
                                                                                                                    <option value="created_year">Year Created</option>
                                                                                                                    <option value="last_opened_date">Last Opened Date</option>
                                                                                                                  </optgroup>
                                                                                                                  <optgroup label="Metadata & Health">
                                                                                                                    <option value="status">Health Status</option>
                                                                                                                    <option value="favorite">Starred Favorite</option>
                                                                                                                    <option value="has_notes">Notes Attachment</option>
                                                                                                                    <option value="last_opened_bucket">Recency Tier</option>
                                                                                                                    <option value="visit_count_bucket">Visit Intensity Bucket</option>
                                                                                                                  </optgroup>
                                                                                                                </>
                                                                                                              )}
                                                                                                            </select>
                                                                                                            {chartType === "donut" && chartDimension === "tag" && (
                                                                                                              <p className="text-3xs text-amber-500 mt-1">
                                                                                                                Note: Multi-tag items overlap; total sum may exceed 100%.
                                                                                                              </p>
                                                                                                            )}

                                                                                                            {/* Sort & Limit */}
                                                                                                            {(chartMeta.supportsSort || chartMeta.supportsTopN || chartMeta.supportsTableLimit) && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {chartMeta.supportsSort && (
                        <div className="space-y-1">
                          <label className="text-2xs font-medium text-foreground block">Sort</label>
                          <select
                            value={`${chartSortBy}:${chartSortDir}`}
                            onChange={(e) => {
                              setT3PresetId(null);
                              const [by, dir] = e.target.value.split(":") as ["measure" | "dimension", "asc" | "desc"];
                              setChartSortBy(by);
                              setChartSortDir(dir);
                            }}
                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                          >
                            <option value="measure:desc">Value (High → Low)</option>
                            <option value="measure:asc">Value (Low → High)</option>
                            <option value="dimension:asc">Name (A → Z)</option>
                            <option value="dimension:desc">Name (Z → A)</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="mk-eyebrow block mb-1">Metric</label>
                      <select
                        value={chartMeasure}
                        onChange={(e) => setChartMeasure(e.target.value as any)}
                        className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-medium"
                      >
                        <option value="count">Bookmark Count</option>
                        <option value="sum_visits">Total Visits (Sum)</option>
                        <option value="avg_visits">Average Visits / Site</option>
                        <option value="max_visits">Peak / Max Visits</option>
                        <option value="distinct_domains">Unique Domain Count</option>
                        <option value="percent_of_total">% Share of Total</option>
                      </select>
                      {(chartMeta.supportsTopN || chartMeta.supportsTableLimit) && (
                        <div className="space-y-1">
                          <label className="text-2xs font-medium text-foreground block">
                            {chartMeta.supportsTableLimit ? "Rows to Display" : chartType === "donut" ? "Slice Limit" : "Top N Limit"}
                          </label>
                          <select
                            value={chartLimit}
                            onChange={(e) => {
                              setT3PresetId(null);
                              setChartLimit(Number(e.target.value));
                            }}
                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                          >
                            {[5, 6, 8, 10, 12, 15, 20, 30].map((n) => (
                              <option key={n} value={n}>
                                {chartMeta.supportsTableLimit ? `${n} rows` : `Top ${n}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                  )}

                                                                                                          {/* 3. Breakdown & Sorting (when not KPI number) */}
                                                                                                          {chartType !== "number" && (
                                                                                                            <div className="grid grid-cols-2 gap-2.5">
                                                                                                              <div>
                                                                                                                <label className="mk-eyebrow block mb-1">
                                                                                                                  {chartType === "stacked_bar" ? "Break down by (Required)" : "Break down by"}
                                                                                                                </label>
                                                                                                                <select
                                                                                                                  value={chartSplitBy}
                                                                                                                  onChange={(e) => setChartSplitBy(e.target.value as any)}
                                                                                                                  className={`w-full h-8 px-2.5 rounded-lg border bg-background text-xs cursor-pointer font-mono ${chartType === "stacked_bar" && (chartSplitBy === "none" || chartSplitBy === chartDimension)
                                                                                                                      ? "border-amber-500 text-foreground ring-1 ring-amber-500/50"
                                                                                                                      : "border-border text-foreground"
                                                                                                                    }`}
                                                                                                                >
                                                                                                                  <option value="none">None (Single Series)</option>
                                                                                                                  <option value="folder_top">Folder Collection</option>
                                                                                                                  <option value="folder_leaf">Immediate Subfolder</option>
                                                                                                                  <option value="tag">Primary Tag</option>
                                                                                                                  <option value="domain">Web Domain</option>
                                                                                                                  <option value="status">Health Status</option>
                                                                                                                  <option value="favorite">Starred Favorite</option>
                                                                                                                  <option value="has_notes">Notes Presence</option>
                                                                                                                  <option value="last_opened_bucket">Recency Tier</option>
                                                                                                                  <option value="visit_count_bucket">Visit Intensity Tier</option>
                                                                                                                </select>
                                                                                                                {/* Display Toggles */}
                                                                                                                {(chartMeta.supportsOtherBucket || chartMeta.supportsGrid || chartMeta.supportsLegend) && (
                                                                                                                  <div className="flex flex-wrap gap-3 text-xs pt-1">
                                                                                                                    {chartMeta.supportsOtherBucket && (
                                                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                                                        <input
                                                                                                                          type="checkbox"
                                                                                                                          checked={chartOtherBucket}
                                                                                                                          onChange={(e) => {
                                                                                                                            setT3PresetId(null);
                                                                                                                            setChartOtherBucket(e.target.checked);
                                                                                                                          }}
                                                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                                                        />
                                                                                                                        <span>Group overflow into &quot;Other&quot;</span>
                                                                                                                      </label>
                                                                                                                    )}
                                                                                                                    {chartMeta.supportsGrid && (
                                                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                                                        <input
                                                                                                                          type="checkbox"
                                                                                                                          checked={chartShowGrid}
                                                                                                                          onChange={(e) => setChartShowGrid(e.target.checked)}
                                                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                                                        />
                                                                                                                        <span>Gridlines</span>
                                                                                                                      </label>
                                                                                                                    )}
                                                                                                                    {chartMeta.supportsLegend && (
                                                                                                                      <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                                                        <input
                                                                                                                          type="checkbox"
                                                                                                                          checked={chartShowLegend}
                                                                                                                          onChange={(e) => setChartShowLegend(e.target.checked)}
                                                                                                                          className="accent-primary h-3.5 w-3.5"
                                                                                                                        />
                                                                                                                        <span>Legend</span>
                                                                                                                      </label>
                                                                                                                    )}
                                                                                                                  </div>
                                                                                                                )}
                                                                                                              </div>

                                                                                                              <div>
                                                                                                                <label className="mk-eyebrow block mb-1">Sort Direction</label>
                                                                                                                <div className="grid grid-cols-2 gap-1.5">
                                                                                                                  <select
                                                                                                                    value={chartSortBy}
                                                                                                                    onChange={(e) => setChartSortBy(e.target.value as any)}
                                                                                                                    className="h-8 px-2 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                                                                  >
                                                                                                                    <option value="measure">By Value</option>
                                                                                                                    <option value="dimension">By Name</option>
                                                                                                                  </select>
                                                                                                                  <select
                                                                                                                    value={chartSortDir}
                                                                                                                    onChange={(e) => setChartSortDir(e.target.value as any)}
                                                                                                                    className="h-8 px-2 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                                                  >
                                                                                                                    <option value="desc">Desc (High→Low)</option>
                                                                                                                    <option value="asc">Asc (Low→High)</option>
                                                                                                                  </select>
                                                                                                                </div>
                                                                                                                {/* Filters */}
                                                                                                                <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                                                                                  <div className="flex items-center justify-between">
                                                                                                                    <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                                                                                      <Filter className="h-3 w-3" />
                                                                                                                      <span>Filters</span>
                                                                                                                    </div>
                                                                                                                    <span className="text-3xs font-mono text-muted-foreground">Workspace In-Memory Query Engine</span>
                                                                                                                  </div>
                )}

                                                                                                                  {/* 4. Limits & Other Bucket */}
                                                                                                                  {chartType !== "number" && (
                                                                                                                    <div className="grid grid-cols-2 gap-2.5">
                                                                                                                      <div>
                                                                                                                        <label className="mk-eyebrow block mb-1">Number of Items</label>
                                                                                                                        <select
                                                                                                                          value={chartLimit}
                                                                                                                          onChange={(e) => setChartLimit(Number(e.target.value))}
                                                                                                                          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                                                        >
                                                                                                                          <option value="5">Top 5 Records</option>
                                                                                                                          <option value="8">Top 8 Records</option>
                                                                                                                          <option value="10">Top 10 Records</option>
                                                                                                                          <option value="15">Top 15 Records</option>
                                                                                                                          <option value="25">Top 25 Records</option>
                                                                                                                          <option value="50">Top 50 Records</option>
                                                                                                                        </select>
                                                                                                                      </div>

                                                                                                                      <div className="flex items-center pt-5">
                                                                                                                        <label className="flex items-center gap-1.5 cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                                                                                                                          <input
                                                                                                                            type="checkbox"
                                                                                                                            checked={chartOtherBucket}
                                                                                                                            onChange={(e) => setChartOtherBucket(e.target.checked)}
                                                                                                                            className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                                                          />
                                                                                                                          <span>Group rest into &quot;Other&quot;</span>
                                                                                                                        </label>
                                                                                                                      </div>
                                                                                                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                                                                        <UniversalFolderSelect
                                                                                                                          folders={folders}
                                                                                                                          value={chartFilterFolderId === "all" ? "" : chartFilterFolderId}
                                                                                                                          onChange={(id) => {
                                                                                                                            setT3PresetId(null);
                                                                                                                            setChartFilterFolderId(id || "all");
                                                                                                                          }}
                                                                                                                          allowRoot={true}
                                                                                                                          rootLabel="All Folders"
                                                                                                                        />
                                                                                                                        <select
                                                                                                                          value={chartFilterStatus}
                                                                                                                          onChange={(e) => {
                                                                                                                            setT3PresetId(null);
                                                                                                                            setChartFilterStatus(e.target.value as any);
                                                                                                                          }}
                                                                                                                          className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                                                        >
                                                                                                                          <option value="all">Status: All</option>
                                                                                                                          <option value="alive">Alive Only</option>
                                                                                                                          <option value="dead">Dead Only</option>
                                                                                                                          <option value="pending">Pending Check</option>
                                                                                                                        </select>
                                                                                                                      </div>
                )}

                                                                                                                      {/* 5. Database Constraints & Query Filters */}
                                                                                                                      <div className="p-3 rounded-xl border border-border/80 bg-secondary/15 space-y-2.5">
                                                                                                                        <div className="flex items-center justify-between">
                                                                                                                          <span className="text-2xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                                                                                                                            <Filter className="h-3.5 w-3.5 text-primary" />
                                                                                                                            Workspace In-Memory Query Engine
                                                                                                                          </span>
                                                                                                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                                                                            <select
                                                                                                                              value={chartFilterFavorite}
                                                                                                                              onChange={(e) => {
                                                                                                                                setT3PresetId(null);
                                                                                                                                setChartFilterFavorite(e.target.value as any);
                                                                                                                              }}
                                                                                                                              className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                                                            >
                                                                                                                              <option value="all">All Bookmarks</option>
                                                                                                                              <option value="favorites_only">Starred Favorites Only</option>
                                                                                                                            </select>
                                                                                                                            <select
                                                                                                                              value={chartFilterDateRange}
                                                                                                                              onChange={(e) => {
                                                                                                                                setT3PresetId(null);
                                                                                                                                setChartFilterDateRange(e.target.value as any);
                                                                                                                              }}
                                                                                                                              className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                                                                                                                            >
                                                                                                                              <option value="all">Date Range: All Time</option>
                                                                                                                              <option value="24h">Past 24 Hours</option>
                                                                                                                              <option value="7d">Past 7 Days</option>
                                                                                                                              <option value="30d">Past 30 Days</option>
                                                                                                                              <option value="90d">Past 90 Days</option>
                                                                                                                              <option value="1y">Past Year</option>
                                                                                                                            </select>
                                                                                                                          </div>

                                                                                                                          <div className="grid grid-cols-2 gap-2.5">
                                                                                                                            <div>
                                                                                                                              <label className="text-3xs text-muted-foreground block mb-0.5">Folder Collection Scope</label>
                                                                                                                              <UniversalFolderSelect
                                                                                                                                folders={folders}
                                                                                                                                value={chartFilterFolderId === "all" ? null : chartFilterFolderId}
                                                                                                                                onChange={(id) => setChartFilterFolderId(id || "all")}
                                                                                                                                allowRoot={true}
                                                                                                                                rootLabel="All Folders (Workspace-wide)"
                                                                                                                              />
                                                                                                                            </div>

                                                                                                                            <div>
                                                                                                                              <label className="text-3xs text-muted-foreground block mb-0.5">Date Ingested Range</label>
                                                                                                                              <select
                                                                                                                                value={chartFilterDateRange}
                                                                                                                                onChange={(e) => setChartFilterDateRange(e.target.value as any)}
                                                                                                                                className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                                                              >
                                                                                                                                <option value="all">All-Time Ingestion</option>
                                                                                                                                <option value="24h">Past 24 Hours</option>
                                                                                                                                <option value="7d">Past 7 Days</option>
                                                                                                                                <option value="30d">Past 30 Days</option>
                                                                                                                                <option value="90d">Past 90 Days</option>
                                                                                                                                <option value="1y">Past 1 Year</option>
                                                                                                                              </select>
                                                                                                                            </div>
                                                                                                                          </div>

                                                                                                                          <div className="grid grid-cols-2 gap-2.5">
                                                                                                                            <div>
                                                                                                                              <label className="text-3xs text-muted-foreground block mb-0.5">HTTP Link Health</label>
                                                                                                                              <select
                                                                                                                                value={chartFilterStatus}
                                                                                                                                onChange={(e) => setChartFilterStatus(e.target.value as any)}
                                                                                                                                className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                                                                              >
                                                                                                                                <option value="all">All Links (Any Status)</option>
                                                                                                                                <option value="alive">Verified Alive (200 OK)</option>
                                                                                                                                <option value="dead">Broken / Dead Sites</option>
                                                                                                                              </select>
                                                                                                                            </div>

                                                                                                                            <div>
                                                                                                                              <label className="text-3xs text-muted-foreground block mb-0.5">Starred Status</label>
                                                                                                                              <select
                                                                                                                                value={chartFilterFavorite}
                                                                                                                                onChange={(e) => setChartFilterFavorite(e.target.value as any)}
                                                                                                                                className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                                                                              >
                                                                                                                                <option value="all">All Sites (Starred &amp; Standard)</option>
                                                                                                                                <option value="favorites_only">Starred Favorites Only</option>
                                                                                                                              </select>
                                                                                                                            </div>
                                                                                                                          </div>

                                                                                                                          <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-border/40 text-2xs">
                                                                                                                            <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                                                              <input
                                                                                                                                type="checkbox"
                                                                                                                                checked={chartFilterExcludeArchived}
                                                                                                                                onChange={(e) => setChartFilterExcludeArchived(e.target.checked)}
                                                                                                                                className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                                                              />
                                                                                                                              <span>Exclude Archived</span>
                                                                                                                            </label>

                                                                                                                            <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                                                              <input
                                                                                                                                type="checkbox"
                                                                                                                                checked={chartFilterIncludeSubfolders}
                                                                                                                                onChange={(e) => setChartFilterIncludeSubfolders(e.target.checked)}
                                                                                                                                className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                                                              />
                                                                                                                              <span>Include Subfolders</span>
                                                                                                                            </label>
                                                                                                                          </div>
                                                                                                                          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                                                                                                                            <input
                                                                                                                              type="checkbox"
                                                                                                                              checked={chartFilterExcludeArchived}
                                                                                                                              onChange={(e) => {
                                                                                                                                setT3PresetId(null);
                                                                                                                                setChartFilterExcludeArchived(e.target.checked);
                                                                                                                              }}
                                                                                                                              className="accent-primary h-3.5 w-3.5"
                                                                                                                            />
                                                                                                                            <span>Exclude Archived Bookmarks</span>
                                                                                                                          </label>
                                                                                                                        </div>
                                                                                                                      </div>
            )}

                                                                                                                      {/* -------------------------------------------------------- */}
                                                                                                                      {/* T4: INTELLIGENCE SYSTEMS */}
                                                                                                                      {/* -------------------------------------------------------- */}
                                                                                                                      {/* ======================================================== */}
                                                                                                                      {/* T4: INTELLIGENCE SYSTEMS (4 MAIN OPTIONS) */}
                                                                                                                      {/* ======================================================== */}
                                                                                                                      {activeTab === "intel" && (
                                                                                                                        <div className="space-y-3.5 mk-fade-in">
                                                                                                                          <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
                                                                                                                            <span className="mk-eyebrow">Intelligence Systems Setup</span>
                                                                                                                            <div className="space-y-4 mk-fade-in">
                                                                                                                              <div className="flex items-center justify-between pb-1 border-b border-border/50">
                                                                                                                                <span className="mk-eyebrow">Intelligence Systems (4 Core Engines)</span>
                                                                                                                                <Button
                                                                                                                                  type="button"
                                                                                                                                  variant="outline"
                                                                                                                                  size="sm"
                                                                                                                                  onClick={handlePlaceSampleIntelSuite}
                                                                                                                                  className="h-6 px-2.5 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-semibold gap-1.5 cursor-pointer"
                                                                                                                                  title="Open Intelligence Systems Studio Unit"
                                                                                                                                  onClick={() =>
                                                                                                                                    handlePlaceStudioUnit("studio_intel_systems", "Workspace Intelligence Systems Studio", "intel_studio", "layers", "#7a5f8d")
                                                                                                                                  }
                                                                                                                                  className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                                                                                                                                >
                                                                                                                                  <Layers className="h-3 w-3 text-primary" />
                                                                                                                                  <span>Try Studio Unit</span>
                                                                                                                                  Add Full Studio to Destination
                                                                                                                                </Button>
                                                                                                                              </div>

                                                                                                                              {/* Presets */}
                                                                                                                              <div className="p-2.5 rounded-xl border border-primary/20 bg-primary/5">
                                                                                                                                <div className="flex items-center gap-1.5 text-2xs font-semibold text-primary mb-2">
                                                                                                                                  <Sparkles className="h-3.5 w-3.5" />
                                                                                                                                  <span>Intelligence Presets</span>
                                                                                                                                </div>
                                                                                                                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                                                                                                                  {INTEL_PRESETS.map((p) => (
                                                                                                                                    <BuilderPresetStrip
                                                                                                                                      presets={T4_PRESETS.map((p) => ({
                                                                                                                                        id: p.id,
                                                                                                                                        label: p.label,
                                                                                                                                        desc: p.desc,
                                                                                                                                        badge: p.type,
                                                                                                                                      }))}
                                                                                                                                      activePresetId={t4PresetId}
                                                                                                                                      onSelectPreset={applyT4Preset}
                                                                                                                                      onReset={() => applyT4Preset("active_topic_cloud")}
                                                                                                                                    />

                {/* System Selector */ }
                                                                                                                                    < div className = "space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10" >
                  <label className="text-2xs font-semibold text-foreground block">Intelligence System</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {CURATED_INTEL_CATALOG.map((sys) => (
                      <button
                        key={p.id}
                        key={sys.id}
                        type="button"
                        onClick={() => handleApplyIntelPreset(p)}
                        className="p-1.5 rounded-lg border border-border bg-background hover:border-primary/50 hover:bg-secondary/60 text-left transition-colors cursor-pointer group"
                        title={p.desc}
                        onClick={() => {
                          setT4PresetId(null);
                          setIntelType(sys.id);
                        }}
                        className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          intelType === sys.id
                            ? "bg-primary/10 border-primary text-foreground font-semibold"
                            : "bg-background border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <div className="text-2xs font-medium text-foreground group-hover:text-primary truncate">
                          {p.label}
                        </div>
                        <div className="text-3xs text-muted-foreground font-mono truncate">
                          {p.type.toUpperCase()} module
                        </div>
                        <div className="text-xs font-semibold">{sys.label}</div>
                        <div className="text-3xs text-muted-foreground line-clamp-1">{sys.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                                                                                                                                {/* 1. Intelligence Engine Selection */}
                                                                                                                                <div>
                                                                                                                                  <label className="mk-eyebrow block mb-1">Intelligence Engine</label>
                                                                                                                                  <div className="grid grid-cols-2 gap-2">
                                                                                                                                    {[
                                                                                                                                      { id: "tags" as const, label: "Tag Frequency & Cloud", desc: "Interactive weighted topic cloud with multi-tag aggregation", icon: Tag },
                                                                                                                                      { id: "engagement" as const, label: "Engagement Spectrum", desc: "Frequent, active, occasional, and dormant visit tiers", icon: TrendingUp },
                                                                                                                                      { id: "wall" as const, label: "Visual Favicon Wall", desc: "High-density matrix of site favicons and quick links", icon: LayoutGrid },
                                                                                                                                      { id: "graph" as const, label: "Knowledge Graph", desc: "Physics network graph connecting folders and domains", icon: Layers },
                                                                                                                                      { id: "heatmap" as const, label: "365-Day Activity Heatmap", desc: "Interactive year activity grid showing daily momentum", icon: Activity },
                                                                                                                                    ].map((item) => {
                                                                                                                                      const IconI = item.icon;
                                                                                                                                      const isSel = intelType === item.id;
                                                                                                                                      return (
                                                                                                                                        <button
                                                                                                                                          key={item.id}
                                                                                                                                          type="button"
                                                                                                                                          onClick={() => setIntelType(item.id)}
                                                                                                                                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors flex items-start gap-2.5 ${isSel
                                                                                                                                              ? "bg-primary/10 border-primary text-foreground shadow-surface"
                                                                                                                                              : "bg-background border-border hover:bg-secondary text-muted-foreground"
                                                                                                                                            }`}
                                                                                                                                          {/* Type-specific controls */}
                                                                                                                                          {intelType === "tags" && (
                                                                                                                                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50">
                                                                                                                                              <div className="space-y-1">
                                                                                                                                                <label className="text-3xs font-medium text-muted-foreground block">Max Tags</label>
                                                                                                                                                <select
                                                                                                                                                  value={intelTagLimit}
                                                                                                                                                  onChange={(e) => {
                                                                                                                                                    setT4PresetId(null);
                                                                                                                                                    setIntelTagLimit(Number(e.target.value));
                                                                                                                                                  }}
                                                                                                                                                  className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                                                                >
                                                                                                                                                  <IconI className={`h-4 w-4 mt-0.5 ${isSel ? "text-primary" : "text-muted-foreground"}`} />
                                                                                                                                                  <div className="min-w-0">
                                                                                                                                                    <div className="text-xs font-semibold truncate">{item.label}</div>
                                                                                                                                                    <div className="text-3xs text-muted-foreground mt-0.5 line-clamp-1">{item.desc}</div>
                                                                                                                                                  </div>
                                                                                                                                                </button>
                                                                                                                                                );
                    })}
                                                                                                                                              </div>
                                                                                                                                            </div>

                {/* 2. Engine-Specific Controls */}
                                                                                                                                          {intelType === "tags" && (
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl border border-border/80 bg-secondary/15">
                    <div>
                      <label className="text-3xs text-muted-foreground block mb-0.5">Max Tags Limit</label>
                      <select
                        value={intelTagLimit}
                        onChange={(e) => setIntelTagLimit(Number(e.target.value))}
                        className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                      >
                        <option value="15">Top 15 Tags</option>
                        <option value="30">Top 30 Tags</option>
                        <option value="50">Top 50 Tags</option>
                        <option value="100">Top 100 Tags</option>
                      </select>
                          {[15, 30, 50, 100].map((n) => (
                            <option key={n} value={n}>{n} tags</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-3xs font-medium text-muted-foreground block">Min Count</label>
                        <select
                          value={intelMinTagCount}
                          onChange={(e) => {
                            setT4PresetId(null);
                            setIntelMinTagCount(Number(e.target.value));
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                        >
                          {[1, 2, 3, 5].map((n) => (
                            <option key={n} value={n}>{n}+ sites</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-3xs font-medium text-muted-foreground block">Sort</label>
                        <select
                          value={intelTagSort}
                          onChange={(e) => {
                            setT4PresetId(null);
                            setIntelTagSort(e.target.value as "count" | "alpha");
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                        >
                          <option value="count">Count</option>
                          <option value="alpha">Alphabetical</option>
                        </select>
                      </div>
                    </div>
                  )}

                                                                                                                                  <div>
                                                                                                                                    <label className="text-3xs text-muted-foreground block mb-0.5">Min Tag Count</label>
                                                                                                                                    <select
                                                                                                                                      value={intelMinTagCount}
                                                                                                                                      onChange={(e) => setIntelMinTagCount(Number(e.target.value))}
                                                                                                                                      className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                                                                    >
                                                                                                                                      <option value="1">1+ Sites (All Tags)</option>
                                                                                                                                      <option value="2">2+ Sites (Recurring)</option>
                                                                                                                                      <option value="3">3+ Sites (Frequent)</option>
                                                                                                                                      <option value="5">5+ Sites (Clusters)</option>
                                                                                                                                    </select>
                                                                                                                                    {intelType === "wall" && (
                                                                                                                                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50">
                                                                                                                                        <div className="space-y-1">
                                                                                                                                          <label className="text-3xs font-medium text-muted-foreground block">Max Sites</label>
                                                                                                                                          <select
                                                                                                                                            value={intelWallLimit}
                                                                                                                                            onChange={(e) => {
                                                                                                                                              setT4PresetId(null);
                                                                                                                                              setIntelWallLimit(Number(e.target.value));
                                                                                                                                            }}
                                                                                                                                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                                                          >
                                                                                                                                            {[24, 48, 72, 120].map((n) => (
                                                                                                                                              <option key={n} value={n}>{n} sites</option>
                                                                                                                                            ))}
                                                                                                                                          </select>
                                                                                                                                        </div>
                                                                                                                                        <div className="space-y-1">
                                                                                                                                          <label className="text-3xs font-medium text-muted-foreground block">Sort</label>
                                                                                                                                          <select
                                                                                                                                            value={intelWallSort}
                                                                                                                                            onChange={(e) => {
                                                                                                                                              setT4PresetId(null);
                                                                                                                                              setIntelWallSort(e.target.value as "visits" | "recent" | "alpha");
                                                                                                                                            }}
                                                                                                                                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                                                          >
                                                                                                                                            <option value="visits">Most Visits</option>
                                                                                                                                            <option value="recent">Recently Added</option>
                                                                                                                                            <option value="alpha">Alphabetical</option>
                                                                                                                                          </select>
                                                                                                                                        </div>
                                                                                                                                        <div className="space-y-1">
                                                                                                                                          <label className="text-3xs font-medium text-muted-foreground block">Density</label>
                                                                                                                                          <select
                                                                                                                                            value={intelWallDensity}
                                                                                                                                            onChange={(e) => {
                                                                                                                                              setT4PresetId(null);
                                                                                                                                              setIntelWallDensity(e.target.value as "compact" | "standard" | "cozy");
                                                                                                                                            }}
                                                                                                                                            className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                                                                                                                                          >
                                                                                                                                            <option value="compact">Compact</option>
                                                                                                                                            <option value="standard">Standard</option>
                                                                                                                                            <option value="cozy">Cozy</option>
                                                                                                                                          </select>
                                                                                                                                        </div>
                                                                                                                                      </div>
                                                                                                                                    )}

                                                                                                                                    <div>
                                                                                                                                      <label className="text-3xs text-muted-foreground block mb-0.5">Sort Priority</label>
                                                                                                                                      <select
                                                                                                                                        value={intelTagSort}
                                                                                                                                        onChange={(e) => setIntelTagSort(e.target.value as any)}
                                                                                                                                        className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                                                                                      >
                                                                                                                                        <option value="count">Most Frequent First</option>
                                                                                                                                        <option value="alpha">Alphabetical A→Z</option>
                                                                                                                                      </select>
                                                                                                                                      {intelType === "graph" && (
                                                                                                                                        <div className="pt-2 border-t border-border/50 space-y-1">
                                                                                                                                          <label className="text-2xs font-medium text-foreground block">Graph Connection Depth</label>
                                                                                                                                          <div className="flex gap-2">
                                                                                                                                            {([1, 2, 3] as const).map((d) => (
                                                                                                                                              <button
                                                                                                                                                key={d}
                                                                                                                                                type="button"
                                                                                                                                                onClick={() => {
                                                                                                                                                  setT4PresetId(null);
                                                                                                                                                  setIntelGraphDepth(d);
                                                                                                                                                }}
                                                                                                                                                className={`flex-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${intelGraphDepth === d
                                                                                                                                                    ? "bg-primary text-primary-foreground border-primary font-semibold"
                                                                                                                                                    : "bg-background border-border text-muted-foreground hover:text-foreground"
                                                                                                                                                  }`}
                                                                                                                                              >
                                                                                                                                                Depth {d}
                                                                                                                                              </button>
                                                                                                                                            ))}
                                                                                                                                          </div>
                                                                                                                                        </div>
                  </div>
                )}
                  )}
                                                                                                                                  </div>

                                                                                                                                  {intelType === "wall" && (
                                                                                                                                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl border border-border/80 bg-secondary/15">
                                                                                                                                      <div>
                                                                                                                                        <label className="text-3xs text-muted-foreground block mb-0.5">Max Favicons</label>
                                                                                                                                        <select
                                                                                                                                          value={intelWallLimit}
                                                                                                                                          onChange={(e) => setIntelWallLimit(Number(e.target.value))}
                                                                                                                                          className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                                                                        >
                                                                                                                                          <option value="24">24 Sites</option>
                                                                                                                                          <option value="48">48 Sites</option>
                                                                                                                                          <option value="72">72 Sites</option>
                                                                                                                                          <option value="120">120 Sites</option>
                                                                                                                                        </select>
                                                                                                                                      </div>

                                                                                                                                      <div>
                                                                                                                                        <label className="text-3xs text-muted-foreground block mb-0.5">Wall Density</label>
                                                                                                                                        <select
                                                                                                                                          value={intelWallDensity}
                                                                                                                                          onChange={(e) => setIntelWallDensity(e.target.value as any)}
                                                                                                                                          className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                                                                                        >
                                                                                                                                          <option value="compact">Compact Grid</option>
                                                                                                                                          <option value="standard">Standard Grid</option>
                                                                                                                                          <option value="cozy">Cozy (Larger)</option>
                                                                                                                                        </select>
                                                                                                                                      </div>

                                                                                                                                      <div>
                                                                                                                                        <label className="text-3xs text-muted-foreground block mb-0.5">Sort By</label>
                                                                                                                                        <select
                                                                                                                                          value={intelWallSort}
                                                                                                                                          onChange={(e) => setIntelWallSort(e.target.value as any)}
                                                                                                                                          className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer"
                                                                                                                                        >
                                                                                                                                          <option value="visits">Most Visited First</option>
                                                                                                                                          <option value="recent">Recently Added</option>
                                                                                                                                          <option value="alpha">Alphabetical A→Z</option>
                                                                                                                                        </select>
                                                                                                                                      </div>
                                                                                                                                      {/* Common T4 Filters */}
                                                                                                                                      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                                                                                                                                        <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                                                                                                          <Filter className="h-3 w-3" />
                                                                                                                                          <span>Common Filters</span>
                                                                                                                                        </div>
                )}

                                                                                                                                        {intelType === "graph" && (
                                                                                                                                          <div className="p-2.5 rounded-xl border border-border/80 bg-secondary/15 flex items-center justify-between">
                                                                                                                                            <div>
                                                                                                                                              <div className="text-2xs font-semibold text-foreground">Graph Depth Level</div>
                                                                                                                                              <div className="text-3xs text-muted-foreground">Radius of folder and domain interconnections</div>
                                                                                                                                            </div>
                                                                                                                                            <select
                                                                                                                                              value={intelGraphDepth}
                                                                                                                                              onChange={(e) => setIntelGraphDepth(Number(e.target.value))}
                                                                                                                                              className="h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer font-mono"
                                                                                                                                            >
                                                                                                                                              <option value="1">Depth 1 (Direct)</option>
                                                                                                                                              <option value="2">Depth 2 (Standard)</option>
                                                                                                                                              <option value="3">Depth 3 (Deep)</option>
                                                                                                                                            </select>
                                                                                                                                          </div>
                                                                                                                                        )}

                                                                                                                                        {/* 3. Scope & Filter Controls */}
                                                                                                                                        <div className="p-3 rounded-xl border border-border/80 bg-secondary/15 space-y-2.5">
                                                                                                                                          <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-foreground">
                                                                                                                                            <Filter className="h-3.5 w-3.5 text-primary" />
                                                                                                                                            <span>Intelligence Scope &amp; Filters</span>
                                                                                                                                          </div>

                                                                                                                                          <div>
                                                                                                                                            <label className="text-3xs text-muted-foreground block mb-0.5">Folder Collection Scope</label>
                                                                                                                                            <UniversalFolderSelect
                                                                                                                                              folders={folders}
                                                                                                                                              value={intelScopeFolderId === "all" ? null : intelScopeFolderId}
                                                                                                                                              onChange={(id) => setIntelScopeFolderId(id || "all")}
                                                                                                                                              allowRoot={true}
                                                                                                                                              rootLabel="All Folders (Global Workspace)"
                                                                                                                                            />
                                                                                                                                          </div>

                                                                                                                                          <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-border/40 text-2xs">
                                                                                                                                            <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                                                                              <UniversalFolderSelect
                                                                                                                                                folders={folders}
                                                                                                                                                value={intelScopeFolderId === "all" ? "" : intelScopeFolderId}
                                                                                                                                                onChange={(id) => {
                                                                                                                                                  setT4PresetId(null);
                                                                                                                                                  setIntelScopeFolderId(id || "all");
                                                                                                                                                }}
                                                                                                                                                allowRoot={true}
                                                                                                                                                rootLabel="All Folders (Workspace Scope)"
                                                                                                                                              />
                                                                                                                                              <div className="flex flex-wrap gap-3 text-xs pt-1">
                                                                                                                                                <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                                                                                  <input
                                                                                                                                                    type="checkbox"
                                                                                                                                                    checked={intelOnlyFavorites}
                                                                                                                                                    onChange={(e) => setIntelOnlyFavorites(e.target.checked)}
                                                                                                                                                    className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                                                                                    onChange={(e) => {
                                                                                                                                                      setT4PresetId(null);
                                                                                                                                                      setIntelOnlyFavorites(e.target.checked);
                                                                                                                                                    }}
                                                                                                                                                    className="accent-primary h-3.5 w-3.5"
                                                                                                                                                  />
                                                                                                                                                  <span>Only Starred</span>
                                                                                                                                                  <span>Favorites Only</span>
                                                                                                                                                </label>

                                                                                                                                                <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                                                                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                                                                                    <input
                                                                                                                                                      type="checkbox"
                                                                                                                                                      checked={intelOnlyAlive}
                                                                                                                                                      onChange={(e) => setIntelOnlyAlive(e.target.checked)}
                                                                                                                                                      className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                                                                                      onChange={(e) => {
                                                                                                                                                        setT4PresetId(null);
                                                                                                                                                        setIntelOnlyAlive(e.target.checked);
                                                                                                                                                      }}
                                                                                                                                                      className="accent-primary h-3.5 w-3.5"
                                                                                                                                                    />
                                                                                                                                                    <span>Only Alive</span>
                                                                                                                                                    <span>Alive Only</span>
                                                                                                                                                  </label>

                                                                                                                                                  <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
                                                                                                                                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                                                                                                                                      <input
                                                                                                                                                        type="checkbox"
                                                                                                                                                        checked={intelExcludeArchived}
                                                                                                                                                        onChange={(e) => setIntelExcludeArchived(e.target.checked)}
                                                                                                                                                        className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
                                                                                                                                                        onChange={(e) => {
                                                                                                                                                          setT4PresetId(null);
                                                                                                                                                          setIntelExcludeArchived(e.target.checked);
                                                                                                                                                        }}
                                                                                                                                                        className="accent-primary h-3.5 w-3.5"
                                                                                                                                                      />
                                                                                                                                                      <span>Exclude Archived</span>
                                                                                                                                                    </label>
                                                                                                                                                  </div>
                                                                                                                                              </div>
                                                                                                                                          </div>
            )}
                                                                                                                                        </div>

                                                                                                                                        {/* -------------------------------------------------------- */}
                                                                                                                                        {/* RIGHT COLUMN: REAL-TIME LIVE PREVIEW */}
                                                                                                                                        {/* -------------------------------------------------------- */}
                                                                                                                                        <div className={`${modalFormat === "vertical" ? "w-full" : "lg:col-span-7"} flex flex-col rounded-xl border border-border bg-background p-3.5 overflow-hidden shadow-inner`}>
                                                                                                                                          {/* Preview Header with Real Data Stats */}
                                                                                                                                          <div className="flex items-center justify-between border-b border-border/60 pb-2 mb-3">
                                                                                                                                            {/* ======================================================== */}
                                                                                                                                            {/* RIGHT PANE: LIVE INTERACTIVE PREVIEW (ALWAYS AT RIGHT) */}
                                                                                                                                            {/* ======================================================== */}
                                                                                                                                            <div
                                                                                                                                              className={`${modalFormat === "vertical" ? "w-full min-h-[340px]" : "md:col-span-7 h-full min-h-0"
                                                                                                                                                } flex flex-col rounded-xl border border-border bg-background p-4 overflow-hidden shadow-inner`}
                                                                                                                                            >
                                                                                                                                              {/* Preview Header */}
                                                                                                                                              <div className="flex items-center justify-between border-b border-border/60 pb-2.5 mb-3 shrink-0 gap-2">
                                                                                                                                                <div className="flex items-center gap-2 min-w-0">
                                                                                                                                                  <Eye className="h-3.5 w-3.5 text-primary shrink-0" />
                                                                                                                                                  <span className="text-xs font-semibold text-foreground truncate">Live Interactive Preview</span>
                                                                                                                                                  <Eye className="h-4 w-4 text-primary shrink-0" />
                                                                                                                                                  <div className="min-w-0">
                                                                                                                                                    <div className="text-xs font-semibold text-foreground truncate">
                                                                                                                                                      Live Interactive Preview — {title || "Untitled Visual"}
                                                                                                                                                    </div>
                                                                                                                                                    <div className="text-3xs text-muted-foreground truncate">
                                                                                                                                                      {activeCategoryLabel}
                                                                                                                                                    </div>
                                                                                                                                                  </div>
                                                                                                                                                </div>
                                                                                                                                                <div className="flex items-center gap-1.5 shrink-0">
                                                                                                                                                  <span className="text-3xs font-mono text-muted-foreground px-2 py-0.5 rounded bg-secondary border border-border/50">
                                                                                                                                                    {activeTab === "sites"
                                                                                                                                                      ? `${previewSiteItems.length} matching sites`
                                                                                                                                                        ? `${previewSiteItems.length} sites`
                                                                                                                                                        : activeTab === "plot"
                                                                                                                                                          ? `${previewPlotData.length} data points`
                                                                                                                                                            ? `${previewPlotData.length} points`
                                                                                                                                                            : activeTab === "chart"
                                                                                                                                                              ? `${previewChartConfig.chartType === "number" ? "1 metric" : `${chartLimit} limit`} • ${bookmarks.length} sites`
                                                                                                                                                              : `${filteredIntelBookmarks.length} matching sites`}
                                                                                                                                                    ? `${chartType === "number" ? "KPI" : `Top ${chartLimit}`}`
                                                                                                                                                    : `${filteredIntelBookmarks.length} sites`}
                                                                                                                                                  </span>
                                                                                                                                                  <span className="text-3xs font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-secondary border border-border/50 hidden sm:inline">
                                                                                                                                                    {colSpan}/12 width • {rowSpan === 2 ? "2x tall" : "1x standard"}
                                                                                                                                                    {colSpan}/12 • {rowSpan === 2 ? "2x" : "1x"}
                                                                                                                                                  </span>
                                                                                                                                                </div>
                                                                                                                                              </div>

                                                                                                                                              {/* Preview Canvas */}
                                                                                                                                              <div className="flex-1 overflow-y-auto min-h-[260px] flex flex-col justify-center">

                                                                                                                                                {/* T1 SITES PREVIEW */}
                                                                                                                                                {activeTab === "sites" && (
                                                                                                                                                  <div className="w-full">
                                                                                                                                                    {!previewSiteValidation.valid ? (
                                                                                                                                                      <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 space-y-2">
                                                                                                                                                        <AlertCircle className="h-6 w-6 text-amber-500" />
                                                                                                                                                        <p className="text-xs font-semibold text-foreground">Action Required</p>
                                                                                                                                                        <p className="text-2xs text-muted-foreground max-w-sm">{previewSiteValidation.message}</p>
                                                                                                                                                      </div>
                                                                                                                                                    ) : previewSiteItems.length === 0 ? (
                                                                                                                                                      <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border bg-secondary/15 space-y-2">
                                                                                                                                                        <Inbox className="h-6 w-6 text-muted-foreground" />
                                                                                                                                                        <p className="text-xs font-semibold text-foreground">No Bookmarks Found</p>
                                                                                                                                                        <p className="text-2xs text-muted-foreground max-w-sm">No bookmarks match the current source and filtering constraints.</p>
                                                                                                                                                      </div>
                                                                                                                                                    ) : (
                                                                                                                                                      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center mk-scroll">
                                                                                                                                                        {!activeValidation.valid ? (
                                                                                                                                                          <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 space-y-2">
                                                                                                                                                            <AlertCircle className="h-6 w-6 text-amber-500" />
                                                                                                                                                            <p className="text-xs font-semibold text-foreground">Configuration Incomplete</p>
                                                                                                                                                            <p className="text-2xs text-muted-foreground max-w-sm">
                                                                                                                                                              {activeValidation.errors[0]}
                                                                                                                                                            </p>
                                                                                                                                                          </div>
                                                                                                                                                        ) : activeTab === "sites" ? (
                                                                                                                                                          previewSiteItems.length === 0 ? (
                                                                                                                                                            <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border bg-secondary/10 space-y-1">
                                                                                                                                                              <p className="text-xs font-semibold text-foreground">No Matching Bookmarks</p>
                                                                                                                                                              <p className="text-2xs text-muted-foreground">Try selecting another source, folder, or tag.</p>
                                                                                                                                                            </div>
                                                                                                                                                          ) : (
                                                                                                                                                            <div className="w-full h-full">
                                                                                                                                                              <BookmarkItemsView
                                                                                                                                                                items={previewSiteItems}
                                                                                                                                                                mode={siteViewMode}
                                                                                                                                                                limit={siteLimit}
                                                                                                                                                                emptyMessage="No bookmarks match this source."
                                                                                                                                                                handleSiteVisit={() => { }}
                                                                                                                                                                formatTimeAgo={() => "recently"}
                                                                                                                                                                getParentName={(bm) => folders.find((f) => f.id === bm.folderId)?.name || "Folder"}
                                                                                                                                                                emptyMessage="No sites match this configuration."
                                                                                                                                                              />
                  )}
                                                                                                                                                            </div>
                                                                                                                                                          )}

                                                                                                                                                        {/* T2 OBSERVABLE PLOT PREVIEW */}
                                                                                                                                                        {activeTab === "plot" && (
                                                                                                                                                          <div className="w-full">
                                                                                                                                                            {!previewPlotValidation.valid ? (
                                                                                                                                                              <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 space-y-2">
                                                                                                                                                                <AlertCircle className="h-6 w-6 text-amber-500" />
                                                                                                                                                                <p className="text-xs font-semibold text-foreground">Incompatible Field Configuration</p>
                                                                                                                                                                <p className="text-2xs text-muted-foreground max-w-sm">{previewPlotValidation.message}</p>
                                                                                                                                                              </div>
                                                                                                                                                            ) : previewPlotData.length === 0 ? (
                                                                                                                                                              <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border bg-secondary/15 space-y-2">
                                                                                                                                                                <Activity className="h-6 w-6 text-muted-foreground" />
                                                                                                                                                                <p className="text-xs font-semibold text-foreground">No Data Points to Render</p>
                                                                                                                                                                <p className="text-2xs text-muted-foreground max-w-sm">No bookmarks match the selected dimensions and filter constraints.</p>
                                                                                                                                                              </div>
                                                                                                                                                            ) : (
                  </div>
                                                                                                                                                        )
              ) : activeTab === "plot" ? (
                                                                                                                                                        previewPlotData.length === 0 ? (
                                                                                                                                                        <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border bg-secondary/10 space-y-1">
                                                                                                                                                          <p className="text-xs font-semibold text-foreground">No Plot Data Available</p>
                                                                                                                                                          <p className="text-2xs text-muted-foreground">No bookmarks match your current filters.</p>
                                                                                                                                                        </div>
                                                                                                                                                        ) : (
                                                                                                                                                        <div className="w-full">
                                                                                                                                                          <ObservablePlotView
                                                                                                                                                            data={previewPlotData}
                                                                                                                                                            config={{
                                                                                                                                                              type: plotType,
                                                                                                                                                              x: plotType === "barX" || plotType === "stackedBarX" ? "value" : "dimension",
                                                                                                                                                              y: plotType === "barX" || plotType === "stackedBarX" ? "dimension" : "value",
                                                                                                                                                              z: plotGroup !== "none" ? "group" : undefined,
                                                                                                                                                              fill: color || "#2f5fb3",
                                                                                                                                                              stroke: color || "#2f5fb3",
                                                                                                                                                              x: plotType === "stackedBarX" ? "value" : "dimension",
                                                                                                                                                              y: plotType === "stackedBarX" ? "dimension" : "value",
                                                                                                                                                              z: plotMeta.requiresGroup && plotGroup !== "none" ? "group" : undefined,
                                                                                                                                                              height: 300,
                                                                                                                                                              colorScheme: plotColorScheme,
                                                                                                                                                              curve: plotCurve,
                                                                                                                                                              grid: plotShowGrid,
                                                                                                                                                              tip: plotShowTip,
                                                                                                                                                              legend: plotShowLegend,
                                                                                                                                                              crosshair: true,
                                                                                                                                                              height: 240,
                                                                                                                                                            }}
                                                                                                                                                          />
                  )}
                                                                                                                                                        </div>
              )}

                                                                                                                                                        {/* T3 CLASSIC CHART PREVIEW */}
                                                                                                                                                        {activeTab === "chart" && (
                  </div>
                                                                                                                                                    )
              ) : activeTab === "chart" ? (
                                                                                                                                                    <div className="w-full">
                                                                                                                                                      {!previewChartValidation.valid ? (
                                                                                                                                                        <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 space-y-2">
                                                                                                                                                          <AlertCircle className="h-6 w-6 text-amber-500" />
                                                                                                                                                          <p className="text-xs font-semibold text-foreground">Configuration Mismatch</p>
                                                                                                                                                          <p className="text-2xs text-muted-foreground max-w-sm">{previewChartValidation.message}</p>
                                                                                                                                                        </div>
                                                                                                                                                      ) : (
                                                                                                                                                        <VizChart
                                                                                                                                                          config={previewChartConfig}
                                                                                                                                                          bookmarks={bookmarks}
                                                                                                                                                          folders={folders}
                                                                                                                                                          height={240}
                                                                                                                                                        />
                                                                                                                                                      )}
                                                                                                                                                      <VizChart config={previewChartConfig} bookmarks={bookmarks} folders={folders} height={290} bare={true} />
                                                                                                                                                    </div>
              )}

                                                                                                                                                    {/* T4 INTELLIGENCE SYSTEMS PREVIEW */}
                                                                                                                                                    {activeTab === "intel" && (
                                                                                                                                                      <div className="w-full">
                                                                                                                                                        {intelType === "graph" ? (
                                                                                                                                                        ): (
                                                                                                                                                            <div className = "w-full h-full">
                  {intelType === "tags" && (
                                                                                                                                                        <div className="space-y-2">
                                                                                                                                                          <div className="text-3xs font-mono text-muted-foreground px-1">
                                                                                                                                                            Scope: {intelScopeFolderId !== "all" ? folders.find((f) => f.id === intelScopeFolderId)?.name || "Folder" : "Global Workspace"} • Depth {intelGraphDepth}
                                                                                                                                                          </div>
                                                                                                                                                          <div className="h-60 w-full rounded-xl overflow-hidden border border-border">
                                                                                                                                                            <KnowledgeGraph
                                                                                                                                                              mode={intelScopeFolderId !== "all" ? "folder" : "global"}
                                                                                                                                                              folderId={intelScopeFolderId !== "all" ? intelScopeFolderId : undefined}
                                                                                                                                                              depth={intelGraphDepth}
                                                                                                                                                              showControls={false}
                                                                                                                                                            />
                                                                                                                                                          </div>
                                                                                                                                                        </div>
                                                                                                                                                        ) : intelType === "tags" ? (
                                                                                                                                                        <div className="space-y-3 p-2">
                                                                                                                                                          <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                                                                                                                                            <span>Tag Cloud ({liveIntelTags.length} tags shown)</span>
                                                                                                                                                            <span className="text-3xs">* Multi-tag items counted per tag</span>
                                                                                                                                                          </div>
                                                                                                                                                          {liveIntelTags.length === 0 ? (
                                                                                                                                                            <div className="p-8 text-center text-xs text-muted-foreground">
                                                                                                                                                              No tags match the selected criteria.
                                                                                                                                                            </div>
                                                                                                                                                          ) : (
                                                                                                                                                            <div className="flex flex-wrap gap-1.5 max-h-52 overflow-y-auto p-1">
                                                                                                                                                              {liveIntelTags.map((t, idx) => (
                      <p className="text-3xs text-muted-foreground">
                        Weighted tag pills ({intelTagItems.length} tags shown). Multi-tagged bookmarks count toward each tag.
                      </p>
                      <div className="flex flex-wrap gap-1.5 p-3 rounded-xl border border-border/60 bg-secondary/15">
                        {intelTagItems.length === 0 ? (
                          <span className="text-xs text-muted-foreground">No tags match the selected filters.</span>
                        ) : (
                          intelTagItems.map((t) => (
                            <span
                              key={t.tag}
                              className="px-2.5 py-1 rounded-full text-xs font-mono font-medium border border-border flex items-center gap-1.5 transition-colors"
                              style={{
                                backgroundColor: idx % 2 === 0 ? `${color}18` : undefined,
                                borderColor: idx % 2 === 0 ? `${color}40` : undefined,
                                color: idx % 2 === 0 ? color : undefined,
                              }}
                              key={t.name}
                              className="px-2.5 py-1 rounded-md text-xs font-mono bg-card border border-border/70 flex items-center gap-1.5"
                            >
                              <span>#{t.tag}</span>
                              <span className="text-3xs opacity-75 font-bold font-mono">({t.count})</span>
                              <span>#{t.name}</span>
                              <span className="text-3xs text-muted-foreground">({t.count})</span>
                            </span>
                          ))}
                        </div>
                                                                                                                                                              )}
                                                                                                                                                              ))
                        )}
                                                                                                                                                            </div>
                    </div>
                                                                                                                                                        ) : intelType === "engagement" ? (
                                                                                                                                                        <div className="space-y-3 p-2">
                                                                                                                                                          <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                                                                                                                                            <span>Engagement Spectrum ({filteredIntelBookmarks.length} sites)</span>
                                                                                                                                                            <span>Visit Volume Tiers</span>
                                                                                                                                                          </div>
                                                                                                                                                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                                                                                                                                            {liveIntelEngagement.map((tier) => (
                                                                                                                                                              <div
                                                                                                                                                                key={tier.key}
                                                                                                                                                                className="p-2.5 rounded-xl border border-border bg-card flex flex-col justify-between"
                                                                                                                                                              >
                                                                                                                                                                <span className="text-3xs text-muted-foreground font-medium truncate block">
                                                                                                                                                                  {tier.label}
                  )}

                                                                                                                                                                  {intelType === "engagement" && (
                                                                                                                                                                    <div className="space-y-3">
                                                                                                                                                                      <p className="text-2xs text-muted-foreground">
                                                                                                                                                                        Active bookmarks segmented into four non-overlapping visit frequency tiers:
                                                                                                                                                                      </p>
                                                                                                                                                                      <div className="grid grid-cols-2 gap-2.5">
                                                                                                                                                                        {ENGAGEMENT_TIERS.map((tier) => (
                                                                                                                                                                          <div key={tier.key} className={`p-3 rounded-xl border ${tier.bg} text-center`}>
                                                                                                                                                                            <span className={`text-xs font-mono font-bold block ${tier.color}`}>{tier.label}</span>
                                                                                                                                                                            <span className="text-2xl font-bold font-mono text-foreground block my-1">
                                                                                                                                                                              {intelEngagementCounts[tier.key]}
                                                                                                                                                                            </span>
                                                                                                                                                                            <div className="flex items-baseline justify-between mt-1.5">
                                                                                                                                                                              <span className="text-base font-bold font-mono text-foreground">{tier.count}</span>
                                                                                                                                                                              <span className="text-3xs font-mono text-muted-foreground">{tier.pct}%</span>
                                                                                                                                                                            </div>
                                                                                                                                                                            <div className="w-full h-1 rounded-full bg-secondary overflow-hidden mt-1.5">
                                                                                                                                                                              <div
                                                                                                                                                                                className="h-full rounded-full"
                                                                                                                                                                                style={{ width: `${tier.pct}%`, backgroundColor: tier.color }}
                                                                                                                                                                              />
                                                                                                                                                                            </div>
                                                                                                                                                                            <span className="text-3xs text-muted-foreground">sites</span>
                                                                                                                                                                          </div>
                                                                                                                                                                        ))}
                                                                                                                                                                      </div>
                                                                                                                                                                    </div>
                                                                                                                                                                  ) : intelType === "heatmap" ? (
                                                                                                                                                                  <div className="w-full space-y-2 p-1">
                                                                                                                                                                    <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                                                                                                                                                      <span>365-Day Ingestion Momentum ({filteredIntelBookmarks.length} sites)</span>
                                                                                                                                                                      <span>Daily Activity Heatmap</span>
                                                                                                                                                                    </div>
                                                                                                                                                                    <div className="w-full rounded-lg border border-border bg-card/60 p-2 overflow-x-auto">
                                                                                                                                                                      <ActivityHeatmap365 bookmarks={filteredIntelBookmarks} bare={true} />
                                                                                                                                                                    </div>
                                                                                                                                                                  </div>
                                                                                                                                                                  ) : (
                                                                                                                                                                  <div className="space-y-2 p-2">
                                                                                                                                                                    <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                                                                                                                                                                      <span>Favicon Wall Matrix ({liveIntelWall.length} sites)</span>
                                                                                                                                                                      <span className="capitalize">{intelWallDensity} • {intelWallSort}</span>
                                                                                                                                                                    </div>
                                                                                                                                                                    <div
                                                                                                                                                                      className={`grid gap-1.5 max-h-56 overflow-y-auto p-1 ${intelWallDensity === "compact"
                                                                                                                                                                          ? "grid-cols-6 sm:grid-cols-10"
                                                                                                                                                                          : intelWallDensity === "cozy"
                                                                                                                                                                            ? "grid-cols-4 sm:grid-cols-6"
                                                                                                                                                                            : "grid-cols-5 sm:grid-cols-8"
                                                                                                                                                                        }`}
                                                                                                                                                                    >
                                                                                                                                                                      {liveIntelWall.map((bm) => (
                  )}

                                                                                                                                                                      {intelType === "wall" && (
                                                                                                                                                                        <div
                                                                                                                                                                          className={`grid gap-1.5 p-2 rounded-xl border border-border/60 bg-secondary/15 max-h-[340px] overflow-y-auto ${intelWallDensity === "compact"
                                                                                                                                                                              ? "grid-cols-8 sm:grid-cols-10"
                                                                                                                                                                              : intelWallDensity === "cozy"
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
                                                                                                                                                                                className="p-1.5 rounded-lg border border-border bg-card flex flex-col items-center justify-center gap-1 group hover:border-primary transition-colors"
                                                                                                                                                                                title={`${bm.title} (${bm.domain})`}
                                                                                                                                                                                className="p-1.5 rounded-lg bg-card border border-border flex flex-col items-center justify-center gap-1"
                                                                                                                                                                                title={`${bm.title} (${bm.visitCount || 0} visits)`}
                                                                                                                                                                              >
                                                                                                                                                                                <BookmarkIcon
                                                                                                                                                                                  src={bm.iconUrl}
                                                                                                                                                                                  alt={bm.title}
                                                                                                                                                                                  domain={bm.domain}
                                                                                                                                                                                  className={
                                                                                                                                                                                    intelWallDensity === "cozy"
                                                                                                                                                                                      ? "h-6 w-6 object-contain"
                                                                                                                                                                                      : "h-4 w-4 object-contain"
                                                                                                                                                                                  }
                                                                                                                                                                                  className={intelWallDensity === "cozy" ? "h-6 w-6 object-contain" : "h-4 w-4 object-contain"}
                                                                                                                                                                                />
                                                                                                                                                                                <span className="text-3xs font-mono text-muted-foreground truncate w-full text-center">
                                                                                                                                                                                  {bm.domain?.split(".")[0] || "site"}
                                                                                                                                                                                </span>
                                                                                                                                                                              </div>
                                                                                                                                                                            ))}
                                                                                                                                                                        </div>
                                                                                                                                                                      ))
                      )}
                                                                                                                                                                    </div>
                  )}

                                                                                                                                                                    {intelType === "graph" && (
                                                                                                                                                                      <div className="w-full h-[340px] rounded-xl overflow-hidden border border-border">
                                                                                                                                                                        <KnowledgeGraph
                                                                                                                                                                          mode={intelScopeFolderId !== "all" ? "folder" : "global"}
                                                                                                                                                                          folderId={intelScopeFolderId !== "all" ? intelScopeFolderId : undefined}
                                                                                                                                                                          depth={intelGraphDepth}
                                                                                                                                                                          onlyFavorites={intelOnlyFavorites}
                                                                                                                                                                          onlyAlive={intelOnlyAlive}
                                                                                                                                                                          excludeArchived={intelExcludeArchived}
                                                                                                                                                                          showControls={false}
                                                                                                                                                                        />
                                                                                                                                                                      </div>
                                                                                                                                                                    )}
                                                                                                                                                                  </div>
              )}
                                                                                                                                                              </div>
          </div>
                                                                                                                                                        </div>

                                                                                                                                                        {/* Modal Footer with Destination Selector */}
                                                                                                                                                        {/* FOOTER: Destination Selector & Save */}
                                                                                                                                                        <div className="p-3.5 sm:px-6 border-t border-border bg-secondary/30 flex items-center justify-between gap-3 flex-shrink-0 flex-wrap">
                                                                                                                                                          <div className="flex items-center gap-2 flex-wrap">
                                                                                                                                                            <span className="mk-eyebrow hidden sm:inline">
                                                                                                                                                              Place In:
                                                                                                                                                            </span>
                                                                                                                                                            <span className="mk-eyebrow hidden sm:inline">Place In:</span>
                                                                                                                                                            <select
                                                                                                                                                              value={targetDestination.startsWith("folder:") ? "folder" : targetDestination}
                                                                                                                                                              onChange={(e) => {
                                                                                                                                                                if (e.target.value === "folder") {
                                                                                                                                                                  setTargetDestination(`folder:${folders[0]?.id || ""}`);
                                                                                                                                                                } else {
                                                                                                                                                                  setTargetDestination(e.target.value);
                                                                                                                                                                }
                                                                                                                                                                if (e.target.value === "folder") setTargetDestination(`folder:${folders[0]?.id || ""}`);
                                                                                                                                                                else setTargetDestination(e.target.value);
                                                                                                                                                              }}
                                                                                                                                                              className="h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground cursor-pointer shadow-surface"
                                                                                                                                                            >
                                                                                                                                                              <option value="home">Dashboard Home</option>
                                                                                                                                                              <option value="visuals">Visuals Studio Page</option>
                                                                                                                                                              <option value="universal_folders">All Folders (Universal Sync)</option>
                                                                                                                                                              <option value="folder">Custom Tab (Folder Collection)...</option>
                                                                                                                                                            </select>

                                                                                                                                                            {targetDestination.startsWith("folder:") && (
                                                                                                                                                              <div className="w-52">
                                                                                                                                                                <UniversalFolderSelect
                                                                                                                                                                  folders={folders}
                                                                                                                                                                  value={targetDestination.replace("folder:", "")}
                                                                                                                                                                  onChange={(id) => setTargetDestination(`folder:${id || ""}`)}
                                                                                                                                                                  allowRoot={false}
                                                                                                                                                                  placeholder="Select target folder..."
                                                                                                                                                                />
                                                                                                                                                              </div>
                                                                                                                                                            )}

                                                                                                                                                            {/* Target Tab Selector / Custom Tab Option */}
                                                                                                                                                            {(targetDestination === "universal_folders" || targetDestination.startsWith("folder:")) && (
                                                                                                                                                              <div className="flex items-center gap-1.5 bg-background/80 px-2 py-1 rounded-lg border border-border">
                                                                                                                                                                <span className="text-2xs text-muted-foreground font-semibold">Tab:</span>
                                                                                                                                                                <select
                                                                                                                                                                  value={targetTabMode === "custom_new" ? "__NEW_CUSTOM_TAB__" : selectedTargetTabId}
                                                                                                                                                                  onChange={(e) => {
                                                                                                                                                                    if (e.target.value === "__NEW_CUSTOM_TAB__") {
                                                                                                                                                                      setTargetTabMode("custom_new");
                                                                                                                                                                    } else {
                                                                                                                                                                      setTargetTabMode("existing");
                                                                                                                                                                      setSelectedTargetTabId(e.target.value);
                                                                                                                                                                    }
                                                                                                                                                                  }}
                                                                                                                                                                  className="h-6 px-1.5 rounded border border-border/60 bg-secondary/50 text-foreground text-xs cursor-pointer font-medium"
                                                                                                                                                                >
                                                                                                                                                                  {availableDestinationTabs.map((t: any) => (
                                                                                                                                                                    <option key={t.id} value={t.id}>
                                                                                                                                                                      {t.label || t.id}
                                                                                                                                                                    </option>
                                                                                                                                                                  ))}
                                                                                                                                                                  <option value="__NEW_CUSTOM_TAB__">+ Create Custom Tab</option>
                                                                                                                                                                </select>

                                                                                                                                                                {targetTabMode === "custom_new" && (
                                                                                                                                                                  <input
                                                                                                                                                                    type="text"
                                                                                                                                                                    value={customTabName}
                                                                                                                                                                    onChange={(e) => setCustomTabName(e.target.value)}
                                                                                                                                                                    placeholder="New Tab Name..."
                                                                                                                                                                    className="h-6 w-32 px-2 text-xs rounded border border-primary/50 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                                                                                                                                                                    autoFocus
                                                                                                                                                                  />
                                                                                                                                                                )}
                                                                                                                                                              </div>
                                                                                                                                                            )}
                                                                                                                                                          </div>

                                                                                                                                                          <div className="flex items-center gap-2">
                                                                                                                                                            <Button
                                                                                                                                                              type="button"
                                                                                                                                                              variant="ghost"
                                                                                                                                                              size="sm"
                                                                                                                                                              onClick={() => onOpenChange(false)}
                                                                                                                                                              className="text-xs cursor-pointer"
                                                                                                                                                            >
                                                                                                                                                              <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="text-xs cursor-pointer">
                                                                                                                                                                Cancel
                                                                                                                                                              </Button>

                                                                                                                                                              <Button
                                                                                                                                                                type="button"
                                                                                                                                                                size="sm"
                                                                                                                                                                disabled={!activeValidation.valid}
                                                                                                                                                                onClick={handleSave}
                                                                                                                                                                className="text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 cursor-pointer gap-1.5 shadow-surface"
                                                                                                                                                                className="text-xs bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground font-semibold px-4 cursor-pointer gap-1.5 shadow-surface"
                                                                                                                                                              >
                                                                                                                                                                <Check className="h-3.5 w-3.5" />
                                                                                                                                                                <span>Save &amp; Place Visual</span>
                                                                                                                                                              </Button>
                                                                                                                                                          </div>
                                                                                                                                                        </div>
                                                                                                                                                      </DialogContent>
    </Dialog>
                                                                                                                                                );
}
