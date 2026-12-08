import { BRAND_COLORS, DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import { STORAGE_KEYS, getStorageString } from "@/lib/storage";
import type { WidgetItemLimit, WidgetViewMode } from "./dashboard-widget-box";
import type {
  HomeVizConfig,
  HomeWidgetConfig,
  WidgetColSpan,
} from "./home-layout-modal";
import type { UniversalVisualConfig } from "@/components/viz/universal-visual-builder-modal";

export function parseSavedColSpan(id: string, fallback?: WidgetColSpan): WidgetColSpan | undefined {
  const savedCol = getStorageString(STORAGE_KEYS.boxColSpan(id));
  if (savedCol) {
    const val = Number(savedCol);
    if ([2, 3, 4, 6, 8, 9, 12].includes(val)) return val as WidgetColSpan;
  }
  return fallback;
}

export function parseSavedRowSpan(id: string, fallback?: 1 | 2): 1 | 2 | undefined {
  const savedRow = getStorageString(STORAGE_KEYS.boxRowSpan(id));
  if (savedRow) {
    const rVal = Number(savedRow);
    if (rVal === 1 || rVal === 2) return rVal as 1 | 2;
  }
  return fallback;
}

export function normalizeStoredWidget(p: HomeWidgetConfig): HomeWidgetConfig {
  const colSpan = parseSavedColSpan(p.id, p.colSpan);
  const rowSpan = parseSavedRowSpan(p.id, p.rowSpan);
  const pId = String(p.id || "");
  const pLabel = String(p.label || "");

  if (
    pId.startsWith("custom:studio_") ||
    pId.startsWith("studio_") ||
    pLabel.includes("Studio (18 Variations)") ||
    pLabel.includes("Studio (22 Variations)") ||
    pLabel.includes("Intelligence Systems Studio") ||
    pLabel.includes("Sites Matrix Reference") ||
    pLabel.includes("Folder Hierarchy") ||
    pLabel.includes("Folder Tree") ||
    pId.includes("folder_tree")
  ) {
    const cleanId = pId.replace(/^custom:/, "");
    const cat =
      cleanId.includes("observable_plot") || pLabel.includes("Observable Plot")
        ? "plot_studio"
        : cleanId.includes("classic_charts") || pLabel.includes("Classic Charts")
        ? "chart_studio"
        : cleanId.includes("intel_systems") || cleanId.includes("intel_suite") || pLabel.includes("Intelligence Systems")
        ? "intel_studio"
        : cleanId.includes("folder_tree") || pLabel.includes("Folder Hierarchy") || pLabel.includes("Folder Tree")
        ? "tree_studio"
        : "sites_studio";
    return {
      ...p,
      id: cleanId,
      kind: "studio",
      category: cat,
      colSpan: colSpan ?? p.colSpan ?? 12,
      rowSpan: rowSpan ?? p.rowSpan ?? 2,
    };
  }

  return { ...p, colSpan: colSpan ?? p.colSpan, rowSpan: rowSpan ?? p.rowSpan };
}

export function buildUniversalConfigForBuiltin(
  widgetId: string,
  w: HomeWidgetConfig | undefined,
  widgetViews: Record<string, WidgetViewMode>,
  widgetItemLimits: Record<string, WidgetItemLimit>
): UniversalVisualConfig {
  const chartPresets: Record<string, { title: string; colSpan: WidgetColSpan; cfg: HomeVizConfig }> = {
    analytics_velocity: {
      title: "Activity Velocity Momentum",
      colSpan: w?.colSpan || 12,
      cfg: {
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
      },
    },
    analytics_domains: {
      title: "Top Web Ecosystems",
      colSpan: w?.colSpan || 4,
      cfg: {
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
      },
    },
    analytics_radar: {
      title: "Collection Distribution",
      colSpan: w?.colSpan || 4,
      cfg: {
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
      },
    },
    analytics_tags: {
      title: "Tag Distribution Donut",
      colSpan: w?.colSpan || 4,
      cfg: {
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
      },
    },
  };

  if (chartPresets[widgetId]) {
    return {
      id: widgetId,
      title: chartPresets[widgetId].title,
      category: "chart",
      colSpan: chartPresets[widgetId].colSpan,
      rowSpan: w?.rowSpan || 1,
      chartConfig: chartPresets[widgetId].cfg,
    };
  }

  if (widgetId === "tags" || widgetId === "spectrum" || widgetId === "heatmap") {
    return {
      id: widgetId,
      title:
        widgetId === "tags"
          ? "Workspace Topics & Tags"
          : widgetId === "spectrum"
          ? "Inactivity Dot Spectrum"
          : "365-Day Activity Heatmap",
      category: "intel",
      colSpan: w?.colSpan || (widgetId === "tags" ? 6 : 12),
      rowSpan: w?.rowSpan || 1,
      intelConfig: { type: widgetId === "tags" ? "tags" : widgetId === "spectrum" ? "engagement" : "heatmap" },
    };
  }

  const siteMap: Record<
    string,
    { title: string; source: "all" | "favorites" | "recent" | "unsorted"; icon: string; color: string }
  > = {
    favorites: { title: "Starred Favorites", source: "favorites", icon: "star", color: BRAND_COLORS.amber },
    recent: { title: "Recently Visited", source: "recent", icon: "history", color: DEFAULT_FOLDER_COLOR },
    unsorted: { title: "Inbox / Unsorted", source: "unsorted", icon: "inbox", color: BRAND_COLORS.purple },
  };
  const meta = siteMap[widgetId] || {
    title: "Quick Access",
    source: "all" as const,
    icon: "compass",
    color: DEFAULT_FOLDER_COLOR,
  };
  const vm = widgetViews[widgetId] || "grid";
  const siteLayout = vm === "cards" ? "grid" : vm === "compact" ? "list" : vm;

  return {
    id: widgetId,
    title: meta.title,
    category: "sites",
    colSpan: w?.colSpan || 4,
    rowSpan: w?.rowSpan || 1,
    icon: meta.icon,
    color: meta.color,
    siteConfig: {
      source: meta.source,
      limit: widgetItemLimits[widgetId] || 8,
      viewMode: siteLayout,
      sortBy: widgetId === "recent" || widgetId === "favorites" ? "recent" : "visits",
    },
  };
}
