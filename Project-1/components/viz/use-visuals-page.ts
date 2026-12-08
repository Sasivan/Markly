"use client";

import * as React from "react";
import { ACTIVITY_TIER_COLORS } from "@/lib/theme/palettes";
import {
  STORAGE_KEYS,
  getStorageJSON,
  getStorageNumber,
  removeStorageKey,
  setStorageJSON,
  setStorageNumber,
} from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import { RemoteWidgetStore, type VizChartType, type VizConfig } from "@/lib/viz";
import type { HomePlotConfig, HomeSiteConfig, HomeWidgetConfig, WidgetColSpan } from "@/components/home/home-layout-defaults";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { UniversalVisualConfig } from "./universal-visual-builder-modal";

export const INITIAL_CORE_VISUALS: VizConfig[] = [
  {
    version: 1,
    id: "core_bookmarks_monthly",
    title: "Monthly Ingestion Velocity",
    chartType: "area",
    dimension: "created_month",
    measure: "count",
    filters: {},
    sort: { by: "dimension", direction: "asc" },
    limit: 12,
    otherBucket: false,
  },
  {
    version: 1,
    id: "core_top_domains",
    title: "Ecosystem Domain Share",
    chartType: "bar",
    dimension: "domain",
    measure: "count",
    filters: {},
    sort: { by: "measure", direction: "desc" },
    limit: 8,
    otherBucket: true,
  },
  {
    version: 1,
    id: "core_folder_breakdown",
    title: "Top-Level Collection Distribution",
    chartType: "donut",
    dimension: "folder_top",
    measure: "count",
    filters: {},
    sort: { by: "measure", direction: "desc" },
    limit: 7,
    otherBucket: true,
  },
  {
    version: 1,
    id: "core_link_status",
    title: "Link Health Overview",
    chartType: "donut",
    dimension: "status",
    measure: "count",
    filters: {},
    sort: { by: "measure", direction: "desc" },
    limit: 4,
    otherBucket: false,
  },
  {
    version: 1,
    id: "core_tag_distribution",
    title: "Tag & Topic Spread",
    chartType: "donut",
    dimension: "tag",
    measure: "count",
    filters: {},
    sort: { by: "measure", direction: "desc" },
    limit: 8,
    otherBucket: true,
  },
  {
    version: 1,
    id: "core_most_visited_domains",
    title: "Most Visited Ecosystems",
    chartType: "horizontal_bar",
    dimension: "domain",
    measure: "sum_visits",
    filters: {},
    sort: { by: "measure", direction: "desc" },
    limit: 7,
    otherBucket: true,
  },
];

const STUDIO_IDS = [
  "studio_observable_plot",
  "studio_classic_charts",
  "studio_intel_systems",
  "studio_sites_matrix",
  "studio_folder_tree",
  "studio_knowledge_graph",
] as const;

const VALID_COL_SPANS = [2, 3, 4, 6, 8, 9, 12];

export interface ExportTargetVisual {
  id: string;
  title: string;
  kind: string;
  chartConfig?: VizConfig;
  plotConfig?: HomePlotConfig;
  siteConfig?: HomeSiteConfig;
  intelConfig?: UniversalVisualConfig["intelConfig"];
}

export interface PinVisualPayload {
  id: string;
  title: string;
  kind: string;
  chartConfig?: VizConfig;
  plotConfig?: HomePlotConfig;
  siteConfig?: HomeSiteConfig;
  intelConfig?: UniversalVisualConfig["intelConfig"];
}

function readStudioSpansFromStorage(): Record<string, WidgetColSpan> {
  const res: Record<string, WidgetColSpan> = {};
  for (const k of STUDIO_IDS) {
    const val = getStorageNumber(STORAGE_KEYS.boxColSpan(k));
    if (val !== null && VALID_COL_SPANS.includes(val)) {
      res[k] = val as WidgetColSpan;
    }
  }
  return res;
}

export function useVisualsPage({ bookmarks, folders }: { bookmarks: BookmarkWithDetails[]; folders: FolderType[] }) {
  const [builderOpen, setBuilderOpen] = React.useState(false);
  const [editingConfig, setEditingConfig] = React.useState<UniversalVisualConfig | null>(null);
  const [presetHubOpen, setPresetHubOpen] = React.useState(false);
  const [studioColSpans, setStudioColSpans] = React.useState<Record<string, WidgetColSpan>>(readStudioSpansFromStorage);
  const [graphDepth, setGraphDepth] = React.useState<number>(2);
  const [graphMode, setGraphMode] = React.useState<"global" | "folder">("global");
  const [selectedGraphFolder, setSelectedGraphFolder] = React.useState<string>("");
  const [exportTargetVisual, setExportTargetVisual] = React.useState<ExportTargetVisual | null>(null);
  const [exportDestination, setExportDestination] = React.useState<"universal" | "folder" | "page">("universal");
  const [exportFolderId, setExportFolderId] = React.useState<string>(folders[0]?.id || "");
  const [exportPageKey, setExportPageKey] = React.useState<string>("page_all");
  const [exportTabName, setExportTabName] = React.useState<string>("Overview");
  const [isNewTab, setIsNewTab] = React.useState<boolean>(false);
  const [newTabInput, setNewTabInput] = React.useState<string>("");
  const [exportSuccessMsg, setExportSuccessMsg] = React.useState<string | null>(null);
  const [customWidgets, setCustomWidgets] = React.useState<HomeWidgetConfig[]>([]);
  const [coreVisualsList, setCoreVisualsList] = React.useState<VizConfig[]>(() => {
    const parsed = getStorageJSON<VizConfig[]>(STORAGE_KEYS.coreVisualsList, INITIAL_CORE_VISUALS);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_CORE_VISUALS;
  });
  const [hiddenStudioUnits, setHiddenStudioUnits] = React.useState<string[]>(() =>
    getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, [])
  );

  const widgetStore = React.useMemo(() => new RemoteWidgetStore(), []);

  React.useEffect(() => {
    if (!exportTargetVisual) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportTargetVisual(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [exportTargetVisual]);

  React.useEffect(() => {
    let cancelled = false;
    widgetStore.loadWidgets().then((widgets) => {
      if (cancelled) return;
      setCustomWidgets(
        widgets.filter((w) => w.kind === "custom" || (typeof w.id === "string" && w.id.startsWith("custom:")))
      );
    });
    return () => {
      cancelled = true;
    };
  }, [widgetStore]);

  const handleStudioColSpanChange = (id: string, span: WidgetColSpan) => {
    setStudioColSpans((prev) => ({ ...prev, [id]: span }));
    setStorageNumber(STORAGE_KEYS.boxColSpan(id), span);
  };

  const tagData = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const bm of bookmarks) {
      for (const t of bm.tags || []) {
        const name = typeof t === "string" ? t : t.name;
        map.set(name, (map.get(name) || 0) + 1);
      }
    }
    const total = bookmarks.length || 1;
    return Array.from(map.entries())
      .map(([name, count]) => ({ tag: `#${name}`, rawName: name, count, percentage: Math.round((count / total) * 100) }))
      .sort((a, b) => b.count - a.count);
  }, [bookmarks]);

  const engagementData = React.useMemo(() => {
    let frequent = 0;
    let active = 0;
    let occasional = 0;
    let dormant = 0;
    let totalVisits = 0;
    for (const bm of bookmarks) {
      const v = bm.visitCount || 0;
      totalVisits += v;
      if (v >= 21) frequent++;
      else if (v >= 6) active++;
      else if (v >= 1) occasional++;
      else dormant++;
    }
    const total = bookmarks.length || 1;
    return {
      totalVisits,
      avgVisits: Math.round((totalVisits / total) * 10) / 10,
      dormantCount: dormant,
      tiers: [
        { key: "frequent", tier: "Frequent (21+)", count: frequent, percentage: Math.round((frequent / total) * 100), color: ACTIVITY_TIER_COLORS.frequent },
        { key: "active", tier: "Active (6–20)", count: active, percentage: Math.round((active / total) * 100), color: ACTIVITY_TIER_COLORS.active },
        { key: "occasional", tier: "Occasional (1–5)", count: occasional, percentage: Math.round((occasional / total) * 100), color: ACTIVITY_TIER_COLORS.occasional },
        { key: "dormant", tier: "Dormant (0)", count: dormant, percentage: Math.round((dormant / total) * 100), color: ACTIVITY_TIER_COLORS.dormantMuted },
      ],
    };
  }, [bookmarks]);

  const saveCoreVisuals = (updated: VizConfig[]) => {
    setCoreVisualsList(updated);
    setStorageJSON(STORAGE_KEYS.coreVisualsList, updated);
  };

  const handleHideStudioUnit = (unitId: string) => {
    setHiddenStudioUnits((prev) => {
      const next = [...prev, unitId];
      setStorageJSON(STORAGE_KEYS.hiddenVisualStudioUnits, next);
      return next;
    });
  };

  const handleRestoreStudioUnits = () => {
    setHiddenStudioUnits([]);
    removeStorageKey(STORAGE_KEYS.hiddenVisualStudioUnits);
  };

  React.useEffect(() => {
    const handleUnhide = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail;
      if (detail?.id) setHiddenStudioUnits((prev) => prev.filter((id) => id !== detail.id));
    };
    const handlePresetApplied = (e: Event) => {
      const data = (e as CustomEvent<{ hiddenStudioUnits?: string[]; studioColSpans?: Record<string, WidgetColSpan> }>).detail;
      setHiddenStudioUnits(data?.hiddenStudioUnits ?? []);
      if (data?.studioColSpans) setStudioColSpans((prev) => ({ ...prev, ...data.studioColSpans }));
    };
    const handleWorkspaceUpdated = () => {
      setHiddenStudioUnits(getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []));
      const res = readStudioSpansFromStorage();
      if (Object.keys(res).length > 0) setStudioColSpans((prev) => ({ ...prev, ...res }));
    };
    window.addEventListener("markly-unhide-studio-unit", handleUnhide);
    window.addEventListener("markly-visuals-preset-applied", handlePresetApplied);
    window.addEventListener("markly-workspace-updated", handleWorkspaceUpdated);
    window.addEventListener("storage", handleWorkspaceUpdated);
    return () => {
      window.removeEventListener("markly-unhide-studio-unit", handleUnhide);
      window.removeEventListener("markly-visuals-preset-applied", handlePresetApplied);
      window.removeEventListener("markly-workspace-updated", handleWorkspaceUpdated);
      window.removeEventListener("storage", handleWorkspaceUpdated);
    };
  }, []);

  const handlePinAnyVisual = async (visual: PinVisualPayload) => {
    try {
      const current = await widgetStore.loadWidgets();
      const customCount = current.filter((w) => w.kind === "custom" || (typeof w.id === "string" && w.id.startsWith("custom:"))).length;
      if (customCount >= 30) {
        setExportSuccessMsg("Maximum limit of 30 custom visuals reached. Please remove an existing visual first.");
        setTimeout(() => setExportSuccessMsg(null), 4000);
        return;
      }

      const isStudio = visual.id.startsWith("studio_") || visual.kind.endsWith("_studio");
      const newId = isStudio ? visual.id : `custom:${visual.kind}_${Date.now()}`;
      const newWidget: HomeWidgetConfig = {
        id: newId,
        label: visual.title,
        visible: true,
        kind: isStudio ? "studio" : "custom",
        category: visual.kind,
        colSpan: visual.kind === "graph" || visual.kind === "wall" || isStudio ? 12 : 6,
        span: visual.kind === "graph" || visual.kind === "wall" || isStudio ? "2" : "1",
        rowSpan: visual.kind === "graph" || visual.kind === "wall" || isStudio ? 2 : 1,
        plotConfig: visual.plotConfig,
        siteConfig: visual.siteConfig,
        chartConfig: visual.chartConfig,
        intelConfig: visual.intelConfig,
        vizConfig: visual.chartConfig
          ? { ...visual.chartConfig, plotConfig: visual.plotConfig, siteConfig: visual.siteConfig, intelConfig: visual.intelConfig }
          : {
              version: 1,
              id: newId,
              title: visual.title,
              chartType: (visual.kind as VizChartType) || "bar",
              dimension: "domain",
              measure: "count",
              filters: {},
              sort: { by: "measure", direction: "desc" },
              limit: 8,
              otherBucket: true,
              kind: visual.kind,
              plotConfig: visual.plotConfig,
              siteConfig: visual.siteConfig,
              intelConfig: visual.intelConfig,
            },
      };

      const updated = [newWidget, ...current.filter((w) => w.id !== newWidget.id)];
      await widgetStore.saveWidgets(updated);
      setStorageJSON(STORAGE_KEYS.homeWidgets, updated);
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
      setCustomWidgets(updated.filter((w) => w.kind === "custom" || (typeof w.id === "string" && w.id.startsWith("custom:"))));
      setExportSuccessMsg(`Pinned "${visual.title}" to Dashboard Home!`);
      setTimeout(() => setExportSuccessMsg(null), 3000);
    } catch (e) {
      clientLog.error("Pin to dashboard error", e);
    }
  };

  const handleSaveUniversalVisual = async (uConfig: UniversalVisualConfig) => {
    try {
      const cat = String(uConfig.category || "");
      if (["plot_studio", "chart_studio", "intel_studio", "sites_studio", "tree_studio"].includes(cat) || uConfig.id.startsWith("studio_")) {
        const studioId = uConfig.id.startsWith("studio_")
          ? uConfig.id
          : cat === "plot_studio"
          ? "studio_observable_plot"
          : cat === "chart_studio"
          ? "studio_classic_charts"
          : cat === "intel_studio"
          ? "studio_intel_systems"
          : cat === "tree_studio" || uConfig.id.includes("folder_tree")
          ? "studio_folder_tree"
          : "studio_sites_matrix";

        const existingHidden = getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []);
        setStorageJSON(STORAGE_KEYS.hiddenVisualStudioUnits, existingHidden.filter((i) => i !== studioId));
        setHiddenStudioUnits((prev) => prev.filter((i) => i !== studioId));
        setBuilderOpen(false);
        setEditingConfig(null);

        const current = await widgetStore.loadWidgets();
        const cleaned = current.filter((w) => !w.id.includes("studio_") && !w.label?.toLowerCase().includes("studio (22 variations)"));
        await widgetStore.saveWidgets(cleaned);
        setCustomWidgets(cleaned.filter((w) => w.kind === "custom" || (typeof w.id === "string" && w.id.startsWith("custom:"))));
        setTimeout(() => document.getElementById(studioId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
        return;
      }

      const current = await widgetStore.loadWidgets();
      const newId = uConfig.id.startsWith("custom:") ? uConfig.id : `custom:${uConfig.category}_${Date.now()}`;
      const newWidget: HomeWidgetConfig = {
        id: newId,
        label: uConfig.title,
        visible: true,
        kind: "custom",
        colSpan: uConfig.colSpan || 6,
        span: uConfig.rowSpan === 2 ? "2" : "1",
        rowSpan: uConfig.rowSpan || 1,
        icon: uConfig.icon,
        color: uConfig.color,
        category: uConfig.category,
        siteConfig: uConfig.siteConfig,
        plotConfig: uConfig.plotConfig,
        chartConfig: uConfig.chartConfig,
        intelConfig: uConfig.intelConfig,
        vizConfig: uConfig.chartConfig
          ? {
              ...uConfig.chartConfig,
              id: newId,
              title: uConfig.title,
              kind: uConfig.category,
              category: uConfig.category,
              plotConfig: uConfig.plotConfig,
              siteConfig: uConfig.siteConfig,
              intelConfig: uConfig.intelConfig,
            }
          : {
              version: 1,
              id: newId,
              title: uConfig.title,
              kind: uConfig.category,
              category: uConfig.category,
              chartType: (uConfig.category === "plot" ? "bar" : "bar") as VizChartType,
              dimension: "domain",
              measure: "count",
              filters: {},
              sort: { by: "measure", direction: "desc" },
              limit: 8,
              otherBucket: true,
              plotConfig: uConfig.plotConfig,
              siteConfig: uConfig.siteConfig,
              intelConfig: uConfig.intelConfig,
            },
      };

      const existsIndex = current.findIndex((w) => w.id === uConfig.id);
      const updated = existsIndex >= 0 ? current.map((w, idx) => (idx === existsIndex ? { ...w, ...newWidget } : w)) : [...current, newWidget];
      await widgetStore.saveWidgets(updated);
      setCustomWidgets(updated.filter((w) => w.kind === "custom" || (typeof w.id === "string" && w.id.startsWith("custom:"))));
      setBuilderOpen(false);
      setEditingConfig(null);
      setExportSuccessMsg(`Saved visual "${uConfig.title}" to Dashboard Home!`);
      setTimeout(() => setExportSuccessMsg(null), 3000);
    } catch (e) {
      clientLog.error("Save universal visual error", e);
    }
  };

  const handleDeleteWidget = async (id: string) => {
    try {
      const current = await widgetStore.loadWidgets();
      const filtered = current.filter((w) => w.id !== id);
      await widgetStore.saveWidgets(filtered);
      setCustomWidgets(filtered.filter((w) => w.kind === "custom" || (typeof w.id === "string" && w.id.startsWith("custom:"))));
    } catch {}
  };

  const handleExecuteExport = () => {
    if (!exportTargetVisual) return;
    const isUniversal = exportDestination === "universal";
    const destId = isUniversal ? "universal" : exportDestination === "folder" ? exportFolderId : exportPageKey;
    const destName = isUniversal
      ? "Universal (All Pages & Folders)"
      : exportDestination === "folder"
      ? folders.find((f) => f.id === exportFolderId)?.name || "Folder"
      : exportPageKey === "page_all"
      ? "All Sites"
      : exportPageKey === "page_favorites"
      ? "Favorites"
      : "Recent";

    const finalTabName = isNewTab ? newTabInput.trim() || "New Tab" : exportTabName || "Overview";
    const storageKey = isUniversal ? STORAGE_KEYS.universalFolderTabs : STORAGE_KEYS.folderTabs(destId);
    const tabs = getStorageJSON<Array<{ id: string; label: string; visuals: Record<string, unknown>[] }>>(storageKey, []);
    const list = Array.isArray(tabs) && tabs.length > 0 ? tabs : [{ id: "tab_default", label: "Overview", visuals: [] }];
    let targetTab = list.find((t) => t.label.toLowerCase() === finalTabName.toLowerCase());
    if (!targetTab) {
      targetTab = { id: `tab_${Date.now()}`, label: finalTabName, visuals: [] };
      list.push(targetTab);
    }
    targetTab.visuals.push({
      id: `${exportTargetVisual.kind}_${Date.now()}`,
      title: exportTargetVisual.title,
      kind: exportTargetVisual.kind,
      chartConfig: exportTargetVisual.chartConfig,
      plotConfig: exportTargetVisual.plotConfig,
      colSpan: exportTargetVisual.kind === "graph" || exportTargetVisual.kind === "wall" ? 12 : 6,
    });
    setStorageJSON(storageKey, list);
    if (isUniversal) {
      window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: list }));
    } else {
      setStorageJSON(STORAGE_KEYS.folderVisuals(destId), list[0].visuals);
    }
    window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    setExportTargetVisual(null);
    setExportSuccessMsg(`Exported "${exportTargetVisual.title}" to ${destName} › Tab: ${finalTabName}!`);
    setTimeout(() => setExportSuccessMsg(null), 3500);
  };

  return {
    builderOpen,
    setBuilderOpen,
    editingConfig,
    setEditingConfig,
    presetHubOpen,
    setPresetHubOpen,
    studioColSpans,
    handleStudioColSpanChange,
    graphDepth,
    setGraphDepth,
    graphMode,
    setGraphMode,
    selectedGraphFolder,
    setSelectedGraphFolder,
    exportTargetVisual,
    setExportTargetVisual,
    exportDestination,
    setExportDestination,
    exportFolderId,
    setExportFolderId,
    exportPageKey,
    setExportPageKey,
    exportTabName,
    setExportTabName,
    isNewTab,
    setIsNewTab,
    newTabInput,
    setNewTabInput,
    exportSuccessMsg,
    customWidgets,
    coreVisualsList,
    handleDeleteCoreVisual: (id: string) => saveCoreVisuals(coreVisualsList.filter((v) => v.id !== id)),
    handleRestoreCoreVisuals: () => saveCoreVisuals(INITIAL_CORE_VISUALS),
    hiddenStudioUnits,
    handleHideStudioUnit,
    handleRestoreStudioUnits,
    tagData,
    engagementData,
    handlePinAnyVisual,
    handleSaveUniversalVisual,
    handleDeleteWidget,
    handleExecuteExport,
  };
}
