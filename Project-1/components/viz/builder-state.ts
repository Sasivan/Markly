import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import type { VizChartType } from "@/lib/viz";
import {
  CLASSIC_CHART_CATALOG,
  CURATED_INTEL_CATALOG,
  CURATED_PLOT_CATALOG,
  T1_PRESETS,
  T2_GROUP_DIMENSIONS,
  T2_PRESETS,
  T2_TIME_DIMENSIONS,
  T3_PRESETS,
  T3_TIME_DIMENSIONS,
  T4_PRESETS,
  type CuratedIntelType,
  type CuratedPlotType,
  type T1SiteLayout,
  type T1SiteLimit,
  type T1SiteSort,
} from "@/lib/viz/builder-catalog";
import {
  T3_ALL_DIMENSIONS,
  T3_ALL_MEASURES,
  T3_SPLIT_DIMENSIONS,
  visualBuilderCoreSchema,
  type UniversalVisualConfig,
  type VisualBuilderAction,
  type VisualBuilderState,
  type VisualCategory,
} from "./builder-types";

export {
  T3_ALL_DIMENSIONS,
  T3_ALL_MEASURES,
  T3_SPLIT_DIMENSIONS,
  visualBuilderCoreSchema,
  type UniversalVisualConfig,
  type VisualBuilderAction,
  type VisualBuilderState,
  type VisualCategory,
};

export function createInitialBuilderState(
  initialConfig: UniversalVisualConfig | null | undefined,
  initialDestination: string
): VisualBuilderState {
  return {
    activeTab: initialConfig?.category || "chart",
    title: initialConfig?.title || "Top Domains by Visits",
    icon: initialConfig?.icon || "bar-chart-3",
    color: initialConfig?.color || STUDIO_ACCENTS.classicCharts,
    colSpan: initialConfig?.colSpan || 6,
    rowSpan: initialConfig?.rowSpan || 1,
    showAppearanceSettings: false,

    targetDestination: initialDestination,
    selectedTargetTabId: "tab_default",
    targetTabMode: "existing",
    customTabName: "",

    t1PresetId: "quick_access",
    t2PresetId: "tag_popularity",
    t3PresetId: "top_domains_visits",
    t4PresetId: "active_topic_cloud",

    siteSource: "all",
    selectedFolderId: "",
    siteIncludeSubfolders: true,
    selectedTag: "",
    siteLimit: "auto",
    siteViewMode: "grid",
    siteSortBy: "recent",

    plotType: "lollipop",
    plotDimension: "tag",
    plotMeasure: "count",
    plotGroup: "none",
    plotTransform: "raw",
    plotSortOrder: "desc",
    plotLimit: 12,
    plotColorScheme: "tableau10",
    plotCurve: "natural",
    plotShowGrid: true,
    plotShowTip: true,
    plotShowLegend: false,
    filterFolderId: "all",
    filterMinVisits: 0,
    filterOnlyFavorites: false,
    filterOnlyAlive: false,
    filterExcludeArchived: true,
    filterProtocol: "all",

    chartType: "horizontal_bar",
    chartDimension: "domain",
    chartMeasure: "sum_visits",
    chartSplitBy: "none",
    chartSortBy: "measure",
    chartSortDir: "desc",
    chartLimit: 10,
    chartOtherBucket: true,
    chartShowGrid: true,
    chartShowLegend: false,
    chartUnitLabel: "",
    chartValuePrefix: "",
    chartValueSuffix: "",
    chartFilterFolderId: "all",
    chartFilterIncludeSubfolders: true,
    chartFilterFavorite: "all",
    chartFilterStatus: "all",
    chartFilterDateRange: "all",
    chartFilterSearch: "",
    chartFilterExcludeArchived: true,

    intelType: "tags",
    intelScopeFolderId: "all",
    intelGraphDepth: 2,
    intelTagLimit: 30,
    intelMinTagCount: 1,
    intelTagSort: "count",
    intelWallLimit: 48,
    intelWallSort: "visits",
    intelWallDensity: "standard",
    intelOnlyFavorites: false,
    intelOnlyAlive: false,
    intelExcludeArchived: true,
  };
}

export function visualBuilderReducer(
  state: VisualBuilderState,
  action: VisualBuilderAction
): VisualBuilderState {
  switch (action.type) {
    case "PATCH":
      return { ...state, ...action.patch };

    case "APPLY_T1_PRESET": {
      const preset = T1_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      return {
        ...state,
        t1PresetId: preset.id,
        siteSource: preset.config.source,
        siteViewMode: preset.config.viewMode,
        siteLimit: preset.config.limit,
        siteSortBy: preset.config.sortBy,
        siteIncludeSubfolders: preset.config.includeSubfolders ?? true,
        selectedFolderId: preset.config.source !== "folder" ? "" : state.selectedFolderId,
        selectedTag: preset.config.source !== "tag" ? "" : state.selectedTag,
        title: preset.label,
      };
    }

    case "APPLY_T2_PRESET": {
      const preset = T2_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      return {
        ...state,
        t2PresetId: preset.id,
        plotType: preset.type,
        plotDimension: preset.dimension,
        plotMeasure: preset.measure,
        plotGroup: preset.group,
        plotTransform: preset.transform,
        plotSortOrder: preset.sortOrder,
        plotLimit: preset.limit,
        plotColorScheme: preset.colorScheme,
        plotShowLegend: preset.showLegend,
        plotShowGrid: preset.showGrid,
        plotShowTip: preset.showTip,
        plotCurve: "natural",
        filterFolderId: "all",
        filterMinVisits: 0,
        filterOnlyFavorites: false,
        filterOnlyAlive: false,
        filterExcludeArchived: true,
        filterProtocol: "all",
        title: preset.label,
      };
    }

    case "APPLY_T3_PRESET": {
      const preset = T3_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      return {
        ...state,
        t3PresetId: preset.id,
        chartType: preset.chartType,
        chartDimension: preset.dimension,
        chartMeasure: preset.measure,
        chartSplitBy: preset.splitBy || "none",
        chartLimit: preset.limit,
        chartOtherBucket: preset.otherBucket,
        chartSortBy: preset.sortBy,
        chartSortDir: preset.sortDirection,
        chartShowGrid: preset.showGrid,
        chartShowLegend: preset.showLegend,
        chartUnitLabel: preset.unitLabel || "",
        chartValuePrefix: "",
        chartValueSuffix: "",
        chartFilterFolderId: "all",
        chartFilterIncludeSubfolders: true,
        chartFilterFavorite: "all",
        chartFilterStatus: "all",
        chartFilterDateRange: "all",
        chartFilterSearch: "",
        chartFilterExcludeArchived: true,
        title: preset.label,
      };
    }

    case "APPLY_T4_PRESET": {
      const preset = T4_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      return {
        ...state,
        t4PresetId: preset.id,
        intelType: preset.type,
        intelScopeFolderId: preset.folderId,
        intelOnlyFavorites: preset.onlyFavorites,
        intelOnlyAlive: preset.onlyAlive,
        intelExcludeArchived: preset.excludeArchived,
        intelTagLimit: preset.tagLimit,
        intelMinTagCount: preset.minTagCount,
        intelTagSort: preset.tagSort,
        intelWallLimit: preset.wallLimit,
        intelWallSort: preset.wallSort,
        intelWallDensity: preset.wallDensity,
        intelGraphDepth: preset.graphDepth,
        title: preset.label,
      };
    }

    case "SELECT_PLOT_TYPE": {
      const newType = action.plotType;
      const meta = CURATED_PLOT_CATALOG.find((p) => p.type === newType);
      if (!meta) return { ...state, t2PresetId: null, plotType: newType };

      const plotDimension =
        meta.requiresTemporal && !T2_TIME_DIMENSIONS.includes(state.plotDimension)
          ? "month"
          : state.plotDimension;
      const plotSortOrder = meta.requiresTemporal
        ? "chrono"
        : state.plotSortOrder === "chrono"
        ? "desc"
        : state.plotSortOrder;
      const plotLimit = meta.requiresTemporal ? "all" : state.plotLimit === "all" ? 12 : state.plotLimit;
      const plotGroup = meta.requiresGroup
        ? state.plotGroup === "none" || state.plotGroup === plotDimension
          ? T2_GROUP_DIMENSIONS.find((g) => g.id !== plotDimension)?.id || "status"
          : state.plotGroup
        : "none";
      const plotTransform = meta.compatibleTransforms.includes(state.plotTransform)
        ? state.plotTransform
        : "raw";

      return {
        ...state,
        t2PresetId: null,
        plotType: newType,
        plotDimension,
        plotSortOrder,
        plotLimit,
        plotGroup,
        plotShowLegend: meta.defaultShowLegend,
        plotTransform,
      };
    }

    case "SELECT_CHART_TYPE": {
      const newType = action.chartType;
      const meta = CLASSIC_CHART_CATALOG.find((c) => c.type === newType);
      if (!meta) return { ...state, t3PresetId: null, chartType: newType };

      let chartDimension = state.chartDimension;
      if (meta.requiresTimeDimension && !T3_TIME_DIMENSIONS.includes(chartDimension)) {
        chartDimension = "created_month";
      }
      if (!meta.allowsTagDimension && chartDimension === "tag") chartDimension = "status";

      const chartSortBy = meta.requiresTimeDimension ? "dimension" : "measure";
      const chartSortDir = meta.requiresTimeDimension ? "asc" : "desc";
      const chartOtherBucket = meta.requiresTimeDimension
        ? false
        : meta.supportsOtherBucket
        ? state.chartOtherBucket
        : false;
      const chartSplitBy = meta.requiresBreakdown
        ? state.chartSplitBy === "none" || state.chartSplitBy === (chartDimension as string)
          ? T3_SPLIT_DIMENSIONS.find((s) => s.id !== (chartDimension as string))?.id || "status"
          : state.chartSplitBy
        : "none";

      return {
        ...state,
        t3PresetId: null,
        chartType: newType,
        chartDimension,
        chartSortBy,
        chartSortDir,
        chartOtherBucket,
        chartSplitBy,
        chartShowLegend: meta.requiresBreakdown ? true : meta.supportsLegend,
        chartShowGrid: meta.supportsGrid,
      };
    }

    case "HYDRATE_CONFIG": {
      const c = action.config;
      const next: VisualBuilderState = {
        ...state,
        activeTab: c.category || "chart",
        title: c.title || "Custom Visual",
        icon: c.icon ?? state.icon,
        color: c.color ?? state.color,
        colSpan: c.colSpan ?? state.colSpan,
        rowSpan: c.rowSpan ?? state.rowSpan,
      };

      if (c.siteConfig) {
        next.t1PresetId = null;
        next.siteSource = c.siteConfig.source || "all";
        if (c.siteConfig.folderId) next.selectedFolderId = c.siteConfig.folderId;
        next.siteIncludeSubfolders = c.siteConfig.includeSubfolders ?? true;
        if (c.siteConfig.tag) next.selectedTag = c.siteConfig.tag;
        if (c.siteConfig.limit) next.siteLimit = c.siteConfig.limit as T1SiteLimit;
        if (c.siteConfig.viewMode) {
          const vm = c.siteConfig.viewMode;
          next.siteViewMode = (vm === "cards" ? "grid" : vm) as T1SiteLayout;
        }
        if (c.siteConfig.sortBy) {
          const sb = c.siteConfig.sortBy;
          next.siteSortBy = (sb === "title" ? "alpha" : sb) as T1SiteSort;
        }
      }

      if (c.plotConfig) {
        next.t2PresetId = null;
        const validPlot = CURATED_PLOT_CATALOG.some((p) => p.type === c.plotConfig!.type);
        next.plotType = validPlot ? (c.plotConfig.type as CuratedPlotType) : "lollipop";
        if (c.plotConfig.dimension) next.plotDimension = c.plotConfig.dimension;
        if (c.plotConfig.measure) next.plotMeasure = c.plotConfig.measure;
        next.plotGroup = c.plotConfig.group || "none";
        next.plotTransform = c.plotConfig.transform || "raw";
        next.plotSortOrder = c.plotConfig.sortOrder || "desc";
        if (c.plotConfig.limit !== undefined) next.plotLimit = c.plotConfig.limit;
        if (c.plotConfig.colorScheme) next.plotColorScheme = c.plotConfig.colorScheme;
        if (c.plotConfig.curve) next.plotCurve = c.plotConfig.curve;
        if (c.plotConfig.showGrid !== undefined) next.plotShowGrid = c.plotConfig.showGrid;
        if (c.plotConfig.showTip !== undefined) next.plotShowTip = c.plotConfig.showTip;
        if (c.plotConfig.showLegend !== undefined) next.plotShowLegend = c.plotConfig.showLegend;
        if (c.plotConfig.filters) {
          const f = c.plotConfig.filters;
          next.filterFolderId = f.folderId || "all";
          next.filterMinVisits = f.minVisits || 0;
          next.filterOnlyFavorites = Boolean(f.onlyFavorites);
          next.filterOnlyAlive = Boolean(f.onlyAlive);
          next.filterExcludeArchived = f.excludeArchived ?? true;
          next.filterProtocol = f.protocol || "all";
        }
      }

      if (c.chartConfig) {
        next.t3PresetId = null;
        const cc = c.chartConfig;
        next.chartType = (cc.chartType || "bar") as VizChartType;
        next.chartDimension = cc.dimension || "domain";
        next.chartMeasure = cc.measure || "count";
        next.chartSplitBy = cc.splitBy || "none";
        if (cc.sort) {
          next.chartSortBy = cc.sort.by || "measure";
          next.chartSortDir = cc.sort.direction || "desc";
        }
        if (cc.limit) next.chartLimit = cc.limit;
        if (cc.otherBucket !== undefined) next.chartOtherBucket = cc.otherBucket;
        if (cc.displayOptions) {
          next.chartShowGrid = cc.displayOptions.showGrid ?? true;
          next.chartShowLegend = cc.displayOptions.showLegend ?? false;
          next.chartUnitLabel = cc.displayOptions.unitLabel || "";
          next.chartValuePrefix = cc.displayOptions.valuePrefix || "";
          next.chartValueSuffix = cc.displayOptions.valueSuffix || "";
        }
        if (cc.filters) {
          next.chartFilterFolderId = cc.filters.folderId || "all";
          next.chartFilterIncludeSubfolders = cc.filters.includeSubfolders ?? true;
          next.chartFilterFavorite = cc.filters.favorite ? "favorites_only" : "all";
          if (cc.filters.status?.includes("alive")) next.chartFilterStatus = "alive";
          else if (cc.filters.status?.includes("dead")) next.chartFilterStatus = "dead";
          else if (cc.filters.status?.includes("pending")) next.chartFilterStatus = "pending";
          else next.chartFilterStatus = "all";
          next.chartFilterSearch = cc.filters.searchQuery || "";
          next.chartFilterExcludeArchived = !(cc.filters.includeArchived ?? false);
        }
      }

      if (c.intelConfig) {
        next.t4PresetId = null;
        const ic = c.intelConfig;
        const validIntel = CURATED_INTEL_CATALOG.some((i) => i.id === ic.type);
        next.intelType = validIntel ? (ic.type as CuratedIntelType) : "tags";
        next.intelScopeFolderId = ic.folderId || "all";
        if (ic.graphDepth === 1 || ic.graphDepth === 2 || ic.graphDepth === 3) {
          next.intelGraphDepth = ic.graphDepth;
        }
        if (ic.tagLimit) next.intelTagLimit = ic.tagLimit;
        if (ic.minTagCount) next.intelMinTagCount = ic.minTagCount;
        if (ic.tagSort) next.intelTagSort = ic.tagSort;
        if (ic.wallLimit) next.intelWallLimit = ic.wallLimit;
        if (ic.wallSort) next.intelWallSort = ic.wallSort;
        if (ic.wallDensity) next.intelWallDensity = ic.wallDensity;
        if (ic.onlyFavorites !== undefined) next.intelOnlyFavorites = ic.onlyFavorites;
        if (ic.onlyAlive !== undefined) next.intelOnlyAlive = ic.onlyAlive;
        if (ic.excludeArchived !== undefined) next.intelExcludeArchived = ic.excludeArchived;
      }

      return next;
    }

    default:
      return state;
  }
}
