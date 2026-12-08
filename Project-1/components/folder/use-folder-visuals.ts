"use client";

import * as React from "react";
import { ACTIVITY_TIER_COLORS } from "@/lib/theme/palettes";
import {
  STORAGE_KEYS,
  getStorageBoolean,
  getStorageJSON,
  hasStorageKey,
  removeStorageKey,
  setStorageBoolean,
  setStorageJSON,
  setStorageString,
} from "@/lib/storage";
import type { HomeSiteConfig, HomeWidgetConfig, WidgetColSpan } from "@/components/home/home-layout-defaults";
import type { WidgetItemLimit, WidgetViewMode } from "@/components/home/dashboard-widget-box";
import type { UniversalVisualConfig, VisualCategory } from "@/components/viz/universal-visual-builder-modal";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import {
  DEFAULT_TAB_LABEL,
  loadTabs,
  makeDefaultVisuals,
  persistTabs,
  type FolderFilter,
  type FolderTab,
  type TabVisual,
  type VisualKind,
} from "./folder-visual-types";

export interface PinVisualInput {
  id: string;
  title: string;
  kind?: string;
  category?: string;
  colSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  chartConfig?: TabVisual["chartConfig"];
  plotConfig?: TabVisual["plotConfig"];
  intelConfig?: TabVisual["intelConfig"];
  siteConfig?: TabVisual["siteConfig"];
}

export function useFolderVisuals({
  folderId,
  bookmarks,
  folders,
  activeFilter,
  onFilterChange,
}: {
  folderId: string;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  activeFilter: FolderFilter | null;
  onFilterChange: (filter: FolderFilter | null) => void;
}) {
  const [presetHubOpen, setPresetHubOpen] = React.useState(false);
  const [hasCustomDefaultTabs, setHasCustomDefaultTabs] = React.useState<boolean>(() =>
    hasStorageKey(STORAGE_KEYS.folderCustomDefaultTabs(folderId))
  );
  const [customDefaultSavedToast, setCustomDefaultSavedToast] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState<boolean>(() =>
    getStorageBoolean(STORAGE_KEYS.folderVizExpanded(folderId), true)
  );
  const [visualLimits, setVisualLimits] = React.useState<Record<string, WidgetItemLimit>>({});
  const [visualViewModes, setVisualViewModes] = React.useState<Record<string, WidgetViewMode>>({});
  const [isCustomScope, setIsCustomScope] = React.useState<boolean>(false);

  const [tabs, setTabs] = React.useState<FolderTab[]>(() =>
    loadTabs(folderId, makeDefaultVisuals(folderId, false), false)
  );
  const [activeTabId, setActiveTabId] = React.useState<string>(() => tabs[0]?.id ?? "tab_default");
  const [renamingTabId, setRenamingTabId] = React.useState<string | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [universalModalOpen, setUniversalModalOpen] = React.useState(false);
  const [editingUniversalConfig, setEditingUniversalConfig] = React.useState<UniversalVisualConfig | null>(null);
  const [selectedEngagementTier, setSelectedEngagementTier] = React.useState<string | null>(null);

  React.useEffect(() => {
    const stored = getStorageBoolean(STORAGE_KEYS.folderVizIsCustom(folderId), false);
    if (stored && !isCustomScope) {
      setIsCustomScope(true);
      return;
    }
    const loaded = loadTabs(folderId, makeDefaultVisuals(folderId, isCustomScope), isCustomScope);
    setTabs(loaded);
    setActiveTabId(loaded[0]?.id ?? "tab_default");
  }, [folderId, isCustomScope]);

  React.useEffect(() => {
    const handleUniversalUpdate = (e?: Event) => {
      if (isCustomScope) return;
      const detail = (e as CustomEvent<FolderTab[]> | undefined)?.detail;
      if (Array.isArray(detail)) {
        setTabs(detail);
      } else {
        setTabs(loadTabs(folderId, makeDefaultVisuals(folderId, false), false));
      }
    };
    const handleFolderTabsUpdate = (e?: Event) => {
      const detail = (e as CustomEvent<{ folderId?: string; tabs?: FolderTab[] }> | undefined)?.detail;
      if (detail?.folderId === folderId) {
        if (Array.isArray(detail.tabs)) setTabs(detail.tabs);
        else setTabs(loadTabs(folderId, makeDefaultVisuals(folderId, isCustomScope), isCustomScope));
      }
    };
    const handleFolderTabSwitched = (e?: Event) => {
      const detail = (e as CustomEvent<{ tabId?: string }> | undefined)?.detail;
      if (detail?.tabId) setActiveTabId(detail.tabId);
    };

    window.addEventListener("markly-universal-tabs-updated", handleUniversalUpdate);
    window.addEventListener("markly-folder-tabs-updated", handleFolderTabsUpdate);
    window.addEventListener("markly-folder-tab-switched", handleFolderTabSwitched);
    window.addEventListener("storage", handleUniversalUpdate);
    return () => {
      window.removeEventListener("markly-universal-tabs-updated", handleUniversalUpdate);
      window.removeEventListener("markly-folder-tabs-updated", handleFolderTabsUpdate);
      window.removeEventListener("markly-folder-tab-switched", handleFolderTabSwitched);
      window.removeEventListener("storage", handleUniversalUpdate);
    };
  }, [folderId, isCustomScope]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const updateTabs = (next: FolderTab[]) => {
    setTabs(next);
    persistTabs(folderId, next, isCustomScope);
  };

  const handleSetCustomDefaultTabs = () => {
    setStorageJSON(STORAGE_KEYS.folderCustomDefaultTabs(folderId), tabs);
    setHasCustomDefaultTabs(true);
    setCustomDefaultSavedToast(true);
    setTimeout(() => setCustomDefaultSavedToast(false), 2500);
  };

  const handleClearCustomDefaultTabs = () => {
    removeStorageKey(STORAGE_KEYS.folderCustomDefaultTabs(folderId));
    setHasCustomDefaultTabs(false);
  };

  const toggleExpanded = () => {
    setIsExpanded((prev) => {
      const next = !prev;
      setStorageBoolean(STORAGE_KEYS.folderVizExpanded(folderId), next);
      return next;
    });
  };

  const handleSetVisualLimit = (vizId: string, limit: WidgetItemLimit) => {
    setVisualLimits((prev) => ({ ...prev, [vizId]: limit }));
    setStorageString(STORAGE_KEYS.boxItemLimit(vizId), String(limit));
  };

  const handleSetVisualViewMode = (vizId: string, mode: WidgetViewMode) => {
    setVisualViewModes((prev) => ({ ...prev, [vizId]: mode }));
    setStorageString(STORAGE_KEYS.widgetView(vizId), mode);
  };

  const toggleVisualScope = () => {
    setIsCustomScope((prev) => {
      const next = !prev;
      setStorageBoolean(STORAGE_KEYS.folderVizIsCustom(folderId), next);
      const loaded = loadTabs(folderId, makeDefaultVisuals(folderId, next), next);
      setTabs(loaded);
      setActiveTabId(loaded[0]?.id ?? "tab_default");
      return next;
    });
  };

  const handleResetToStandardDefaults = () => {
    const defaults = makeDefaultVisuals(folderId, isCustomScope);
    updateTabs([{ id: "tab_default", label: DEFAULT_TAB_LABEL, visuals: defaults }]);
    setActiveTabId("tab_default");
  };

  const handleResetToCustomDefaultTabs = () => {
    const parsed = getStorageJSON<FolderTab[]>(STORAGE_KEYS.folderCustomDefaultTabs(folderId), []);
    if (Array.isArray(parsed) && parsed.length > 0) {
      updateTabs(parsed);
      setActiveTabId(parsed[0].id);
      return;
    }
    handleResetToStandardDefaults();
  };

  const handleAddTab = () => {
    const newId = `tab_${Date.now()}`;
    updateTabs([...tabs, { id: newId, label: `Tab ${tabs.length + 1}`, visuals: [] }]);
    setActiveTabId(newId);
  };

  const handleDeleteTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    const next = tabs.filter((t) => t.id !== tabId);
    updateTabs(next);
    if (activeTabId === tabId) setActiveTabId(next[0]?.id ?? "");
  };

  const startRename = (tab: FolderTab) => {
    setRenamingTabId(tab.id);
    setRenameValue(tab.label);
  };

  const commitRename = () => {
    if (!renamingTabId) return;
    updateTabs(tabs.map((t) => (t.id === renamingTabId ? { ...t, label: renameValue.trim() || t.label } : t)));
    setRenamingTabId(null);
  };

  const setTabVisuals = (tabId: string, visuals: TabVisual[]) => {
    updateTabs(tabs.map((t) => (t.id === tabId ? { ...t, visuals } : t)));
  };

  const handleDeleteVisual = (vizId: string) => {
    if (!activeTab) return;
    setTabVisuals(activeTab.id, activeTab.visuals.filter((v) => v.id !== vizId));
  };

  const handleVisualColSpanChange = (vizId: string, colSpan: WidgetColSpan) => {
    if (!activeTab) return;
    setTabVisuals(activeTab.id, activeTab.visuals.map((v) => (v.id === vizId ? { ...v, colSpan } : v)));
  };

  const handleOpenUniversalBuilder = (visual?: TabVisual) => {
    if (visual) {
      let cat: VisualCategory = "chart";
      if (visual.kind === "sites") cat = "sites";
      else if (visual.kind === "plot") cat = "plot";
      else if (visual.kind === "tags" || visual.kind === "engagement" || visual.kind === "wall" || visual.kind === "graph") {
        cat = "intel";
      }
      setEditingUniversalConfig({
        id: visual.id,
        title: visual.title,
        category: cat,
        colSpan: visual.colSpan || 6,
        siteConfig:
          visual.kind === "sites"
            ? {
                source: visual.siteFilter || "all",
                limit: visualLimits[visual.id] ?? 8,
                viewMode: visualViewModes[visual.id] ?? "grid",
                sortBy: "recent",
              }
            : undefined,
        plotConfig: visual.plotConfig,
        chartConfig: visual.chartConfig,
        intelConfig:
          cat === "intel"
            ? { type: (visual.kind as NonNullable<UniversalVisualConfig["intelConfig"]>["type"]) || "tags" }
            : undefined,
      });
    } else {
      setEditingUniversalConfig(null);
    }
    setUniversalModalOpen(true);
  };

  const handleSaveUniversalVisual = (config: UniversalVisualConfig) => {
    if (!activeTab) return;
    const exists = activeTab.visuals.find((v) => v.id === config.id);

    let kind: VisualKind = "chart";
    const cat = String(config.category || "");
    const cfgId = String(config.id || "");
    const cfgTitle = String(config.title || "");

    if (cat === "plot_studio" || cfgId === "studio_observable_plot" || cfgTitle.includes("Observable Plot")) kind = "plot_studio";
    else if (cat === "chart_studio" || cfgId === "studio_classic_charts" || cfgTitle.includes("Classic Charts")) kind = "chart_studio";
    else if (cat === "intel_studio" || cfgId === "studio_intel_systems" || cfgTitle.includes("Intelligence Systems") || cfgTitle.includes("Workspace Intelligence")) kind = "intel_studio";
    else if (cat === "sites_studio" || cfgId === "studio_sites_matrix" || cfgTitle.includes("Sites Matrix")) kind = "sites_studio";
    else if (cat === "tree_studio" || cfgId === "studio_folder_tree" || cfgTitle.includes("Folder Hierarchy") || cfgTitle.includes("Folder Tree")) kind = "tree_studio";
    else if (cat === "sites") kind = "sites";
    else if (cat === "plot") kind = "plot";
    else if (cat === "intel") kind = (config.intelConfig?.type as VisualKind) || "tags";

    const isStudio = ["plot_studio", "chart_studio", "intel_studio", "sites_studio", "tree_studio"].includes(kind);

    const updatedTabVisual: TabVisual = {
      id: isStudio ? (config.id.startsWith("studio_") ? config.id : `studio_${kind}`) : config.id,
      title: config.title,
      kind,
      colSpan: config.colSpan || (isStudio ? 12 : 6),
      rowSpan: config.rowSpan || (isStudio ? 2 : 1),
      siteFilter: config.siteConfig?.source === "favorites" ? "favorites" : config.siteConfig?.source === "recent" ? "recent" : "all",
      plotConfig: config.plotConfig,
      chartConfig: config.chartConfig,
      intelConfig: config.intelConfig,
      siteConfig: config.siteConfig,
    };

    if (config.siteConfig) {
      if (config.siteConfig.limit) handleSetVisualLimit(config.id, config.siteConfig.limit);
      if (config.siteConfig.viewMode) handleSetVisualViewMode(config.id, config.siteConfig.viewMode);
    }

    setTabVisuals(
      activeTab.id,
      exists ? activeTab.visuals.map((v) => (v.id === config.id ? updatedTabVisual : v)) : [...activeTab.visuals, updatedTabVisual]
    );
  };

  const handleSelectDomain = (domain: string) => {
    onFilterChange(
      activeFilter?.type === "domain" && activeFilter.value.toLowerCase() === domain.toLowerCase()
        ? null
        : { type: "domain", value: domain }
    );
  };

  const handleSelectTag = (tag: string) => {
    onFilterChange(
      activeFilter?.type === "tag" && activeFilter.value.toLowerCase() === tag.toLowerCase()
        ? null
        : { type: "tag", value: tag }
    );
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
    for (const bm of bookmarks) {
      const v = bm.visitCount || 0;
      if (v >= 21) frequent++;
      else if (v >= 6) active++;
      else if (v >= 1) occasional++;
      else dormant++;
    }
    const total = bookmarks.length || 1;
    return {
      tiers: [
        { key: "frequent", tier: "Frequent (21+)", count: frequent, percentage: Math.round((frequent / total) * 100), color: ACTIVITY_TIER_COLORS.frequent },
        { key: "active", tier: "Active (6–20)", count: active, percentage: Math.round((active / total) * 100), color: ACTIVITY_TIER_COLORS.active },
        { key: "occasional", tier: "Occasional (1–5)", count: occasional, percentage: Math.round((occasional / total) * 100), color: ACTIVITY_TIER_COLORS.occasional },
        { key: "dormant", tier: "Dormant (0)", count: dormant, percentage: Math.round((dormant / total) * 100), color: ACTIVITY_TIER_COLORS.dormant },
      ],
    };
  }, [bookmarks]);

  const activeTierBookmarks = React.useMemo(() => {
    if (!selectedEngagementTier) return [];
    return bookmarks.filter((bm) => {
      const v = bm.visitCount || 0;
      if (selectedEngagementTier === "frequent") return v >= 21;
      if (selectedEngagementTier === "active") return v >= 6 && v <= 20;
      if (selectedEngagementTier === "occasional") return v >= 1 && v <= 5;
      return v === 0;
    });
  }, [bookmarks, selectedEngagementTier]);

  const getSitesListForVisual = (siteFilterOrConfig?: string | HomeSiteConfig) => {
    let list = bookmarks.filter((b) => !b.isArchived);
    if (!siteFilterOrConfig) return list;

    if (typeof siteFilterOrConfig === "string") {
      if (siteFilterOrConfig === "favorites") return list.filter((b) => b.isFavorite);
      if (siteFilterOrConfig === "recent") {
        return [...list]
          .filter((b) => b.lastVisitedAt || b.lastClickedAt || (b.visitCount || 0) > 0)
          .sort(
            (a, b) =>
              new Date(b.lastClickedAt || b.lastVisitedAt || b.createdAt).getTime() -
              new Date(a.lastClickedAt || a.lastVisitedAt || a.createdAt).getTime()
          );
      }
      return list;
    }

    const cfg = siteFilterOrConfig;
    if (cfg.source === "favorites") list = list.filter((b) => b.isFavorite);
    else if (cfg.source === "recent") {
      list = [...list].sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
    } else if (cfg.source === "unsorted") {
      list = list.filter((b) => !b.folderId);
    } else if (cfg.source === "folder") {
      if (!cfg.folderId) return [];
      const folderIds = new Set<string>([cfg.folderId]);
      if (cfg.includeSubfolders) {
        const addChildren = (parentId: string) => {
          for (const f of folders) {
            if (f.parentId === parentId) {
              folderIds.add(f.id);
              addChildren(f.id);
            }
          }
        };
        addChildren(cfg.folderId);
      }
      list = list.filter((b) => b.folderId && folderIds.has(b.folderId));
    } else if (cfg.source === "tag") {
      if (!cfg.tag) return [];
      const targetTag = cfg.tag.toLowerCase();
      list = list.filter((b) => (b.tags || []).some((t) => (typeof t === "string" ? t : t.name).toLowerCase() === targetTag));
    }

    const sort = cfg.sort || cfg.sortBy || "recent";
    if (sort === "recent") list.sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
    else if (sort === "created") list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    else if (sort === "visits") list.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
    else if (sort === "alpha" || sort === "title") list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    return list;
  };

  const handlePinStudioToHome = (visual: PinVisualInput) => {
    const list = getStorageJSON<HomeWidgetConfig[]>(STORAGE_KEYS.homeWidgets, []);
    const isStudio = Boolean(
      visual.kind?.includes("studio") ||
        visual.title?.includes("Studio") ||
        visual.category?.includes("studio") ||
        visual.id?.startsWith("studio_")
    );
    const targetId = isStudio
      ? visual.id?.startsWith("studio_")
        ? visual.id
        : `studio_${visual.kind}_${Date.now()}`
      : `custom:${visual.kind || "chart"}_${Date.now()}`;

    const next = list.filter((w) => w.id !== targetId && w.id !== visual.id);
    next.unshift({
      id: targetId,
      label: visual.title,
      visible: true,
      kind: isStudio ? "studio" : "custom",
      category: visual.kind || (isStudio ? "plot_studio" : "chart"),
      colSpan: visual.colSpan || 12,
      rowSpan: visual.rowSpan || 2,
      chartConfig: visual.chartConfig,
      plotConfig: visual.plotConfig,
      intelConfig: visual.intelConfig,
      siteConfig: visual.siteConfig,
      vizConfig: visual.chartConfig,
    });
    setStorageJSON(STORAGE_KEYS.homeWidgets, next);
    window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
  };

  const handlePinStudioToFolder = (visual: PinVisualInput) => {
    const key = isCustomScope ? STORAGE_KEYS.folderTabs(folderId) : STORAGE_KEYS.universalFolderTabs;
    const raw = getStorageJSON<FolderTab[]>(key, []);
    const tbs: FolderTab[] =
      Array.isArray(raw) && raw.length > 0 ? raw : [{ id: "tab_default", label: DEFAULT_TAB_LABEL, visuals: [] }];
    const isStudio = Boolean(
      visual.kind?.includes("studio") ||
        visual.title?.includes("Studio") ||
        visual.category?.includes("studio") ||
        visual.id?.startsWith("studio_")
    );
    const targetId = isStudio
      ? visual.id?.startsWith("studio_")
        ? visual.id
        : `studio_${visual.kind}_${Date.now()}`
      : `viz_${Date.now()}`;
    const existing = (tbs[0].visuals || []).filter((v) => v.id !== targetId && v.id !== visual.id);
    tbs[0] = {
      ...tbs[0],
      visuals: [
        {
          id: targetId,
          title: visual.title,
          kind: visual.kind as VisualKind,
          colSpan: visual.colSpan || 12,
          rowSpan: visual.rowSpan || 2,
          chartConfig: visual.chartConfig,
          plotConfig: visual.plotConfig,
          intelConfig: visual.intelConfig,
          siteConfig: visual.siteConfig,
        },
        ...existing,
      ],
    };
    setStorageJSON(key, tbs);
    window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated"));
    window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
  };

  return {
    presetHubOpen,
    setPresetHubOpen,
    hasCustomDefaultTabs,
    customDefaultSavedToast,
    isExpanded,
    toggleExpanded,
    visualLimits,
    visualViewModes,
    isCustomScope,
    setIsCustomScope,
    toggleVisualScope,
    tabs,
    setTabs,
    activeTabId,
    setActiveTabId,
    activeTab,
    renamingTabId,
    setRenamingTabId,
    renameValue,
    setRenameValue,
    universalModalOpen,
    setUniversalModalOpen,
    editingUniversalConfig,
    selectedEngagementTier,
    setSelectedEngagementTier,
    handleSetCustomDefaultTabs,
    handleClearCustomDefaultTabs,
    handleSetVisualLimit,
    handleSetVisualViewMode,
    handleResetToStandardDefaults,
    handleResetToCustomDefaultTabs,
    handleAddTab,
    handleDeleteTab,
    startRename,
    commitRename,
    setTabVisuals,
    handleDeleteVisual,
    handleVisualColSpanChange,
    handleOpenUniversalBuilder,
    handleSaveUniversalVisual,
    handleSelectDomain,
    handleSelectTag,
    tagData,
    engagementData,
    activeTierBookmarks,
    getSitesListForVisual,
    handlePinStudioToHome,
    handlePinStudioToFolder,
  };
}
