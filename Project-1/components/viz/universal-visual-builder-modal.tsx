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
  BarChart3,
  Activity,
  Layers,
  Check,
  Eye,
  Sliders,
  Filter,
  AlertCircle,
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
import { BuilderPresetStrip } from "./builder-preset-strip";
import type { VizConfig, VizChartType, VizDimension, VizMeasure, VizSplitByDimension } from "@/lib/viz";
import {
  computePlotData,
  OBSERVABLE_PLOT_VARIATIONS,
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
  const [activeTab, setActiveTab] = React.useState<VisualCategory>(() => initialConfig?.category || "chart");

  // Common Header State
  const [title, setTitle] = React.useState(initialConfig?.title || "Top Domains by Visits");
  const [icon, setIcon] = React.useState(initialConfig?.icon || "bar-chart-3");
  const [color, setColor] = React.useState(initialConfig?.color || "#2f5fb3");
  const [colSpan, setColSpan] = React.useState<WidgetColSpan>(initialConfig?.colSpan || 6);
  const [rowSpan, setRowSpan] = React.useState<1 | 2>(initialConfig?.rowSpan || 1);
  const [showAppearanceSettings, setShowAppearanceSettings] = React.useState(false);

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
    defaultVerticalWidth: 740,
    defaultHorizontalWidth: 1120,
    defaultVerticalHeight: 700,
    defaultHorizontalHeight: 680,
    minWidth: 540,
    minHeight: 460,
  });

  // Destination state
  const resolveInitialDestination = React.useCallback((): string => {
    if (destinationType === "folder" && currentFolderId) return `folder:${currentFolderId}`;
    if (destinationType === "universal_folders") return "universal_folders";
    if (destinationType === "visuals") return "visuals";
    if (destinationType === "home") return "home";
    const lower = (destinationName || "").toLowerCase();
    if (lower.includes("visual")) return "visuals";
    if (lower.includes("folder") && currentFolderId) return `folder:${currentFolderId}`;
    return "home";
  }, [destinationType, currentFolderId, destinationName]);

  const [targetDestination, setTargetDestination] = React.useState<string>(resolveInitialDestination);
  const [selectedTargetTabId, setSelectedTargetTabId] = React.useState<string>("tab_default");
  const [targetTabMode, setTargetTabMode] = React.useState<"existing" | "custom_new">("existing");
  const [customTabName, setCustomTabName] = React.useState<string>("");

  React.useEffect(() => {
    if (open) setTargetDestination(resolveInitialDestination());
  }, [open, resolveInitialDestination]);

  const availableDestinationTabs = React.useMemo(() => {
    if (typeof window === "undefined") return [{ id: "tab_default", label: "Overview" }];
    try {
      const storageKey = targetDestination.startsWith("folder:")
        ? `markly_folder_tabs_${targetDestination.replace("folder:", "")}`
        : "markly_universal_folder_tabs";
      const raw = localStorage.getItem(storageKey) || localStorage.getItem("markly_universal_folder_tabs");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ id: "tab_default", label: "Overview" }];
  }, [targetDestination]);

  // Preset Selection Tracking per tab
  const [t1PresetId, setT1PresetId] = React.useState<string | null>("quick_access");
  const [t2PresetId, setT2PresetId] = React.useState<string | null>("tag_popularity");
  const [t3PresetId, setT3PresetId] = React.useState<string | null>("top_domains_visits");
  const [t4PresetId, setT4PresetId] = React.useState<string | null>("active_topic_cloud");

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
  // T2: OBSERVABLEHQ PLOT STATE (7 curated types)
  // -------------------------------------------------------------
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

  const [filterFolderId, setFilterFolderId] = React.useState<string | "all">("all");
  const [filterMinVisits, setFilterMinVisits] = React.useState<number>(0);
  const [filterOnlyFavorites, setFilterOnlyFavorites] = React.useState<boolean>(false);
  const [filterOnlyAlive, setFilterOnlyAlive] = React.useState<boolean>(false);
  const [filterExcludeArchived, setFilterExcludeArchived] = React.useState<boolean>(true);
  const [filterProtocol, setFilterProtocol] = React.useState<"all" | "https" | "http">("all");

  // -------------------------------------------------------------
  // T3: CLASSIC CHARTS STATE (8 curated types)
  // -------------------------------------------------------------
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

  const [chartFilterFolderId, setChartFilterFolderId] = React.useState<string | "all">("all");
  const [chartFilterIncludeSubfolders, setChartFilterIncludeSubfolders] = React.useState<boolean>(true);
  const [chartFilterFavorite, setChartFilterFavorite] = React.useState<"all" | "favorites_only">("all");
  const [chartFilterStatus, setChartFilterStatus] = React.useState<"all" | "alive" | "dead" | "pending">("all");
  const [chartFilterDateRange, setChartFilterDateRange] = React.useState<"all" | "24h" | "7d" | "30d" | "90d" | "1y">("all");
  const [chartFilterSearch, setChartFilterSearch] = React.useState<string>("");
  const [chartFilterExcludeArchived, setChartFilterExcludeArchived] = React.useState<boolean>(true);

  // -------------------------------------------------------------
  // T4: INTELLIGENCE SYSTEMS STATE (4 curated systems)
  // -------------------------------------------------------------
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

  // Extract unique tags
  const uniqueTags = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const bm of bookmarks) {
      for (const t of bm.tags || []) {
        const name = typeof t === "string" ? t : t.name;
        map.set(name, (map.get(name) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [bookmarks]);

  // -------------------------------------------------------------
  // PRESET APPLICATION HANDLERS (COMPLETE RESET OF STALE SETTINGS)
  // -------------------------------------------------------------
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
    setChartSortBy(preset.sortBy);
    setChartSortDir(preset.sortDirection);
    setChartShowGrid(preset.showGrid);
    setChartShowLegend(preset.showLegend);
    setChartUnitLabel(preset.unitLabel || "");
    setChartValuePrefix("");
    setChartValueSuffix("");
    setChartFilterFolderId("all");
    setChartFilterIncludeSubfolders(true);
    setChartFilterFavorite("all");
    setChartFilterStatus("all");
    setChartFilterDateRange("all");
    setChartFilterSearch("");
    setChartFilterExcludeArchived(true);
    setTitle(preset.label);
  }, []);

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
  }, []);

  // Hydrate initialConfig when editing an existing visual
  React.useEffect(() => {
    if (!initialConfig) return;
    setActiveTab(initialConfig.category || "chart");
    setTitle(initialConfig.title || "Custom Visual");
    if (initialConfig.icon) setIcon(initialConfig.icon);
    if (initialConfig.color) setColor(initialConfig.color);
    if (initialConfig.colSpan) setColSpan(initialConfig.colSpan);
    if (initialConfig.rowSpan) setRowSpan(initialConfig.rowSpan);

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
      if (cc.limit) setChartLimit(cc.limit);
      if (cc.otherBucket !== undefined) setChartOtherBucket(cc.otherBucket);
      if (cc.displayOptions) {
        setChartShowGrid(cc.displayOptions.showGrid ?? true);
        setChartShowLegend(cc.displayOptions.showLegend ?? false);
        setChartUnitLabel(cc.displayOptions.unitLabel || "");
        setChartValuePrefix(cc.displayOptions.valuePrefix || "");
        setChartValueSuffix(cc.displayOptions.valueSuffix || "");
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
    }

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
  // CAPABILITY METADATA LOOKUPS
  // -------------------------------------------------------------
  const plotMeta = React.useMemo(
    () => CURATED_PLOT_CATALOG.find((p) => p.type === plotType) || CURATED_PLOT_CATALOG[0],
    [plotType]
  );

  const chartMeta = React.useMemo(
    () => CLASSIC_CHART_CATALOG.find((c) => c.type === chartType) || CLASSIC_CHART_CATALOG[0],
    [chartType]
  );

  const handleSelectPlotType = (newType: CuratedPlotType) => {
    setT2PresetId(null);
    setPlotType(newType);
    const meta = CURATED_PLOT_CATALOG.find((p) => p.type === newType);
    if (!meta) return;

    if (meta.requiresTemporal) {
      if (!T2_TIME_DIMENSIONS.includes(plotDimension)) setPlotDimension("month");
      setPlotSortOrder("chrono");
      setPlotLimit("all");
    } else {
      if (plotSortOrder === "chrono") setPlotSortOrder("desc");
      if (plotLimit === "all") setPlotLimit(12);
    }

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

  const handleSelectChartType = (newType: VizChartType) => {
    setT3PresetId(null);
    setChartType(newType);
    const meta = CLASSIC_CHART_CATALOG.find((c) => c.type === newType);
    if (!meta) return;

    if (meta.requiresTimeDimension) {
      if (!T3_TIME_DIMENSIONS.includes(chartDimension)) setChartDimension("created_month");
      setChartSortBy("dimension");
      setChartSortDir("asc");
      setChartOtherBucket(false);
    } else {
      setChartSortBy("measure");
      setChartSortDir("desc");
    }

    if (!meta.allowsTagDimension && chartDimension === "tag") {
      setChartDimension("status");
    }

    if (meta.requiresBreakdown) {
      if (chartSplitBy === "none" || chartSplitBy === (chartDimension as string)) {
        const fallbackSplit = T3_SPLIT_DIMENSIONS.find((s) => s.id !== (chartDimension as string))?.id || "status";
        setChartSplitBy(fallbackSplit);
      }
      setChartShowLegend(true);
    } else {
      setChartSplitBy("none");
    }

    if (!meta.supportsOtherBucket) setChartOtherBucket(false);
    setChartShowLegend(meta.supportsLegend);
    setChartShowGrid(meta.supportsGrid);
  };

  // -------------------------------------------------------------
  // VALIDATION (SHARED BETWEEN PREVIEW & SAVE BUTTON)
  // -------------------------------------------------------------
  const activeValidation = React.useMemo(() => {
    if (activeTab === "sites") {
      return validateT1Config({ source: siteSource, folderId: selectedFolderId, tag: selectedTag });
    }
    if (activeTab === "plot") {
      return validateT2Config({
        type: plotType,
        dimension: plotDimension,
        measure: plotMeasure,
        group: plotGroup,
        transform: plotTransform,
      });
    }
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
  ]);

  const previewChartConfig: VizConfig = React.useMemo(() => {
    const filters: any = {};
    if (chartFilterFolderId !== "all") {
      filters.folderId = chartFilterFolderId;
      filters.includeSubfolders = chartFilterIncludeSubfolders;
    }
    if (chartFilterFavorite === "favorites_only") filters.favorite = true;
    if (chartFilterStatus !== "all") filters.status = [chartFilterStatus];
    if (chartFilterDateRange !== "all") {
      const now = Date.now();
      const daysMap = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "1y": 365 };
      filters.dateRangeField = "created";
      filters.dateAfter = now - daysMap[chartFilterDateRange] * 24 * 60 * 60 * 1000;
    }
    if (chartFilterSearch.trim()) filters.searchQuery = chartFilterSearch.trim();
    filters.includeArchived = !chartFilterExcludeArchived;

    return {
      version: 1,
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
    chartType,
    chartDimension,
    chartSplitBy,
    chartMeasure,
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

  const filteredIntelBookmarks = React.useMemo(() => {
    return filterIntelBookmarks(bookmarks, folders, {
      folderId: intelScopeFolderId,
      onlyFavorites: intelOnlyFavorites,
      onlyAlive: intelOnlyAlive,
      excludeArchived: intelExcludeArchived,
    });
  }, [bookmarks, folders, intelScopeFolderId, intelOnlyFavorites, intelOnlyAlive, intelExcludeArchived]);

  const intelTagItems = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const bm of filteredIntelBookmarks) {
      for (const t of bm.tags || []) {
        const name = typeof t === "string" ? t : t.name;
        counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
    let items = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .filter((t) => t.count >= intelMinTagCount);
    if (intelTagSort === "count") items.sort((a, b) => b.count - a.count);
    else items.sort((a, b) => a.name.localeCompare(b.name));
    return items.slice(0, intelTagLimit);
  }, [filteredIntelBookmarks, intelMinTagCount, intelTagSort, intelTagLimit]);

  const intelEngagementCounts = React.useMemo(() => {
    const counts = { frequent: 0, active: 0, occasional: 0, dormant: 0 };
    for (const bm of filteredIntelBookmarks) {
      const v = bm.visitCount || 0;
      if (v >= 21) counts.frequent++;
      else if (v >= 6) counts.active++;
      else if (v >= 1) counts.occasional++;
      else counts.dormant++;
    }
    return counts;
  }, [filteredIntelBookmarks]);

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
          } catch {}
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
      builtConfig.chartConfig = {
        ...previewChartConfig,
        id: finalId,
        title: title.trim() || "Classic Chart",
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

  const handlePlaceStudioUnit = (studioId: string, studioTitle: string, category: VisualCategory, studioIcon: string, studioColor: string) => {
    dispatchToDestination({
      id: studioId,
      title: studioTitle,
      category,
      colSpan: 12,
      rowSpan: 2,
      icon: studioIcon,
      color: studioColor,
    });
    try {
      const stored = localStorage.getItem("markly_hidden_visual_studio_units");
      if (stored) {
        const filtered = JSON.parse(stored).filter((id: string) => id !== studioId);
        localStorage.setItem("markly_hidden_visual_studio_units", JSON.stringify(filtered));
        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: studioId } }));
      }
    } catch {}
    onOpenChange(false);
  };

  const activeCategoryLabel = React.useMemo(() => {
    if (activeTab === "sites") return T1_DISPLAY_LAYOUTS.find((l) => l.id === siteViewMode)?.label || "Sites";
    if (activeTab === "plot") return plotMeta.label;
    if (activeTab === "chart") return chartMeta.label;
    return CURATED_INTEL_CATALOG.find((i) => i.id === intelType)?.label || "Intelligence";
  }, [activeTab, siteViewMode, plotMeta, chartMeta, intelType]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={modalStyle}
        className="relative flex flex-col p-0 overflow-hidden bg-card border-border shadow-overlay rounded-xl max-w-[98vw] max-h-[96vh]"
      >
        <ModalResizeHandles onStartResize={startResize} />

        {/* HEADER */}
        <DialogHeader className="p-4 sm:px-6 border-b border-border bg-secondary/30 flex-shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className="flex items-center gap-1.5 p-1 rounded-xl bg-background border shadow-surface transition-colors"
                style={{ borderColor: `${color}60` }}
              >
                <UniversalIconPicker icon={icon} color={color} onChange={setIcon} />
                <UniversalColorPicker color={color} onChange={setColor} />
              </div>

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

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAppearanceSettings((v) => !v)}
                className={`h-7 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                  showAppearanceSettings
                    ? "bg-secondary text-foreground border-border font-semibold"
                    : "border-border/60 hover:bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sliders className="h-3 w-3" />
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

          {showAppearanceSettings && (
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
                    className={`px-2 py-0.5 rounded text-2xs font-mono font-semibold cursor-pointer transition-colors ${
                      colSpan === s.val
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
                  className={`px-2 py-0.5 rounded text-2xs font-medium cursor-pointer transition-colors ${
                    rowSpan === 2
                      ? "bg-primary text-primary-foreground font-bold shadow-surface"
                      : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {rowSpan === 2 ? "2x Tall (Bento)" : "1x Standard"}
                </button>
              </div>
            </div>
          )}

          {/* Master Category Tabs (T1-T4) */}
          <div className="flex items-center gap-2 pt-3 border-t border-border/40 mt-3 text-xs overflow-x-auto">
            {[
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
                  onClick={() => setActiveTab(cat.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left cursor-pointer transition-colors shrink-0 ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                      : "bg-card text-muted-foreground border-border hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <span
                    className={`text-3xs font-mono font-semibold px-1.5 py-0.5 rounded border tracking-wider shrink-0 ${
                      isSelected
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

        {/* BODY: Left Scrollable Controls & Right Live Interactive Preview */}
        <div
          className={`flex-1 min-h-0 p-4 sm:p-5 ${
            modalFormat === "vertical"
              ? "flex flex-col gap-5 overflow-y-auto"
              : "grid grid-cols-1 md:grid-cols-12 gap-5 overflow-hidden"
          }`}
        >
          {/* LEFT PANE */}
          <div
            className={`${
              modalFormat === "vertical"
                ? "w-full space-y-4"
                : "md:col-span-5 h-full overflow-y-auto pr-2 space-y-4 mk-scroll"
            }`}
          >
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

            {/* T1: SITES REFERENCE BOX */}
            {activeTab === "sites" && (
              <div className="space-y-4 mk-fade-in">
                <div className="flex items-center justify-between pb-1 border-b border-border/50">
                  <span className="mk-eyebrow">Sites Reference Box</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePlaceStudioUnit("studio_sites_matrix", "Sites Matrix Reference Studio", "sites_studio", "compass", "#4c7a63")}
                    className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                  >
                    Add Full Studio to Destination
                  </Button>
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

                  {siteSource === "folder" && (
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
                          onChange={(e) => {
                            setT1PresetId(null);
                            setSiteIncludeSubfolders(e.target.checked);
                          }}
                          className="rounded border-border accent-primary h-3.5 w-3.5"
                        />
                        <span>Include bookmarks from subfolders</span>
                      </label>
                    </div>
                  )}

                  {siteSource === "tag" && (
                    <div className="pt-1">
                      <select
                        value={selectedTag}
                        onChange={(e) => {
                          setT1PresetId(null);
                          setSelectedTag(e.target.value);
                        }}
                        className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
                      >
                        <option value="">Select a target tag (required)...</option>
                        {uniqueTags.map((t) => (
                          <option key={t} value={t}>
                            #{t}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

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
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          siteViewMode === l.id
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

                <div className="space-y-2 p-3 rounded-xl border border-border/60 bg-secondary/10">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">
                    3. Sorting
                  </span>
                  <select
                    value={siteSortBy}
                    onChange={(e) => {
                      setT1PresetId(null);
                      setSiteSortBy(e.target.value as T1SiteSort);
                    }}
                    className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
                  >
                    {T1_SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* T2: OBSERVABLEHQ PLOTS */}
            {activeTab === "plot" && (
              <div className="space-y-4 mk-fade-in">
                <div className="flex items-center justify-between pb-1 border-b border-border/50">
                  <span className="mk-eyebrow">ObservableHQ Plots (7 Curated Types)</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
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
                    Add Full Studio to Destination
                  </Button>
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

                <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
                  <div className="space-y-1">
                    <label className="text-2xs font-semibold text-foreground block">Plot Type</label>
                    <select
                      value={plotType}
                      onChange={(e) => handleSelectPlotType(e.target.value as CuratedPlotType)}
                      className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
                    >
                      {CURATED_PLOT_CATALOG.map((p) => (
                        <option key={p.type} value={p.type}>
                          {p.label} — {p.purpose}
                        </option>
                      ))}
                    </select>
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

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-2xs font-medium text-foreground block">Transform</label>
                      <select
                        value={plotTransform}
                        onChange={(e) => {
                          setT2PresetId(null);
                          setPlotTransform(e.target.value as PlotTransform);
                        }}
                        className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                      >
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

                    <div className="space-y-1">
                      <label className="text-2xs font-medium text-foreground block">Sort Order</label>
                      <select
                        value={plotSortOrder}
                        onChange={(e) => {
                          setT2PresetId(null);
                          setPlotSortOrder(e.target.value as PlotSortOrder);
                        }}
                        className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                      >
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

                  {plotTransform === "log" && (
                    <p className="text-3xs text-muted-foreground">
                      Logarithmic scale applies log10(value + 1), safely handling 0 values while compressing large outliers.
                    </p>
                  )}
                </div>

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
                        onChange={(e) => {
                          setT2PresetId(null);
                          setFilterOnlyFavorites(e.target.checked);
                        }}
                        className="accent-primary h-3.5 w-3.5"
                      />
                      <span>Favorites Only</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filterOnlyAlive}
                        onChange={(e) => {
                          setT2PresetId(null);
                          setFilterOnlyAlive(e.target.checked);
                        }}
                        className="accent-primary h-3.5 w-3.5"
                      />
                      <span>Alive Only</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filterExcludeArchived}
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

                <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">
                    Appearance
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={plotColorScheme}
                      onChange={(e) => {
                        setT2PresetId(null);
                        setPlotColorScheme(e.target.value);
                      }}
                      className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                    >
                      <option value="tableau10">Tableau 10</option>
                      <option value="category10">Category 10</option>
                      <option value="paired">Paired</option>
                      <option value="set2">Pastel Set 2</option>
                      <option value="viridis">Viridis</option>
                    </select>

                    {plotMeta.supportsCurve && (
                      <select
                        value={plotCurve}
                        onChange={(e) => {
                          setT2PresetId(null);
                          setPlotCurve(e.target.value as ObservableCurveType);
                        }}
                        className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                      >
                        <option value="natural">Curve: Natural</option>
                        <option value="monotone-x">Curve: Monotone</option>
                        <option value="linear">Curve: Linear</option>
                        <option value="step">Curve: Step</option>
                      </select>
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

            {/* T3: CLASSIC CHARTS */}
            {activeTab === "chart" && (
              <div className="space-y-4 mk-fade-in">
                <div className="flex items-center justify-between pb-1 border-b border-border/50">
                  <span className="mk-eyebrow">Classic Charts (8 Formats)</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handlePlaceStudioUnit("studio_classic_charts", "Classic Charts Analytics Studio (8 Formats)", "chart_studio", "bar-chart-3", "#2f5fb3")
                    }
                    className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                  >
                    Add Full Studio to Destination
                  </Button>
                </div>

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
                          {T3_ALL_DIMENSIONS.filter((d) => {
                            if (chartMeta.requiresTimeDimension) return T3_TIME_DIMENSIONS.includes(d.id);
                            if (!chartMeta.allowsTagDimension && d.id === "tag") return false;
                            return true;
                          }).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className={`space-y-1 ${!chartMeta.supportsDimension ? "sm:col-span-2" : ""}`}>
                      <label className="text-2xs font-semibold text-foreground block">Measure</label>
                      <select
                        value={chartMeasure}
                        onChange={(e) => {
                          setT3PresetId(null);
                          setChartMeasure(e.target.value as VizMeasure);
                        }}
                        className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                      >
                        {T3_ALL_MEASURES.filter((m) => !(chartDimension === "domain" && m.id === "distinct_domains")).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {chartDimension === "tag" && chartMeta.allowsTagDimension && (
                    <p className="text-3xs text-muted-foreground flex items-center gap-1">
                      <Info className="h-3 w-3 shrink-0 text-primary" />
                      <span>Bookmarks with multiple tags contribute to each assigned tag category (overlapping totals).</span>
                    </p>
                  )}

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

                  {chartMeta.supportsKpiFormat && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="space-y-1">
                        <label className="text-3xs font-medium text-muted-foreground block">Prefix</label>
                        <input
                          type="text"
                          value={chartValuePrefix}
                          onChange={(e) => {
                            setT3PresetId(null);
                            setChartValuePrefix(e.target.value);
                          }}
                          placeholder="e.g. $"
                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-3xs font-medium text-muted-foreground block">Suffix</label>
                        <input
                          type="text"
                          value={chartValueSuffix}
                          onChange={(e) => {
                            setT3PresetId(null);
                            setChartValueSuffix(e.target.value);
                          }}
                          placeholder="e.g. +"
                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-3xs font-medium text-muted-foreground block">Unit Label</label>
                        <input
                          type="text"
                          value={chartUnitLabel}
                          onChange={(e) => {
                            setT3PresetId(null);
                            setChartUnitLabel(e.target.value);
                          }}
                          placeholder="e.g. Bookmarks"
                          className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
                        />
                      </div>
                    </div>
                  )}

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
                  )}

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

                <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <Filter className="h-3 w-3" />
                      <span>Filters</span>
                    </div>
                    <span className="text-3xs font-mono text-muted-foreground">Workspace In-Memory Query Engine</span>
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

            {/* T4: INTELLIGENCE SYSTEMS */}
            {activeTab === "intel" && (
              <div className="space-y-4 mk-fade-in">
                <div className="flex items-center justify-between pb-1 border-b border-border/50">
                  <span className="mk-eyebrow">Intelligence Systems (4 Core Engines)</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handlePlaceStudioUnit("studio_intel_systems", "Workspace Intelligence Systems Studio", "intel_studio", "layers", "#7a5f8d")
                    }
                    className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
                  >
                    Add Full Studio to Destination
                  </Button>
                </div>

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

                <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
                  <label className="text-2xs font-semibold text-foreground block">Intelligence System</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {CURATED_INTEL_CATALOG.map((sys) => (
                      <button
                        key={sys.id}
                        type="button"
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
                        <div className="text-xs font-semibold">{sys.label}</div>
                        <div className="text-3xs text-muted-foreground line-clamp-1">{sys.desc}</div>
                      </button>
                    ))}
                  </div>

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
                            className={`flex-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                              intelGraphDepth === d
                                ? "bg-primary text-primary-foreground border-primary font-semibold"
                                : "bg-background border-border text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Depth {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
                  <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <Filter className="h-3 w-3" />
                    <span>Common Filters</span>
                  </div>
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
                        onChange={(e) => {
                          setT4PresetId(null);
                          setIntelOnlyFavorites(e.target.checked);
                        }}
                        className="accent-primary h-3.5 w-3.5"
                      />
                      <span>Favorites Only</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={intelOnlyAlive}
                        onChange={(e) => {
                          setT4PresetId(null);
                          setIntelOnlyAlive(e.target.checked);
                        }}
                        className="accent-primary h-3.5 w-3.5"
                      />
                      <span>Alive Only</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={intelExcludeArchived}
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

          {/* RIGHT PANE: LIVE INTERACTIVE PREVIEW */}
          <div
            className={`${
              modalFormat === "vertical" ? "w-full min-h-[340px]" : "md:col-span-7 h-full min-h-0"
            } flex flex-col rounded-xl border border-border bg-background p-4 overflow-hidden shadow-inner`}
          >
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5 mb-3 shrink-0 gap-2">
              <div className="flex items-center gap-2 min-w-0">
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
                    ? `${previewSiteItems.length} sites`
                    : activeTab === "plot"
                      ? `${previewPlotData.length} points`
                      : activeTab === "chart"
                        ? `${chartType === "number" ? "KPI" : `Top ${chartLimit}`}`
                        : `${filteredIntelBookmarks.length} sites`}
                </span>
                <span className="text-3xs font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-secondary border border-border/50 hidden sm:inline">
                  {colSpan}/12 • {rowSpan === 2 ? "2x" : "1x"}
                </span>
              </div>
            </div>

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
                      emptyMessage="No sites match this configuration."
                    />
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
                        x: plotType === "stackedBarX" ? "value" : "dimension",
                        y: plotType === "stackedBarX" ? "dimension" : "value",
                        z: plotMeta.requiresGroup && plotGroup !== "none" ? "group" : undefined,
                        height: 300,
                        colorScheme: plotColorScheme,
                        curve: plotCurve,
                        grid: plotShowGrid,
                        tip: plotShowTip,
                        legend: plotShowLegend,
                      }}
                    />
                  </div>
                )
              ) : activeTab === "chart" ? (
                <div className="w-full">
                  <VizChart config={previewChartConfig} bookmarks={bookmarks} folders={folders} height={290} bare={true} />
                </div>
              ) : (
                <div className="w-full h-full">
                  {intelType === "tags" && (
                    <div className="space-y-2">
                      <p className="text-3xs text-muted-foreground">
                        Weighted tag pills ({intelTagItems.length} tags shown). Multi-tagged bookmarks count toward each tag.
                      </p>
                      <div className="flex flex-wrap gap-1.5 p-3 rounded-xl border border-border/60 bg-secondary/15">
                        {intelTagItems.length === 0 ? (
                          <span className="text-xs text-muted-foreground">No tags match the selected filters.</span>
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
                            <span className="text-3xs text-muted-foreground">sites</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {intelType === "wall" && (
                    <div
                      className={`grid gap-1.5 p-2 rounded-xl border border-border/60 bg-secondary/15 max-h-[340px] overflow-y-auto ${
                        intelWallDensity === "compact"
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
                            className="p-1.5 rounded-lg bg-card border border-border flex flex-col items-center justify-center gap-1"
                            title={`${bm.title} (${bm.visitCount || 0} visits)`}
                          >
                            <BookmarkIcon
                              src={bm.iconUrl}
                              alt={bm.title}
                              domain={bm.domain}
                              className={intelWallDensity === "cozy" ? "h-6 w-6 object-contain" : "h-4 w-4 object-contain"}
                            />
                            <span className="text-3xs font-mono text-muted-foreground truncate w-full text-center">
                              {bm.domain?.split(".")[0] || "site"}
                            </span>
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

        {/* FOOTER */}
        <div className="p-3.5 sm:px-6 border-t border-border bg-secondary/30 flex items-center justify-between gap-3 flex-shrink-0 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="mk-eyebrow hidden sm:inline">Place In:</span>
            <select
              value={targetDestination.startsWith("folder:") ? "folder" : targetDestination}
              onChange={(e) => {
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
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="text-xs cursor-pointer">
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!activeValidation.valid}
              onClick={handleSave}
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
