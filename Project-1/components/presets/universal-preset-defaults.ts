"use client";

import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import type { VisualKind } from "@/components/folder/folder-visual-analytics";
import type { VizConfig } from "@/lib/viz";

export type PresetCategory = "home" | "folder" | "visuals" | "search" | "box";

export interface FolderTabVisualItem {
  id: string;
  title: string;
  label?: string;
  kind?: VisualKind;
  category?: string;
  siteFilter?: "all" | "favorites" | "recent";
  colSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  siteConfig?: unknown;
  plotConfig?: unknown;
  chartConfig?: VizConfig;
  intelConfig?: unknown;
}

export interface FolderPresetTab {
  id: string;
  label: string;
  visuals: FolderTabVisualItem[];
}

export interface UniversalPresetItem {
  id: string;
  name: string;
  description?: string;
  category: PresetCategory;
  tabRef?: "T1" | "T2" | "T3" | "T4";
  isDefault?: boolean;
  createdAt: number;
  updatedAt?: number;
  sourceContext?: {
    surface?: string;
    folderName?: string;
    tabName?: string;
    folderScope?: string;
    captureMode?: "all_tabs" | "active_tab" | string;
  };
  data: unknown;
}

export function formatPresetTimestamp(timestamp?: number): string {
  if (!timestamp) return "Default template";
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDays = Math.floor(diffHour / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function saveUniversalPreset(item: Omit<UniversalPresetItem, "createdAt">): void {
  if (typeof window === "undefined") return;
  try {
    const list = getStorageJSON<UniversalPresetItem[]>(STORAGE_KEYS.universalPresetsHub, []);
    const entry: UniversalPresetItem = {
      ...item,
      createdAt: Date.now(),
    };
    const updated = [entry, ...list.filter((p) => p.id !== item.id)];
    setStorageJSON(STORAGE_KEYS.universalPresetsHub, updated);
    window.dispatchEvent(new CustomEvent("markly-preset-hub-updated"));
  } catch (e) {
    clientLog.error("saveUniversalPreset error", e);
  }
}

export const DEFAULT_HOME_PRESETS: UniversalPresetItem[] = [
  {
    id: "preset_home_balanced",
    name: "Balanced Hub (Default)",
    description: "Standard layout with quick access, folders, favorites, momentum velocity and domains.",
    category: "home",
    isDefault: true,
    createdAt: 1700000000000,
    data: null,
  },
  {
    id: "preset_home_analytics",
    name: "Analytics & Plots Heavy",
    description: "Focus on data visualization: Observable plots, ecosystem charts, velocity momentum.",
    category: "home",
    createdAt: 1700000001000,
    data: [
      { id: "analytics_velocity", visible: true, span: "2", colSpan: 12, rowSpan: 1 },
      { id: "analytics_domains", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "analytics_radar", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "analytics_tags", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "recent", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "favorites", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "folders", visible: true, span: "2", colSpan: 12, rowSpan: 1 },
    ],
  },
  {
    id: "preset_home_minimal",
    name: "Minimalist Focus",
    description: "Ultra clean: Fast quick access and starred bookmarks only.",
    category: "home",
    createdAt: 1700000002000,
    data: [
      { id: "favorites", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "recent", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "folders", visible: true, span: "2", colSpan: 12, rowSpan: 1 },
    ],
  },
  {
    id: "preset_home_executive",
    name: "Executive Command Bento (Curated)",
    description: "Curated high-utility executive bento: Velocity momentum, ecosystems, starred sites, recent visits, folders, tags, and Observable studio.",
    category: "home",
    createdAt: 1700000003000,
    data: [
      { id: "analytics_velocity", visible: true, span: "2", colSpan: 12, rowSpan: 1 },
      { id: "analytics_domains", visible: true, span: "1", colSpan: 4, rowSpan: 1 },
      { id: "favorites", visible: true, span: "1", colSpan: 4, rowSpan: 1 },
      { id: "recent", visible: true, span: "1", colSpan: 4, rowSpan: 1 },
      { id: "folders", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "tags", visible: true, span: "1", colSpan: 6, rowSpan: 1 },
      { id: "studio_observable_plot", label: "Observable Plot Layered Graphics Studio (22 Variations)", visible: true, span: "2", colSpan: 12, rowSpan: 2, kind: "studio", category: "plot_studio" },
    ],
  },
];

export const DEFAULT_FOLDER_PRESETS: UniversalPresetItem[] = [
  {
    id: "preset_folder_overview",
    name: "Full Analytics & Sites (Default)",
    description: "Sites list, tag distribution, activity spectrum, favicon wall, and force graph.",
    category: "folder",
    isDefault: true,
    createdAt: 1700000000000,
    data: null,
  },
  {
    id: "preset_folder_curated_suite",
    name: "Research & Intelligence Suite (Curated Universal)",
    description: "Optimal multi-tab space utilization: 1) Sites Matrix, 2) Knowledge Graph & Spectrum, 3) Observable Graphics & Classic Charts.",
    category: "folder",
    createdAt: 1700000001000,
    data: [
      {
        id: "tab_overview",
        label: "Overview & Reference Matrix",
        visuals: [
          { id: "studio_sites_matrix", title: "Sites Matrix Reference Studio", kind: "sites_studio", colSpan: 12, rowSpan: 2 },
          { id: "sites_quick", title: "Quick Access Sites", kind: "sites", siteFilter: "all", colSpan: 6, rowSpan: 1 },
          { id: "sites_starred", title: "Starred Folder Sites", kind: "sites", siteFilter: "favorites", colSpan: 6, rowSpan: 1 },
        ],
      },
      {
        id: "tab_intelligence",
        label: "Deep Intelligence & Graph",
        visuals: [
          { id: "viz_graph", title: "Knowledge Graph Master Suite", kind: "graph", colSpan: 12, rowSpan: 2, intelConfig: { type: "graph", graphDepth: 2 } },
          { id: "viz_spectrum", title: "Engagement Spectrum", kind: "engagement", colSpan: 6, rowSpan: 1 },
          { id: "viz_tags", title: "Topic Frequency & Distribution", kind: "tags", colSpan: 6, rowSpan: 1 },
        ],
      },
      {
        id: "tab_visuals",
        label: "Observable Studio & Charts",
        visuals: [
          { id: "studio_observable_plot", title: "Observable Plot Layered Graphics Studio (22 Variations)", kind: "plot_studio", colSpan: 12, rowSpan: 2 },
          { id: "studio_classic_charts", title: "Classic Charts Layered Studio (18 Variations)", kind: "chart_studio", colSpan: 12, rowSpan: 2 },
        ],
      },
    ],
  },
  {
    id: "preset_folder_graph_heavy",
    name: "Knowledge Graph Matrix",
    description: "Large force-directed Obsidian graph with depth 3 and tag cloud.",
    category: "folder",
    createdAt: 1700000002000,
    data: [
      { id: "viz_graph", title: "Folder Knowledge Graph", kind: "graph", colSpan: 12, rowSpan: 2 },
      { id: "viz_tags", title: "Tag Cloud Spectrum", kind: "tags", colSpan: 6, rowSpan: 1 },
      { id: "viz_sites", title: "Sites in Collection", kind: "sites", colSpan: 6, rowSpan: 1 },
    ],
  },
];

export const DEFAULT_SEARCH_PRESETS: UniversalPresetItem[] = [
  {
    id: "preset_search_starred",
    name: "Starred Resources & Repositories",
    description: "Filter all favorite bookmarks and starred tools across workspace.",
    category: "search",
    createdAt: 1700000000000,
    data: { query: "is:favorite" },
  },
  {
    id: "preset_search_docs",
    name: "Developer Documentation & Specs",
    description: "Filter all bookmarks tagged with docs, api, or reference.",
    category: "search",
    createdAt: 1700000001000,
    data: { query: "tag:docs" },
  },
];

export const DEFAULT_VISUALS_PRESETS: UniversalPresetItem[] = [
  {
    id: "preset_visuals_full",
    name: "Full Analytics & Studios Suite",
    description: "Complete studio lineup: Observable Plot, Classic Charts, Intelligence Systems, Sites Matrix, and Folder Tree.",
    category: "visuals",
    createdAt: 1700000000000,
    data: { hiddenStudioUnits: [] },
  },
  {
    id: "preset_visuals_charts",
    name: "Pure Data & Charts Focus",
    description: "Focus purely on quantitative metrics: Observable Plot and Classic Charts layered variations.",
    category: "visuals",
    createdAt: 1700000001000,
    data: { hiddenStudioUnits: ["studio_intel_systems", "studio_knowledge_graph"] },
  },
  {
    id: "preset_visuals_hierarchy",
    name: "Intelligence & Tree Structure",
    description: "Hierarchy and relations focused: Folder Collections Tree, Obsidian Knowledge Graph, and Matrix.",
    category: "visuals",
    createdAt: 1700000002000,
    data: { hiddenStudioUnits: ["studio_classic_charts"] },
  },
];

export const DEFAULT_BOX_PRESETS: UniversalPresetItem[] = [
  {
    id: "preset_box_t1_matrix",
    name: "Bento Sites Matrix",
    description: "T1 Sites Reference box with cards layout and quick navigation.",
    category: "box",
    tabRef: "T1",
    createdAt: 1700000000000,
    data: {
      id: "studio_sites_matrix",
      title: "Sites Matrix Reference Studio",
      category: "sites_studio",
      kind: "sites_studio",
      colSpan: 12,
      rowSpan: 2,
    },
  },
  {
    id: "preset_box_t2_plot",
    name: "Observable Ranked BarX Plot",
    description: "T2 Observable Plot Grammar of Graphics with Tableau 10 scale.",
    category: "box",
    tabRef: "T2",
    createdAt: 1700000001000,
    data: {
      id: "studio_observable_plot",
      title: "Observable Plot Layered Graphics Studio (22 Variations)",
      category: "plot_studio",
      kind: "plot_studio",
      colSpan: 12,
      rowSpan: 2,
    },
  },
  {
    id: "preset_box_t3_classic",
    name: "Classic Domain Breakdown",
    description: "T3 Multi-pattern Classic Charts with 18 variations.",
    category: "box",
    tabRef: "T3",
    createdAt: 1700000002000,
    data: {
      id: "studio_classic_charts",
      title: "Classic Charts Layered Studio (18 Variations)",
      category: "chart_studio",
      kind: "chart_studio",
      colSpan: 12,
      rowSpan: 2,
    },
  },
  {
    id: "preset_box_t4_intel",
    name: "Workspace Intelligence Systems",
    description: "T4 Obsidian Force Graph, Tag Heatmap, and Spectrum Suite.",
    category: "box",
    tabRef: "T4",
    createdAt: 1700000003000,
    data: {
      id: "studio_intel_systems",
      title: "Workspace Intelligence Systems Studio (7 Variations)",
      category: "intel_studio",
      kind: "intel_studio",
      colSpan: 12,
      rowSpan: 2,
    },
  },
  {
    id: "preset_box_t5_tree",
    name: "Folder Hierarchy & Collections Tree",
    description: "T5 Universal resizable collections tree: full hierarchy, site counts, search, and navigation.",
    category: "box",
    tabRef: "T1",
    createdAt: 1700000004000,
    data: {
      id: "studio_folder_tree",
      title: "Folder Hierarchy & Collections Tree",
      category: "tree_studio",
      kind: "tree_studio",
      colSpan: 12,
      rowSpan: 2,
    },
  },
];

export const ALL_BUILTIN_PRESETS: UniversalPresetItem[] = [
  ...DEFAULT_HOME_PRESETS,
  ...DEFAULT_FOLDER_PRESETS,
  ...DEFAULT_BOX_PRESETS,
  ...DEFAULT_SEARCH_PRESETS,
  ...DEFAULT_VISUALS_PRESETS,
];

export const DEFAULT_FOLDER_TABS_FALLBACK: FolderPresetTab[] = [
  {
    id: "tab_default",
    label: "Overview",
    visuals: [
      { id: "studio_observable_plot", title: "Observable Plot Layered Graphics Studio (22 Variations)", kind: "plot_studio", colSpan: 12, rowSpan: 2 },
      { id: "studio_intel_systems", title: "Workspace Intelligence Systems Studio (7 Variations)", kind: "intel_studio", colSpan: 12, rowSpan: 2 },
      { id: "studio_classic_charts", title: "Classic Charts Layered Studio (18 Variations)", kind: "chart_studio", colSpan: 12, rowSpan: 2 },
      { id: "studio_sites_matrix", title: "Sites Matrix Reference Studio", kind: "sites_studio", colSpan: 12, rowSpan: 2 },
    ],
  },
];
