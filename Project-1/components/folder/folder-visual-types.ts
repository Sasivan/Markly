import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import type { HomePlotConfig, HomeSiteConfig } from "@/components/home/home-layout-defaults";
import type { UniversalVisualConfig } from "@/components/viz/builder-types";
import type { VizChartType, VizConfig, VizDimension, VizMeasure } from "@/lib/viz";
import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";

export interface FolderFilter {
  type: "domain" | "status" | "tag" | "folder";
  value: string;
}

export type VisualKind =
  | "chart"
  | "tags"
  | "engagement"
  | "wall"
  | "graph"
  | "plot"
  | "heatmap"
  | "plot_studio"
  | "chart_studio"
  | "intel_studio"
  | "sites_studio"
  | "tree_studio"
  | "sites";

export interface TabVisual {
  id: string;
  title: string;
  kind?: VisualKind;
  chartConfig?: VizConfig;
  plotConfig?: HomePlotConfig;
  intelConfig?: UniversalVisualConfig["intelConfig"];
  siteConfig?: HomeSiteConfig;
  colSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  siteFilter?: "all" | "favorites" | "recent";
  graphDepth?: number;
  chartType?: VizChartType;
  dimension?: VizDimension;
  measure?: VizMeasure;
}

export interface FolderTab {
  id: string;
  label: string;
  visuals: TabVisual[];
}

export const DEFAULT_TAB_LABEL = "Overview";

export function makeDefaultVisuals(folderId: string, isCustom = false): TabVisual[] {
  const isUniv = !isCustom || folderId === "universal";
  const idPrefix = isUniv ? "univ" : `fld_${folderId}`;
  return [
    {
      id: `${idPrefix}_domain`,
      title: "Domain Breakdown",
      kind: "chart",
      colSpan: 4,
      chartConfig: {
        version: 1,
        id: `${idPrefix}_domain`,
        title: "Domain Breakdown",
        chartType: "bar",
        dimension: "domain",
        measure: "count",
        filters: {},
        sort: { by: "measure", direction: "desc" },
        limit: 8,
        otherBucket: true,
      },
    },
    {
      id: `${idPrefix}_tags`,
      title: "Tag Frequency & Cloud",
      kind: "tags",
      colSpan: 4,
    },
    {
      id: `${idPrefix}_status`,
      title: "Link Health Status",
      kind: "chart",
      colSpan: 4,
      chartConfig: {
        version: 1,
        id: `${idPrefix}_status`,
        title: "Link Health Status",
        chartType: "donut",
        dimension: "status",
        measure: "count",
        filters: {},
        sort: { by: "measure", direction: "desc" },
        limit: 4,
        otherBucket: false,
      },
    },
  ];
}

export function normalizeVisual(raw: Record<string, unknown>): TabVisual {
  const vId = String(raw.id || "");
  const vKind = String(raw.kind || raw.category || "");
  const vTitle = String(raw.title || raw.label || "");
  const v = raw as Partial<TabVisual> & { label?: string; category?: string };

  if (vId === "studio_observable_plot" || vKind === "plot_studio" || vId.includes("observable_plot") || vTitle.includes("Observable Plot")) {
    return { ...v, id: "studio_observable_plot", title: v.title || "Observable Plot Layered Graphics Studio (22 Variations)", kind: "plot_studio", colSpan: v.colSpan || 12, rowSpan: v.rowSpan || 2 };
  }
  if (vId === "studio_classic_charts" || vKind === "chart_studio" || vId.includes("classic_charts") || vTitle.includes("Classic Charts")) {
    return { ...v, id: "studio_classic_charts", title: v.title || "Classic Charts Layered Studio (18 Variations)", kind: "chart_studio", colSpan: v.colSpan || 12, rowSpan: v.rowSpan || 2 };
  }
  if (vId === "studio_intel_systems" || vKind === "intel_studio" || vId.includes("intel_systems") || vId.includes("intel_suite") || vTitle.includes("Intelligence Systems")) {
    return { ...v, id: "studio_intel_systems", title: v.title || "Workspace Intelligence Systems Studio (7 Variations)", kind: "intel_studio", colSpan: v.colSpan || 12, rowSpan: v.rowSpan || 2 };
  }
  if (vId === "studio_sites_matrix" || vKind === "sites_studio" || vId.includes("sites_matrix") || vTitle.includes("Sites Matrix")) {
    return { ...v, id: "studio_sites_matrix", title: v.title || "Sites Matrix Reference Studio", kind: "sites_studio", colSpan: v.colSpan || 12, rowSpan: v.rowSpan || 2 };
  }
  if (vId === "studio_folder_tree" || vKind === "tree_studio" || vKind === "tree" || vId.includes("folder_tree") || vTitle.includes("Folder Hierarchy") || vTitle.includes("Folder Tree")) {
    return { ...v, id: "studio_folder_tree", title: v.title || "Folder Hierarchy & Collections Tree", kind: "tree_studio", colSpan: v.colSpan || 12, rowSpan: v.rowSpan || 2 };
  }

  if (v.kind) return v as TabVisual;
  if (vId.startsWith("heatmap_") || v.chartType === ("heatmap" as VizChartType) || v.intelConfig?.type === "heatmap") {
    return { id: vId, title: v.title || "Activity Heatmap", kind: "heatmap", intelConfig: v.intelConfig, colSpan: v.colSpan || 12 };
  }
  if (vId.startsWith("plot_") || v.chartType === ("plot" as VizChartType)) {
    return { id: vId, title: v.title || "Observable Plot", kind: "plot", plotConfig: v.plotConfig, colSpan: v.colSpan || 6 };
  }
  if (vId.startsWith("tags_") || v.chartType === ("tags" as VizChartType)) {
    return { id: vId, title: v.title || "Tag Frequency", kind: "tags", colSpan: v.colSpan || 6 };
  }
  if (vId.startsWith("engagement_") || v.chartType === ("engagement" as VizChartType)) {
    return { id: vId, title: v.title || "Engagement Spectrum", kind: "engagement", colSpan: v.colSpan || 6 };
  }
  if (vId.startsWith("wall_") || v.chartType === ("wall" as VizChartType)) {
    return { id: vId, title: v.title || "Favicon Wall", kind: "wall", colSpan: v.colSpan || 12 };
  }
  if (vId.startsWith("graph_") || v.chartType === ("graph" as VizChartType)) {
    return { id: vId, title: v.title || "Knowledge Graph", kind: "graph", colSpan: v.colSpan || 12 };
  }
  if (vId.startsWith("sites_") || vKind === "sites") {
    return { id: vId, title: v.title || "Quick Access Sites", kind: "sites", siteFilter: v.siteFilter || "all", colSpan: v.colSpan || 6 };
  }
  return {
    id: vId || `viz_${Date.now()}`,
    title: v.title || "Visual Chart",
    kind: "chart",
    chartConfig: v.chartConfig || (raw as unknown as VizConfig),
    colSpan: v.colSpan || 6,
  };
}

export function loadTabs(folderId: string, defaultVisuals: TabVisual[], isCustomScope = false): FolderTab[] {
  if (typeof window === "undefined") {
    return [{ id: "tab_default", label: DEFAULT_TAB_LABEL, visuals: defaultVisuals }];
  }
  const storageKey = isCustomScope ? STORAGE_KEYS.folderTabs(folderId) : STORAGE_KEYS.universalFolderTabs;
  const parsed = getStorageJSON<Array<{ id: string; label: string; visuals?: Record<string, unknown>[] }>>(storageKey, []);
  if (Array.isArray(parsed) && parsed.length > 0) {
    return parsed.map((t) => ({
      id: t.id,
      label: t.label,
      visuals: (t.visuals || []).map(normalizeVisual),
    }));
  }

  const legacy = getStorageJSON<Record<string, unknown>[]>(STORAGE_KEYS.folderVisuals(folderId), []);
  if (Array.isArray(legacy) && legacy.length > 0) {
    return [{ id: "tab_default", label: DEFAULT_TAB_LABEL, visuals: legacy.map(normalizeVisual) }];
  }

  return [{ id: "tab_default", label: DEFAULT_TAB_LABEL, visuals: defaultVisuals }];
}

export function persistTabs(folderId: string, tabs: FolderTab[], isCustomScope = false) {
  if (typeof window === "undefined") return;
  const storageKey = isCustomScope ? STORAGE_KEYS.folderTabs(folderId) : STORAGE_KEYS.universalFolderTabs;
  setStorageJSON(storageKey, tabs);
  if (!isCustomScope) {
    window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: tabs }));
  }
  window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
}
