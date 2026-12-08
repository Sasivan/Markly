import type { BookmarkWithDetails, Folder } from "@/server/db/schema";
import type { ObservablePlotConfig, ObservablePlotType, ObservableCurveType } from "@/components/viz/observable-plot-view";

export type PlotDimension =
  | "domain"
  | "folder"
  | "status"
  | "favorite"
  | "archived"
  | "month"
  | "week"
  | "dayOfWeek"
  | "year"
  | "protocol"
  | "tld"
  | "tag"
  | "hasNotes"
  | "urlDepth"
  | "recency"
  | "visitBucket";

export type PlotMeasure =
  | "count"
  | "sum_visits"
  | "avg_visits"
  | "max_visits"
  | "median_visits"
  | "stale_days"
  | "tag_count"
  | "title_length";

export type PlotTransform = "raw" | "percentage" | "cumulative" | "log";
export type PlotSortOrder = "desc" | "asc" | "alpha" | "chrono";

export interface PlotFilterConstraints {
  folderId?: string | "all";
  onlyFavorites?: boolean;
  onlyAlive?: boolean;
  excludeArchived?: boolean;
  minVisits?: number;
  protocol?: "all" | "https" | "http";
  searchQuery?: string;
}

export interface ComprehensivePlotConfig {
  type: ObservablePlotType;
  dimension: PlotDimension;
  measure: PlotMeasure;
  group?: PlotDimension | "none";
  transform?: PlotTransform;
  sortOrder?: PlotSortOrder;
  limit?: number | "all";
  filters?: PlotFilterConstraints;
  colorScheme?: string;
  curve?: ObservableCurveType;
  showGrid?: boolean;
  showTip?: boolean;
  showLegend?: boolean;
  crosshair?: boolean;
}

export interface ComputedPlotRow {
  dimension: string;
  group: string;
  value: number;
  count: number;
  x: string | number | Date;
  y: string | number | Date;
  z?: string;
  timestamp?: number;
}

export interface PlotVariationMeta {
  type: ObservablePlotType;
  label: string;
  category: "Bars" | "Points" | "Trends" | "Areas" | "Matrix" | "Hierarchy";
  desc: string;
  requiresGroup?: boolean;
  requiresTemporal?: boolean;
  supportsGrouping?: boolean;
  supportsCurve?: boolean;
}

export const OBSERVABLE_PLOT_VARIATIONS: PlotVariationMeta[] = [
  // Bars & Discrete Distributions (8)
  { type: "barX", label: "Ranked BarX", category: "Bars", desc: "Horizontal ranked bars sorted by value", supportsGrouping: false },
  { type: "barY", label: "Column BarY", category: "Bars", desc: "Vertical columns with rounded caps", supportsGrouping: false },
  { type: "stackedBarY", label: "Stacked BarY", category: "Bars", desc: "Stacked columns segmented by category", requiresGroup: true, supportsGrouping: true },
  { type: "stackedBarX", label: "Stacked BarX", category: "Bars", desc: "Horizontal stacked bars segmented by category", requiresGroup: true, supportsGrouping: true },
  { type: "groupedBar", label: "Grouped Bar", category: "Bars", desc: "Side-by-side comparative faceted columns", requiresGroup: true, supportsGrouping: true },
  { type: "lollipop", label: "Lollipop Stem", category: "Bars", desc: "Pin stem with dot endpoints", supportsGrouping: false },
  { type: "box", label: "Box & Whisker", category: "Bars", desc: "Quartile spread and median distribution", supportsGrouping: false },
  { type: "waffle", label: "Waffle Matrix", category: "Bars", desc: "Grid of unit squares for proportions", requiresGroup: true, supportsGrouping: true },

  // Points & Distributions (4)
  { type: "dot", label: "Scatter Dot", category: "Points", desc: "2D point cloud distribution", supportsGrouping: true },
  { type: "bubble", label: "Bubble Chart", category: "Points", desc: "Scatter points with radius mapped to volume", supportsGrouping: true },
  { type: "tick", label: "1D Ticks", category: "Points", desc: "Distribution tick marks along axis", supportsGrouping: false },
  { type: "rule", label: "Stem Rules", category: "Points", desc: "Vertical spikes from zero baseline", supportsGrouping: false },

  // Trends & Time Series (4)
  { type: "line", label: "Smooth Line", category: "Trends", desc: "Natural splined trend curve over time", requiresTemporal: true, supportsCurve: true },
  { type: "stepLine", label: "Stepped Line", category: "Trends", desc: "Discrete step function curve over time", requiresTemporal: true, supportsCurve: false },
  { type: "multiLine", label: "Multi-Series Line", category: "Trends", desc: "Comparative lines broken down by collection", requiresTemporal: true, requiresGroup: true, supportsGrouping: true, supportsCurve: true },
  { type: "linearRegression", label: "Linear Regression", category: "Trends", desc: "Ordinary least-squares trendline with CI", supportsCurve: false },

  // Areas & Densities (3)
  { type: "area", label: "Gradient Area", category: "Areas", desc: "Chronological momentum fill with boundary line", requiresTemporal: true, supportsCurve: true },
  { type: "stackedArea", label: "Stacked Stream", category: "Areas", desc: "Multi-layer stream area segmented by collection", requiresTemporal: true, requiresGroup: true, supportsGrouping: true, supportsCurve: true },
  { type: "histogram", label: "Histogram", category: "Areas", desc: "Auto-binned numeric distribution", supportsCurve: false },

  // Matrix & Heatmaps (2)
  { type: "cell", label: "Heatmap Cells", category: "Matrix", desc: "2D color intensity matrix between two dimensions", requiresGroup: true, supportsGrouping: true },
  { type: "matrix", label: "Cross Matrix", category: "Matrix", desc: "Dimension cross-tabulation table", requiresGroup: true, supportsGrouping: true },

  // Hierarchy & Text (2)
  { type: "tree", label: "Hierarchy Tree", category: "Hierarchy", desc: "Node-link dendritic hierarchical tree", supportsGrouping: false },
  { type: "text", label: "Word Cloud", category: "Hierarchy", desc: "Text labels sized by frequency", supportsGrouping: false },
];

export const TEMPORAL_DIMENSIONS: PlotDimension[] = ["month", "week", "dayOfWeek", "year", "recency"];

export function isTemporalDimension(dim: PlotDimension): boolean {
  return TEMPORAL_DIMENSIONS.includes(dim);
}

export function computePlotData(
  bookmarks: BookmarkWithDetails[],
  folders: Folder[],
  config: ComprehensivePlotConfig
): ComputedPlotRow[] {
  const {
    dimension = "domain",
    measure = "count",
    group = "none",
    transform = "raw",
    limit = 10,
    filters = {},
    type,
  } = config;

  // Temporal charts default to chronological sort order
  const isTemporalChart = type === "line" || type === "stepLine" || type === "area" || isTemporalDimension(dimension);
  const sortOrder = config.sortOrder || (isTemporalChart ? "chrono" : "desc");

  // Enforce distinct group dimension (cannot group by primary dimension)
  const effectiveGroup = group && group !== "none" && group !== dimension ? group : "none";

  // 1. Filter bookmarks according to database constraints
  let filtered = bookmarks.slice();

  if (filters.excludeArchived !== false) {
    filtered = filtered.filter((b) => !b.isArchived);
  }
  if (filters.onlyFavorites) {
    filtered = filtered.filter((b) => b.isFavorite);
  }
  if (filters.onlyAlive) {
    filtered = filtered.filter((b) => b.status === "alive");
  }
  if (filters.folderId && filters.folderId !== "all") {
    filtered = filtered.filter((b) => b.folderId === filters.folderId);
  }
  if (typeof filters.minVisits === "number" && filters.minVisits > 0) {
    const min = filters.minVisits;
    filtered = filtered.filter((b) => (b.visitCount || 0) >= min);
  }
  if (filters.protocol && filters.protocol !== "all") {
    if (filters.protocol === "https") {
      filtered = filtered.filter((b) => (b.url || "").startsWith("https://"));
    } else if (filters.protocol === "http") {
      filtered = filtered.filter((b) => (b.url || "").startsWith("http://") && !b.url.startsWith("https://"));
    }
  }
  if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
    const q = filters.searchQuery.toLowerCase().trim();
    filtered = filtered.filter(
      (b) =>
        (b.title || "").toLowerCase().includes(q) ||
        (b.url || "").toLowerCase().includes(q) ||
        (b.domain || "").toLowerCase().includes(q)
    );
  }

  if (filtered.length === 0) return [];

  const now = Date.now();

  // Helper to extract dimension values (returns array to properly support multi-tag aggregation)
  const getDimValues = (b: BookmarkWithDetails, dim: PlotDimension): string[] => {
    switch (dim) {
      case "domain":
        return [b.domain ? b.domain.toLowerCase() : "Unknown"];
      case "folder":
        return [folders.find((f) => f.id === b.folderId)?.name || "Inbox / Unfiled"];
      case "status":
        return [b.status === "alive" ? "Alive (200)" : b.status === "dead" ? "Dead / Error" : "Pending"];
      case "favorite":
        return [b.isFavorite ? "Starred" : "Standard"];
      case "archived":
        return [b.isArchived ? "Archived" : "Active"];
      case "month":
        return [new Date(b.createdAt).toLocaleDateString("en-US", { month: "short", year: "2-digit" })];
      case "week": {
        const d = new Date(b.createdAt);
        const startOfYear = new Date(d.getFullYear(), 0, 1);
        const weekNum = Math.ceil(((d.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);
        return [`W${weekNum} '${String(d.getFullYear()).slice(2)}`];
      }
      case "dayOfWeek":
        return [new Date(b.createdAt).toLocaleDateString("en-US", { weekday: "short" })];
      case "year":
        return [String(new Date(b.createdAt).getFullYear())];
      case "protocol":
        return [(b.url || "").startsWith("https://") ? "HTTPS" : "HTTP"];
      case "tld": {
        const parts = (b.domain || "").split(".");
        return [parts.length > 1 ? `.${parts[parts.length - 1]}` : ".other"];
      }
      case "tag": {
        if (!b.tags || b.tags.length === 0) return ["Untagged"];
        return b.tags
          .map((t: string | { name?: string }) => (typeof t === "string" ? t.trim() : (t?.name || "").trim()))
          .filter(Boolean);
      }
      case "hasNotes":
        return [b.notes && b.notes.trim().length > 0 ? "With Notes" : "No Notes"];
      case "urlDepth": {
        try {
          const path = new URL(b.url).pathname;
          const segments = path.split("/").filter(Boolean);
          if (segments.length === 0) return ["Root (/)"];
          if (segments.length === 1) return ["1-Level (/a)"];
          if (segments.length === 2) return ["2-Levels (/a/b)"];
          return ["Deep (3+ Levels)"];
        } catch {
          return ["Root (/)"];
        }
      }
      case "recency": {
        const ts = b.lastVisitedAt || b.lastClickedAt || b.createdAt;
        const diffDays = Math.floor((now - ts) / (1000 * 60 * 60 * 24));
        if (diffDays <= 1) return ["Past 24h"];
        if (diffDays <= 7) return ["Past 7 Days"];
        if (diffDays <= 30) return ["Past Month"];
        return ["Older (> 30d)"];
      }
      case "visitBucket": {
        const v = b.visitCount || 0;
        if (v === 0) return ["0 visits"];
        if (v <= 5) return ["1 – 5 visits"];
        if (v <= 20) return ["6 – 20 visits"];
        if (v <= 50) return ["21 – 50 visits"];
        return ["50+ Heavy"];
      }
      default:
        return [b.domain || "Unknown"];
    }
  };

  // 2. Aggregate data
  type AggBucket = {
    count: number;
    sumVisits: number;
    maxVisits: number;
    visitsList: number[];
    staleDaysList: number[];
    tagCounts: number[];
    titleLengths: number[];
    group?: string;
    minTimestamp: number;
  };

  const map = new Map<string, AggBucket>();

  filtered.forEach((b) => {
    const dimValues = getDimValues(b, dimension);
    const groupValues = effectiveGroup !== "none" ? getDimValues(b, effectiveGroup) : [undefined];

    const visits = b.visitCount || 0;
    const visitedTs = b.lastVisitedAt || b.lastClickedAt;
    const staleDays = visitedTs ? Math.max(0, Math.floor((now - visitedTs) / (1000 * 60 * 60 * 24))) : null;
    const tagCount = (b.tags || []).length;
    const titleLen = (b.title || "").length;

    // Deterministic chronological timestamp for bucket ordering
    const createdDate = new Date(b.createdAt || now);
    let itemTimestamp = b.createdAt || now;
    if (dimension === "month") {
      itemTimestamp = Date.UTC(createdDate.getFullYear(), createdDate.getMonth(), 1);
    } else if (dimension === "year") {
      itemTimestamp = Date.UTC(createdDate.getFullYear(), 0, 1);
    } else if (dimension === "week") {
      const startOfYear = new Date(createdDate.getFullYear(), 0, 1);
      const weekNum = Math.ceil(((createdDate.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);
      itemTimestamp = createdDate.getFullYear() * 100 + weekNum;
    } else if (dimension === "dayOfWeek") {
      const day = createdDate.getDay();
      itemTimestamp = day === 0 ? 7 : day; // Mon=1 .. Sun=7
    } else if (dimension === "recency") {
      const ts = visitedTs || b.createdAt || now;
      const diffDays = Math.floor((now - ts) / (1000 * 60 * 60 * 24));
      itemTimestamp = diffDays <= 1 ? 1 : diffDays <= 7 ? 2 : diffDays <= 30 ? 3 : 4;
    }

    // Cross-product for multi-valued dimensions (such as multiple tags)
    for (const dimKey of dimValues) {
      for (const groupKey of groupValues) {
        const compositeKey = groupKey ? `${dimKey}___${groupKey}` : dimKey;

        const curr = map.get(compositeKey) || {
          count: 0,
          sumVisits: 0,
          maxVisits: 0,
          visitsList: [],
          staleDaysList: [],
          tagCounts: [],
          titleLengths: [],
          group: groupKey,
          minTimestamp: itemTimestamp,
        };

        curr.count += 1;
        curr.sumVisits += visits;
        curr.maxVisits = Math.max(curr.maxVisits, visits);
        curr.visitsList.push(visits);
        if (staleDays !== null) {
          curr.staleDaysList.push(staleDays);
        }
        curr.tagCounts.push(tagCount);
        curr.titleLengths.push(titleLen);
        curr.minTimestamp = Math.min(curr.minTimestamp, itemTimestamp);

        map.set(compositeKey, curr);
      }
    }
  });

  const computeMetric = (b: AggBucket): number => {
    switch (measure) {
      case "count":
        return b.count;
      case "sum_visits":
        return b.sumVisits;
      case "avg_visits":
        return b.count > 0 ? Math.round((b.sumVisits / b.count) * 10) / 10 : 0;
      case "max_visits":
        return b.maxVisits;
      case "median_visits": {
        const sorted = [...b.visitsList].sort((x, y) => x - y);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
      }
      case "stale_days": {
        // Explicit handling for unvisited bookmarks: average only bookmarks with recorded visits
        if (b.staleDaysList.length === 0) return 0;
        const avg = b.staleDaysList.reduce((acc, v) => acc + v, 0) / b.staleDaysList.length;
        return Math.round(avg * 10) / 10;
      }
      case "tag_count": {
        const avg = b.tagCounts.reduce((acc, v) => acc + v, 0) / Math.max(b.count, 1);
        return Math.round(avg * 10) / 10;
      }
      case "title_length": {
        const avg = b.titleLengths.reduce((acc, v) => acc + v, 0) / Math.max(b.count, 1);
        return Math.round(avg * 10) / 10;
      }
      default:
        return b.count;
    }
  };

  // Check if measure is additive for percentage transform
  const isAdditiveMeasure = measure === "count" || measure === "sum_visits" || measure === "tag_count";

  let totalMetric = 0;
  if (isAdditiveMeasure) {
    map.forEach((b) => {
      totalMetric += computeMetric(b);
    });
  }

  const isHorizontal = type === "barX" || type === "stackedBarX";

  let result: ComputedPlotRow[] = Array.from(map.entries()).map(([compKey, b]) => {
    const [dimKey] = compKey.split("___");
    let val = computeMetric(b);

    if (transform === "percentage") {
      if (isAdditiveMeasure && totalMetric > 0) {
        val = Math.round((val / totalMetric) * 1000) / 10;
      }
      // Non-additive measures retain raw value to prevent invalid percentage division
    } else if (transform === "log") {
      val = Math.round(Math.log10(Math.max(0, val) + 1) * 100) / 100;
    }

    return {
      dimension: dimKey,
      group: b.group || dimKey,
      value: val,
      count: b.count,
      x: isHorizontal ? val : dimKey,
      y: isHorizontal ? dimKey : val,
      z: b.group,
      timestamp: b.minTimestamp,
    };
  });

  // 3. Sorting (fully implements desc, asc, alpha, and chrono)
  if (sortOrder === "desc") {
    result.sort((a, b) => b.value - a.value);
  } else if (sortOrder === "asc") {
    result.sort((a, b) => a.value - b.value);
  } else if (sortOrder === "alpha") {
    result.sort((a, b) => a.dimension.localeCompare(b.dimension));
  } else if (sortOrder === "chrono") {
    result.sort((a, b) => {
      const tsA = a.timestamp ?? 0;
      const tsB = b.timestamp ?? 0;
      if (tsA !== tsB) return tsA - tsB;
      return a.dimension.localeCompare(b.dimension);
    });
  }

  // Cumulative running total if requested
  if (transform === "cumulative") {
    let run = 0;
    result = result.map((r) => {
      run += r.value;
      const finalVal = Math.round(run * 10) / 10;
      return {
        ...r,
        value: finalVal,
        x: isHorizontal ? finalVal : r.dimension,
        y: isHorizontal ? r.dimension : finalVal,
      };
    });
  }

  // 4. Limit / Top N (do not truncate temporal time-series charts unless explicitly requested as a number)
  if (limit !== "all" && typeof limit === "number") {
    if (!isTemporalChart || config.limit !== undefined) {
      result = result.slice(0, limit);
    }
  }

  return result;
}
