import type { BookmarkWithDetails, Folder } from "@/server/db/schema";
import type { ObservablePlotType } from "@/components/viz/observable-plot-view";
import type { PlotDimension, PlotMeasure, PlotSortOrder, PlotTransform } from "./plot-engine";
import type { VizChartType, VizDimension, VizMeasure, VizSplitByDimension } from "./schema";

// ============================================================================
// T1: SITES REFERENCE BOX CATALOG & PRESETS
// ============================================================================

export type T1SiteSource = "all" | "favorites" | "recent" | "unsorted" | "folder" | "tag";
export type T1SiteLayout = "grid" | "list" | "table" | "compact";
export type T1SiteSort = "recent" | "created" | "visits" | "alpha";
export type T1SiteLimit = "auto" | "all" | 4 | 6 | 8 | 12 | 16 | 24;

export interface T1SiteConfig {
  source: T1SiteSource;
  folderId?: string;
  includeSubfolders?: boolean;
  tag?: string;
  viewMode: T1SiteLayout;
  limit: T1SiteLimit;
  sortBy: T1SiteSort;
}

export interface T1Preset {
  id: string;
  label: string;
  desc: string;
  config: T1SiteConfig;
}

export const T1_DISPLAY_LAYOUTS: { id: T1SiteLayout; label: string; desc: string }[] = [
  { id: "grid", label: "Grid", desc: "Visual cards with icons and quick links" },
  { id: "list", label: "List", desc: "Detailed rows with titles and URLs" },
  { id: "table", label: "Table", desc: "Structured bookmark records (title, domain, visits)" },
  { id: "compact", label: "Compact", desc: "High-density links for quick navigation" },
];

export const T1_SOURCES: { id: T1SiteSource; label: string; desc: string }[] = [
  { id: "all", label: "All Active Sites", desc: "All non-archived bookmarks in your workspace" },
  { id: "favorites", label: "Starred Favorites", desc: "Bookmarks marked as favorites" },
  { id: "recent", label: "Recently Visited", desc: "Sorted by most recent activity or visit" },
  { id: "unsorted", label: "Inbox / Unfiled", desc: "Bookmarks not assigned to any folder" },
  { id: "folder", label: "Specific Folder", desc: "Bookmarks from a selected folder" },
  { id: "tag", label: "Specific Tag", desc: "Bookmarks tagged with a selected topic" },
];

export const T1_LIMIT_OPTIONS: { value: T1SiteLimit; label: string }[] = [
  { value: "auto", label: "Auto-Fit (adapts to box size)" },
  { value: 4, label: "4 sites" },
  { value: 6, label: "6 sites" },
  { value: 8, label: "8 sites" },
  { value: 12, label: "12 sites" },
  { value: 16, label: "16 sites" },
  { value: 24, label: "24 sites" },
  { value: "all", label: "All matching sites" },
];

export const T1_SORT_OPTIONS: { id: T1SiteSort; label: string }[] = [
  { id: "recent", label: "Recently Visited" },
  { id: "created", label: "Recently Added" },
  { id: "visits", label: "Most Visits" },
  { id: "alpha", label: "Alphabetical (A–Z)" },
];

export const T1_PRESETS: T1Preset[] = [
  {
    id: "quick_access",
    label: "Quick Access",
    desc: "Active workspace bookmarks sorted by recent activity",
    config: { source: "all", viewMode: "grid", limit: "auto", sortBy: "recent" },
  },
  {
    id: "starred_collection",
    label: "Starred Collection",
    desc: "Top favorite bookmarks ranked by visit count",
    config: { source: "favorites", viewMode: "grid", limit: "auto", sortBy: "visits" },
  },
  {
    id: "recently_visited",
    label: "Recently Visited",
    desc: "8 most recently visited bookmarks in a clean list",
    config: { source: "recent", viewMode: "list", limit: 8, sortBy: "recent" },
  },
  {
    id: "unfiled_inbox",
    label: "Unfiled Inbox",
    desc: "Unorganized bookmarks waiting to be filed",
    config: { source: "unsorted", viewMode: "compact", limit: 12, sortBy: "created" },
  },
  {
    id: "folder_collection",
    label: "Folder Collection",
    desc: "Bookmarks inside a specific folder & subfolders",
    config: { source: "folder", folderId: "", includeSubfolders: true, viewMode: "grid", limit: "auto", sortBy: "recent" },
  },
  {
    id: "topic_collection",
    label: "Topic Collection",
    desc: "Bookmarks grouped under a specific topic tag",
    config: { source: "tag", tag: "", viewMode: "grid", limit: 12, sortBy: "recent" },
  },
];

export function filterAndSortT1Sites(
  bookmarks: BookmarkWithDetails[],
  folders: Folder[],
  cfg: Partial<T1SiteConfig> & { sort?: string }
): BookmarkWithDetails[] {
  let list = bookmarks.filter((b) => !b.isArchived);

  if (cfg.source === "favorites") {
    list = list.filter((b) => b.isFavorite);
  } else if (cfg.source === "unsorted") {
    list = list.filter((b) => !b.folderId);
  } else if (cfg.source === "folder") {
    if (!cfg.folderId) return [];
    const folderIds = new Set<string>([cfg.folderId]);
    if (cfg.includeSubfolders !== false) {
      const addChildren = (parentId: string) => {
        for (const f of folders) {
          if (f.parentId === parentId && !folderIds.has(f.id)) {
            folderIds.add(f.id);
            addChildren(f.id);
          }
        }
      };
      addChildren(cfg.folderId);
    }
    list = list.filter((b) => b.folderId && folderIds.has(b.folderId));
  } else if (cfg.source === "tag") {
    if (!cfg.tag || !cfg.tag.trim()) return [];
    const targetTag = cfg.tag.trim().toLowerCase();
    list = list.filter((b) =>
      (b.tags || []).some((t: any) => (typeof t === "string" ? t : t.name).toLowerCase() === targetTag)
    );
  }

  const sort = cfg.sortBy || cfg.sort || (cfg.source === "recent" ? "recent" : "recent");
  if (sort === "recent") {
    list = [...list].sort(
      (a, b) =>
        (b.lastVisitedAt || b.lastClickedAt || b.createdAt || 0) -
        (a.lastVisitedAt || a.lastClickedAt || a.createdAt || 0)
    );
  } else if (sort === "created") {
    list = [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } else if (sort === "visits") {
    list = [...list].sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
  } else if (sort === "alpha" || sort === "title") {
    list = [...list].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  }

  return list;
}

// ============================================================================
// T2: CURATED OBSERVABLEHQ PLOTS CATALOG & PRESETS (EXACTLY 7 TYPES)
// ============================================================================

export type CuratedPlotType =
  | "lollipop"
  | "groupedBar"
  | "stackedBarX"
  | "stackedBarY"
  | "stepLine"
  | "multiLine"
  | "stackedArea";

export interface PlotCapabilityMeta {
  type: CuratedPlotType;
  label: string;
  purpose: string;
  requiresGroup: boolean;
  requiresTemporal: boolean;
  supportsCurve: boolean;
  supportsTopN: boolean;
  defaultSortOrder: PlotSortOrder;
  defaultShowLegend: boolean;
  compatibleTransforms: PlotTransform[];
}

export const CURATED_PLOT_CATALOG: PlotCapabilityMeta[] = [
  {
    type: "lollipop",
    label: "Lollipop",
    purpose: "Rank categories with a stem and dot",
    requiresGroup: false,
    requiresTemporal: false,
    supportsCurve: false,
    supportsTopN: true,
    defaultSortOrder: "desc",
    defaultShowLegend: false,
    compatibleTransforms: ["raw", "percentage", "log"],
  },
  {
    type: "groupedBar",
    label: "Grouped Bar",
    purpose: "Compare multiple groups side by side",
    requiresGroup: true,
    requiresTemporal: false,
    supportsCurve: false,
    supportsTopN: true,
    defaultSortOrder: "desc",
    defaultShowLegend: true,
    compatibleTransforms: ["raw", "percentage", "log"],
  },
  {
    type: "stackedBarX",
    label: "Stacked Bar X",
    purpose: "Compare composition using horizontal bars",
    requiresGroup: true,
    requiresTemporal: false,
    supportsCurve: false,
    supportsTopN: true,
    defaultSortOrder: "desc",
    defaultShowLegend: true,
    compatibleTransforms: ["raw", "percentage", "log"],
  },
  {
    type: "stackedBarY",
    label: "Stacked Bar Y",
    purpose: "Compare composition using vertical bars",
    requiresGroup: true,
    requiresTemporal: false,
    supportsCurve: false,
    supportsTopN: true,
    defaultSortOrder: "desc",
    defaultShowLegend: true,
    compatibleTransforms: ["raw", "percentage", "log"],
  },
  {
    type: "stepLine",
    label: "Step Line",
    purpose: "Show changes over time",
    requiresGroup: false,
    requiresTemporal: true,
    supportsCurve: false,
    supportsTopN: false,
    defaultSortOrder: "chrono",
    defaultShowLegend: false,
    compatibleTransforms: ["raw", "cumulative", "log"],
  },
  {
    type: "multiLine",
    label: "Multi-Line",
    purpose: "Compare multiple time series",
    requiresGroup: true,
    requiresTemporal: true,
    supportsCurve: true,
    supportsTopN: false,
    defaultSortOrder: "chrono",
    defaultShowLegend: true,
    compatibleTransforms: ["raw", "cumulative", "log"],
  },
  {
    type: "stackedArea",
    label: "Stacked Area",
    purpose: "Show composition changing over time",
    requiresGroup: true,
    requiresTemporal: true,
    supportsCurve: true,
    supportsTopN: false,
    defaultSortOrder: "chrono",
    defaultShowLegend: true,
    compatibleTransforms: ["raw", "percentage", "cumulative"],
  },
];

export const T2_TIME_DIMENSIONS: PlotDimension[] = ["month", "week", "dayOfWeek", "year", "recency"];

export const T2_DIMENSIONS: { id: PlotDimension; label: string; isTime?: boolean }[] = [
  { id: "domain", label: "Domain" },
  { id: "folder", label: "Folder" },
  { id: "tag", label: "Tag (Multi-valued)" },
  { id: "tld", label: "TLD (.com, .dev, etc.)" },
  { id: "month", label: "Month", isTime: true },
  { id: "week", label: "Week", isTime: true },
  { id: "dayOfWeek", label: "Day of Week", isTime: true },
  { id: "year", label: "Year", isTime: true },
  { id: "recency", label: "Recency", isTime: true },
  { id: "favorite", label: "Favorite" },
  { id: "status", label: "Status" },
  { id: "protocol", label: "Protocol (HTTPS / HTTP)" },
  { id: "hasNotes", label: "Has Notes" },
  { id: "urlDepth", label: "URL Depth" },
  { id: "visitBucket", label: "Visit Bucket" },
];

export const T2_MEASURES: { id: PlotMeasure; label: string; isAdditive: boolean }[] = [
  { id: "count", label: "Bookmark Count", isAdditive: true },
  { id: "sum_visits", label: "Total Visits", isAdditive: true },
  { id: "avg_visits", label: "Average Visits", isAdditive: false },
  { id: "max_visits", label: "Maximum Visits", isAdditive: false },
  { id: "median_visits", label: "Median Visits", isAdditive: false },
  { id: "stale_days", label: "Average Days Since Activity", isAdditive: false },
  { id: "tag_count", label: "Average Tags per Bookmark", isAdditive: false },
  { id: "title_length", label: "Average Title Length", isAdditive: false },
];

export const T2_GROUP_DIMENSIONS: { id: PlotDimension; label: string }[] = [
  { id: "folder", label: "Folder" },
  { id: "status", label: "Status" },
  { id: "favorite", label: "Favorite" },
  { id: "protocol", label: "Protocol" },
  { id: "tld", label: "TLD" },
];

export interface T2Preset {
  id: string;
  label: string;
  desc: string;
  type: CuratedPlotType;
  dimension: PlotDimension;
  measure: PlotMeasure;
  group: PlotDimension | "none";
  transform: PlotTransform;
  sortOrder: PlotSortOrder;
  limit: number | "all";
  colorScheme: string;
  showLegend: boolean;
  showGrid: boolean;
  showTip: boolean;
}

export const T2_PRESETS: T2Preset[] = [
  {
    id: "tag_popularity",
    label: "Tag Popularity",
    desc: "Most frequently used tags ranked with lollipop stems",
    type: "lollipop",
    dimension: "tag",
    measure: "count",
    group: "none",
    transform: "raw",
    sortOrder: "desc",
    limit: 12,
    colorScheme: "tableau10",
    showLegend: false,
    showGrid: true,
    showTip: true,
  },
  {
    id: "folder_usage_status",
    label: "Folder Usage by Status",
    desc: "Bookmarks per folder stacked by link health status",
    type: "stackedBarX",
    dimension: "folder",
    measure: "count",
    group: "status",
    transform: "raw",
    sortOrder: "desc",
    limit: 10,
    colorScheme: "tableau10",
    showLegend: true,
    showGrid: true,
    showTip: true,
  },
  {
    id: "collection_composition",
    label: "Collection Composition",
    desc: "Total visits per folder segmented by favorite status",
    type: "stackedBarY",
    dimension: "folder",
    measure: "sum_visits",
    group: "favorite",
    transform: "raw",
    sortOrder: "desc",
    limit: 10,
    colorScheme: "paired",
    showLegend: true,
    showGrid: true,
    showTip: true,
  },
  {
    id: "favorites_vs_standard",
    label: "Favorites vs Standard",
    desc: "Top domains comparing starred vs standard visits",
    type: "groupedBar",
    dimension: "domain",
    measure: "sum_visits",
    group: "favorite",
    transform: "raw",
    sortOrder: "desc",
    limit: 8,
    colorScheme: "set2",
    showLegend: true,
    showGrid: true,
    showTip: true,
  },
  {
    id: "monthly_bookmark_growth",
    label: "Monthly Bookmark Growth",
    desc: "Chronological bookmark additions month over month",
    type: "stepLine",
    dimension: "month",
    measure: "count",
    group: "none",
    transform: "raw",
    sortOrder: "chrono",
    limit: "all",
    colorScheme: "tableau10",
    showLegend: false,
    showGrid: true,
    showTip: true,
  },
  {
    id: "monthly_visits_folder",
    label: "Monthly Visits by Folder",
    desc: "Comparative monthly visit trends across folders",
    type: "multiLine",
    dimension: "month",
    measure: "sum_visits",
    group: "folder",
    transform: "raw",
    sortOrder: "chrono",
    limit: "all",
    colorScheme: "tableau10",
    showLegend: true,
    showGrid: true,
    showTip: true,
  },
  {
    id: "visit_composition_time",
    label: "Visit Composition Over Time",
    desc: "Stacked area stream of starred vs standard visits",
    type: "stackedArea",
    dimension: "month",
    measure: "sum_visits",
    group: "favorite",
    transform: "raw",
    sortOrder: "chrono",
    limit: "all",
    colorScheme: "category10",
    showLegend: true,
    showGrid: true,
    showTip: true,
  },
];

// ============================================================================
// T3: CLASSIC CHARTS CATALOG & PRESETS (EXACTLY 8 TYPES)
// ============================================================================

export interface ClassicChartCapabilityMeta {
  type: VizChartType;
  label: string;
  desc: string;
  requiresTimeDimension: boolean;
  requiresBreakdown: boolean;
  allowsTagDimension: boolean;
  supportsDimension: boolean;
  supportsTopN: boolean;
  supportsOtherBucket: boolean;
  supportsSort: boolean;
  supportsGrid: boolean;
  supportsLegend: boolean;
  supportsKpiFormat: boolean;
  supportsTableLimit: boolean;
}

export const CLASSIC_CHART_CATALOG: ClassicChartCapabilityMeta[] = [
  {
    type: "bar",
    label: "Column Bar",
    desc: "Vertical bars comparing category values",
    requiresTimeDimension: false,
    requiresBreakdown: false,
    allowsTagDimension: true,
    supportsDimension: true,
    supportsTopN: true,
    supportsOtherBucket: true,
    supportsSort: true,
    supportsGrid: true,
    supportsLegend: false,
    supportsKpiFormat: false,
    supportsTableLimit: false,
  },
  {
    type: "horizontal_bar",
    label: "Horizontal Bar",
    desc: "Ranked horizontal bars ideal for long domain/folder names",
    requiresTimeDimension: false,
    requiresBreakdown: false,
    allowsTagDimension: true,
    supportsDimension: true,
    supportsTopN: true,
    supportsOtherBucket: true,
    supportsSort: true,
    supportsGrid: true,
    supportsLegend: false,
    supportsKpiFormat: false,
    supportsTableLimit: false,
  },
  {
    type: "donut",
    label: "Donut",
    desc: "Proportional share of mutually exclusive categories",
    requiresTimeDimension: false,
    requiresBreakdown: false,
    allowsTagDimension: false,
    supportsDimension: true,
    supportsTopN: true,
    supportsOtherBucket: true,
    supportsSort: true,
    supportsGrid: false,
    supportsLegend: true,
    supportsKpiFormat: false,
    supportsTableLimit: false,
  },
  {
    type: "line",
    label: "Line",
    desc: "Chronological trend line over date buckets",
    requiresTimeDimension: true,
    requiresBreakdown: false,
    allowsTagDimension: false,
    supportsDimension: true,
    supportsTopN: false,
    supportsOtherBucket: false,
    supportsSort: false,
    supportsGrid: true,
    supportsLegend: false,
    supportsKpiFormat: false,
    supportsTableLimit: false,
  },
  {
    type: "area",
    label: "Area",
    desc: "Filled chronological volume trend over date buckets",
    requiresTimeDimension: true,
    requiresBreakdown: false,
    allowsTagDimension: false,
    supportsDimension: true,
    supportsTopN: false,
    supportsOtherBucket: false,
    supportsSort: false,
    supportsGrid: true,
    supportsLegend: false,
    supportsKpiFormat: false,
    supportsTableLimit: false,
  },
  {
    type: "stacked_bar",
    label: "Stacked Bar",
    desc: "Category totals broken down by a secondary attribute",
    requiresTimeDimension: false,
    requiresBreakdown: true,
    allowsTagDimension: true,
    supportsDimension: true,
    supportsTopN: true,
    supportsOtherBucket: true,
    supportsSort: true,
    supportsGrid: true,
    supportsLegend: true,
    supportsKpiFormat: false,
    supportsTableLimit: false,
  },
  {
    type: "number",
    label: "Metric Stat (KPI)",
    desc: "Single headline metric calculated over all filtered bookmarks",
    requiresTimeDimension: false,
    requiresBreakdown: false,
    allowsTagDimension: false,
    supportsDimension: false,
    supportsTopN: false,
    supportsOtherBucket: false,
    supportsSort: false,
    supportsGrid: false,
    supportsLegend: false,
    supportsKpiFormat: true,
    supportsTableLimit: false,
  },
  {
    type: "table",
    label: "Summary Table",
    desc: "Paginated aggregate breakdown table",
    requiresTimeDimension: false,
    requiresBreakdown: false,
    allowsTagDimension: true,
    supportsDimension: true,
    supportsTopN: false,
    supportsOtherBucket: false,
    supportsSort: true,
    supportsGrid: false,
    supportsLegend: false,
    supportsKpiFormat: false,
    supportsTableLimit: true,
  },
];

export const T3_TIME_DIMENSIONS: VizDimension[] = [
  "created_day",
  "created_week",
  "created_month",
  "created_year",
];

export interface T3Preset {
  id: string;
  label: string;
  desc: string;
  chartType: VizChartType;
  dimension: VizDimension;
  measure: VizMeasure;
  splitBy?: VizSplitByDimension;
  limit: number;
  otherBucket: boolean;
  sortBy: "measure" | "dimension";
  sortDirection: "asc" | "desc";
  showGrid: boolean;
  showLegend: boolean;
  unitLabel?: string;
}

export const T3_PRESETS: T3Preset[] = [
  {
    id: "top_domains_visits",
    label: "Top Domains by Visits",
    desc: "Most visited domains ranked horizontally",
    chartType: "horizontal_bar",
    dimension: "domain",
    measure: "sum_visits",
    limit: 10,
    otherBucket: true,
    sortBy: "measure",
    sortDirection: "desc",
    showGrid: true,
    showLegend: false,
  },
  {
    id: "bookmarks_by_collection",
    label: "Bookmarks by Collection",
    desc: "Top-level folder sizes compared vertically",
    chartType: "bar",
    dimension: "folder_top",
    measure: "count",
    limit: 10,
    otherBucket: false,
    sortBy: "measure",
    sortDirection: "desc",
    showGrid: true,
    showLegend: false,
  },
  {
    id: "bookmark_status_share",
    label: "Bookmark Status Share",
    desc: "Alive vs dead vs pending link health proportions",
    chartType: "donut",
    dimension: "status",
    measure: "count",
    limit: 5,
    otherBucket: false,
    sortBy: "measure",
    sortDirection: "desc",
    showGrid: false,
    showLegend: true,
  },
  {
    id: "monthly_bookmark_growth_line",
    label: "Monthly Bookmark Growth",
    desc: "Chronological monthly bookmark additions",
    chartType: "line",
    dimension: "created_month",
    measure: "count",
    limit: 24,
    otherBucket: false,
    sortBy: "dimension",
    sortDirection: "asc",
    showGrid: true,
    showLegend: false,
  },
  {
    id: "monthly_visit_activity_area",
    label: "Monthly Visit Activity",
    desc: "Chronological monthly visit volume",
    chartType: "area",
    dimension: "created_month",
    measure: "sum_visits",
    limit: 24,
    otherBucket: false,
    sortBy: "dimension",
    sortDirection: "asc",
    showGrid: true,
    showLegend: false,
  },
  {
    id: "collection_health_breakdown",
    label: "Collection Health Breakdown",
    desc: "Bookmarks per folder stacked by link status",
    chartType: "stacked_bar",
    dimension: "folder_top",
    measure: "count",
    splitBy: "status",
    limit: 8,
    otherBucket: true,
    sortBy: "measure",
    sortDirection: "desc",
    showGrid: true,
    showLegend: true,
  },
  {
    id: "total_bookmarks_kpi",
    label: "Total Bookmarks",
    desc: "Headline KPI across all active workspace bookmarks",
    chartType: "number",
    dimension: "domain",
    measure: "count",
    limit: 10,
    otherBucket: false,
    sortBy: "measure",
    sortDirection: "desc",
    showGrid: false,
    showLegend: false,
    unitLabel: "Bookmarks",
  },
  {
    id: "collection_summary_table",
    label: "Collection Summary",
    desc: "Tabular breakdown of bookmark counts by collection",
    chartType: "table",
    dimension: "folder_top",
    measure: "count",
    limit: 15,
    otherBucket: false,
    sortBy: "measure",
    sortDirection: "desc",
    showGrid: false,
    showLegend: false,
  },
];

// ============================================================================
// T4: INTELLIGENCE SYSTEMS CATALOG & PRESETS (EXACTLY 4 MAIN SYSTEMS)
// ============================================================================

export type CuratedIntelType = "tags" | "engagement" | "wall" | "graph";

export interface IntelSystemMeta {
  id: CuratedIntelType;
  label: string;
  desc: string;
}

export const CURATED_INTEL_CATALOG: IntelSystemMeta[] = [
  { id: "tags", label: "Tag Frequency & Cloud", desc: "Weighted interactive tag pills for quick filtering" },
  { id: "engagement", label: "Engagement Spectrum", desc: "Four non-overlapping visit intensity tiers" },
  { id: "wall", label: "Visual Favicon Wall", desc: "Optical favicon grid for rapid recognition" },
  { id: "graph", label: "Knowledge Graph", desc: "Interactive network connecting domains, folders, and tags" },
];

export const ENGAGEMENT_TIERS = [
  { key: "frequent", label: "Frequent (21+ visits)", min: 21, max: Infinity, color: "text-blue-500", bg: "bg-blue-500/10 border-blue-500/30" },
  { key: "active", label: "Active (6–20 visits)", min: 6, max: 20, color: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/30" },
  { key: "occasional", label: "Occasional (1–5 visits)", min: 1, max: 5, color: "text-amber-500", bg: "bg-amber-500/10 border-amber-500/30" },
  { key: "dormant", label: "Dormant (0 visits)", min: 0, max: 0, color: "text-slate-500", bg: "bg-slate-500/10 border-slate-500/30" },
] as const;

export interface T4Preset {
  id: string;
  label: string;
  desc: string;
  type: CuratedIntelType;
  folderId: string | "all";
  onlyFavorites: boolean;
  onlyAlive: boolean;
  excludeArchived: boolean;
  tagLimit: number;
  minTagCount: number;
  tagSort: "count" | "alpha";
  wallLimit: number;
  wallSort: "visits" | "recent" | "alpha";
  wallDensity: "compact" | "standard" | "cozy";
  graphDepth: 1 | 2 | 3;
}

export const T4_PRESETS: T4Preset[] = [
  {
    id: "active_topic_cloud",
    label: "Active Topic Cloud",
    desc: "Top 30 tags sorted by bookmark frequency",
    type: "tags",
    folderId: "all",
    onlyFavorites: false,
    onlyAlive: false,
    excludeArchived: true,
    tagLimit: 30,
    minTagCount: 1,
    tagSort: "count",
    wallLimit: 48,
    wallSort: "visits",
    wallDensity: "standard",
    graphDepth: 2,
  },
  {
    id: "engagement_overview",
    label: "Engagement Overview",
    desc: "All four visit tiers across active bookmarks",
    type: "engagement",
    folderId: "all",
    onlyFavorites: false,
    onlyAlive: false,
    excludeArchived: true,
    tagLimit: 30,
    minTagCount: 1,
    tagSort: "count",
    wallLimit: 48,
    wallSort: "visits",
    wallDensity: "standard",
    graphDepth: 2,
  },
  {
    id: "starred_favicon_collection",
    label: "Starred Favicon Collection",
    desc: "48 starred sites arranged by visit frequency",
    type: "wall",
    folderId: "all",
    onlyFavorites: true,
    onlyAlive: false,
    excludeArchived: true,
    tagLimit: 30,
    minTagCount: 1,
    tagSort: "count",
    wallLimit: 48,
    wallSort: "visits",
    wallDensity: "standard",
    graphDepth: 2,
  },
  {
    id: "knowledge_network",
    label: "Knowledge Network",
    desc: "Interactive depth-2 graph of workspace connections",
    type: "graph",
    folderId: "all",
    onlyFavorites: false,
    onlyAlive: false,
    excludeArchived: true,
    tagLimit: 30,
    minTagCount: 1,
    tagSort: "count",
    wallLimit: 48,
    wallSort: "visits",
    wallDensity: "standard",
    graphDepth: 2,
  },
];

export interface IntelFilterInput {
  folderId?: string | "all";
  onlyFavorites?: boolean;
  onlyAlive?: boolean;
  excludeArchived?: boolean;
}

export function filterIntelBookmarks(
  bookmarks: BookmarkWithDetails[],
  folders: Folder[],
  filters: IntelFilterInput
): BookmarkWithDetails[] {
  let list = bookmarks;
  if (filters.excludeArchived !== false) {
    list = list.filter((b) => !b.isArchived);
  }
  if (filters.onlyFavorites) {
    list = list.filter((b) => b.isFavorite);
  }
  if (filters.onlyAlive) {
    list = list.filter((b) => b.status === "alive");
  }
  if (filters.folderId && filters.folderId !== "all") {
    const folderIds = new Set<string>([filters.folderId]);
    const addChildren = (pId: string) => {
      for (const f of folders) {
        if (f.parentId === pId && !folderIds.has(f.id)) {
          folderIds.add(f.id);
          addChildren(f.id);
        }
      }
    };
    addChildren(filters.folderId);
    list = list.filter((b) => b.folderId && folderIds.has(b.folderId));
  }
  return list;
}

// ============================================================================
// VALIDATION ENGINE (SINGLE SOURCE OF TRUTH FOR PREVIEW & SAVE)
// ============================================================================

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateT1Config(cfg: Partial<T1SiteConfig>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (cfg.source === "folder" && !cfg.folderId) {
    errors.push("Please select a target folder to display its sites.");
  }
  if (cfg.source === "tag" && (!cfg.tag || !cfg.tag.trim())) {
    errors.push("Please select a target tag to display matching sites.");
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function validateT2Config(cfg: {
  type: ObservablePlotType;
  dimension: PlotDimension;
  measure: PlotMeasure;
  group: PlotDimension | "none";
  transform: PlotTransform;
}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const meta = CURATED_PLOT_CATALOG.find((p) => p.type === cfg.type);
  if (!meta) {
    errors.push(`Unsupported plot type "${cfg.type}" for the curated builder.`);
    return { valid: false, errors, warnings };
  }
  if (meta.requiresTemporal && !T2_TIME_DIMENSIONS.includes(cfg.dimension)) {
    errors.push(`${meta.label} requires a time dimension (Month, Week, Day of Week, Year, or Recency).`);
  }
  if (meta.requiresGroup) {
    if (!cfg.group || cfg.group === "none") {
      errors.push(`${meta.label} requires a Group dimension to compare multiple series.`);
    } else if (cfg.group === cfg.dimension) {
      errors.push("Primary Dimension and Group cannot be the same field.");
    }
  }
  const measureMeta = T2_MEASURES.find((m) => m.id === cfg.measure);
  if (cfg.transform === "percentage" && measureMeta && !measureMeta.isAdditive) {
    errors.push(`Percentage Share is only valid for additive measures (Bookmark Count or Total Visits), not ${measureMeta.label}.`);
  }
  if (cfg.dimension === "tag") {
    warnings.push("Bookmarks with multiple tags contribute to each of their assigned tags.");
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function validateT3Config(cfg: {
  chartType: VizChartType;
  dimension: VizDimension;
  measure: VizMeasure;
  splitBy?: VizSplitByDimension | "none";
}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const meta = CLASSIC_CHART_CATALOG.find((c) => c.type === cfg.chartType);
  if (!meta) {
    errors.push(`Unsupported chart type "${cfg.chartType}".`);
    return { valid: false, errors, warnings };
  }
  if (meta.requiresTimeDimension && !T3_TIME_DIMENSIONS.includes(cfg.dimension)) {
    errors.push(`${meta.label} requires a chronological date dimension (Created Day, Week, Month, or Year).`);
  }
  if (!meta.allowsTagDimension && cfg.dimension === "tag") {
    errors.push(`${meta.label} cannot use Tag because bookmarks can have multiple overlapping tags.`);
  }
  if (meta.requiresBreakdown) {
    if (!cfg.splitBy || cfg.splitBy === "none") {
      errors.push("Stacked Bar requires a Breakdown (secondary grouping) dimension.");
    } else if (cfg.splitBy === (cfg.dimension as string)) {
      errors.push("Category and Breakdown cannot be the same dimension.");
    }
  }
  if (cfg.dimension === "domain" && cfg.measure === "distinct_domains") {
    errors.push("Unique Domains count is redundant when grouping by Domain.");
  }
  if (cfg.dimension === "tag" && meta.allowsTagDimension) {
    warnings.push("Bookmarks with multiple tags contribute to each matching tag category (overlapping counts).");
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function validateT4Config(cfg: { type: string }): ValidationResult {
  const errors: string[] = [];
  const validTypes = CURATED_INTEL_CATALOG.map((i) => i.id);
  if (!validTypes.includes(cfg.type as CuratedIntelType)) {
    errors.push(`Intelligence System "${cfg.type}" is not available in the main Add Visual popup.`);
  }
  return { valid: errors.length === 0, errors, warnings: [] };
}
