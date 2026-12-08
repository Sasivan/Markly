import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import type { VizConfig } from "@/lib/viz";
import { STORAGE_KEYS, getStorageJSON, setStorageJSON, setStorageString } from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import type { UniversalVisualConfig, VisualBuilderState } from "./builder-state";

export interface StoredTabVisual {
  id: string;
  [key: string]: unknown;
}

export interface StoredTabItem {
  id: string;
  label: string;
  visuals?: StoredTabVisual[];
}

export function buildUniversalVisualConfig(
  state: VisualBuilderState,
  plotMeta: { requiresGroup?: boolean },
  previewChartConfig: VizConfig,
  existingId?: string
): UniversalVisualConfig {
  const finalId = existingId || `viz_${Date.now()}`;
  const builtConfig: UniversalVisualConfig = {
    id: finalId,
    title: state.title.trim() || "Visual Box",
    category: state.activeTab,
    colSpan: state.colSpan,
    rowSpan: state.rowSpan,
    icon: state.icon,
    color: state.color,
  };

  if (state.activeTab === "sites") {
    builtConfig.siteConfig = {
      source: state.siteSource,
      folderId: state.siteSource === "folder" ? state.selectedFolderId : undefined,
      includeSubfolders: state.siteSource === "folder" ? state.siteIncludeSubfolders : undefined,
      tag: state.siteSource === "tag" ? state.selectedTag : undefined,
      limit: state.siteLimit,
      viewMode: state.siteViewMode,
      sortBy: state.siteSortBy,
      accentColor: state.color || STUDIO_ACCENTS.sitesMatrix,
      icon: state.icon || "compass",
    };
  } else if (state.activeTab === "plot") {
    builtConfig.plotConfig = {
      type: state.plotType,
      dimension: state.plotDimension,
      measure: state.plotMeasure,
      group: plotMeta.requiresGroup ? state.plotGroup : "none",
      transform: state.plotTransform,
      sortOrder: state.plotSortOrder,
      limit: state.plotLimit,
      colorScheme: state.plotColorScheme,
      curve: state.plotCurve,
      showGrid: state.plotShowGrid,
      showTip: state.plotShowTip,
      showLegend: state.plotShowLegend,
      crosshair: true,
      fill: state.color || STUDIO_ACCENTS.observableDefault,
      stroke: state.color || STUDIO_ACCENTS.observableDefault,
      filters: {
        folderId: state.filterFolderId,
        minVisits: state.filterMinVisits,
        onlyFavorites: state.filterOnlyFavorites,
        onlyAlive: state.filterOnlyAlive,
        excludeArchived: state.filterExcludeArchived,
        protocol: state.filterProtocol,
      },
    };
  } else if (state.activeTab === "chart") {
    builtConfig.chartConfig = {
      ...previewChartConfig,
      id: finalId,
      title: state.title.trim() || "Classic Chart",
    };
  } else if (state.activeTab === "intel") {
    builtConfig.intelConfig = {
      type: state.intelType,
      folderId: state.intelScopeFolderId !== "all" ? state.intelScopeFolderId : undefined,
      graphDepth: state.intelGraphDepth,
      tagLimit: state.intelTagLimit,
      minTagCount: state.intelMinTagCount,
      tagSort: state.intelTagSort,
      wallLimit: state.intelWallLimit,
      wallSort: state.intelWallSort,
      wallDensity: state.intelWallDensity,
      onlyFavorites: state.intelOnlyFavorites,
      onlyAlive: state.intelOnlyAlive,
      excludeArchived: state.intelExcludeArchived,
    };
  }

  return builtConfig;
}

export function dispatchVisualConfigToDestination(
  config: UniversalVisualConfig,
  opts: {
    targetDestination: string;
    targetTabMode: "existing" | "custom_new";
    customTabName: string;
    selectedTargetTabId: string;
  }
) {
  if (typeof window === "undefined") return;

  try {
    const isStudio =
      config.category === "plot_studio" ||
      config.category === "chart_studio" ||
      config.category === "intel_studio" ||
      config.category === "sites_studio" ||
      config.id.startsWith("studio_");

    const targetId = isStudio ? config.id.replace(/^custom:/, "") : config.id;
    const targetKind = config.category;

    if (opts.targetDestination === "home" || opts.targetDestination === "visuals") {
      const list = getStorageJSON<Array<Record<string, unknown>>>(STORAGE_KEYS.homeWidgets, []).filter(
        (w) => w.id !== targetId && w.id !== `custom:${targetId}` && w.id !== config.id
      );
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
      setStorageJSON(STORAGE_KEYS.homeWidgets, list);
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));

      if (opts.targetDestination === "visuals") {
        const hidden = getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []);
        if (hidden.length > 0) {
          setStorageJSON(
            STORAGE_KEYS.hiddenVisualStudioUnits,
            hidden.filter((i) => i !== targetId && i !== config.id)
          );
        }
        window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: targetId } }));
        window.dispatchEvent(new CustomEvent("markly-visuals-preset-applied", { detail: { unhiddenId: targetId } }));
      }
    } else if (opts.targetDestination === "universal_folders" || opts.targetDestination.startsWith("folder:")) {
      const folderId = opts.targetDestination.startsWith("folder:")
        ? opts.targetDestination.replace("folder:", "")
        : null;
      const key = folderId ? STORAGE_KEYS.folderTabs(folderId) : STORAGE_KEYS.universalFolderTabs;
      let tabs = getStorageJSON<StoredTabItem[]>(key, []);
      if (!Array.isArray(tabs) || tabs.length === 0) {
        tabs = folderId ? getStorageJSON<StoredTabItem[]>(STORAGE_KEYS.universalFolderTabs, []) : [];
      }
      if (!Array.isArray(tabs) || tabs.length === 0) {
        tabs = [{ id: "tab_default", label: "Overview", visuals: [] }];
      }

      let targetTab: StoredTabItem;
      if (opts.targetTabMode === "custom_new" && opts.customTabName.trim()) {
        targetTab = { id: `tab_custom_${Date.now()}`, label: opts.customTabName.trim(), visuals: [] };
        tabs.push(targetTab);
        if (folderId) setStorageString(STORAGE_KEYS.folderVizIsCustom(folderId), "true");
      } else {
        targetTab = tabs.find((t) => t.id === opts.selectedTargetTabId) || tabs[0];
      }

      targetTab.visuals = (targetTab.visuals || []).filter((v) => v.id !== targetId && v.id !== config.id);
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
      setStorageJSON(key, tabs);

      if (folderId) {
        window.dispatchEvent(new CustomEvent(`markly-folder-tabs-updated-${folderId}`, { detail: tabs }));
      } else {
        window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: tabs }));
      }
      window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: targetTab.id } }));
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    }
  } catch (err) {
    clientLog.error("Failed to dispatch visual to destination", err);
  }
}
