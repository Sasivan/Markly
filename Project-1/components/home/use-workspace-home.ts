"use client";

import * as React from "react";
import { bookmarksApi } from "@/lib/api";
import { BRAND_COLORS, DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import type { WidgetItemLimit, WidgetViewMode } from "./dashboard-widget-box";
import {
  DEFAULT_HOME_WIDGETS,
  type HomeVizConfig,
  type HomeWidgetConfig,
  type HomeWidgetKey,
  type HomeWidgetKind,
  type WidgetColSpan,
} from "./home-layout-modal";
import type { UniversalVisualConfig } from "@/components/viz/universal-visual-builder-modal";
import { RemoteWidgetStore, type VizChartType } from "@/lib/viz";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";
import { STORAGE_KEYS, getStorageJSON, getStorageNumber, removeStorageKey, setStorageJSON, setStorageNumber } from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import {
  buildUniversalConfigForBuiltin,
  normalizeStoredWidget,
  parseSavedColSpan,
} from "./home-widget-presets";

type FolderWithLegacyParent = Folder & { parent_id?: string | null };

export function useWorkspaceHome({
  bookmarks,
  folders,
  onRefreshData,
  onRecordVisit,
}: {
  bookmarks: BookmarkWithDetails[];
  folders: Folder[];
  onRefreshData?: () => void;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
}) {
  const widgetStore = React.useMemo(() => new RemoteWidgetStore(), []);

  const [homeWidgets, setHomeWidgets] = React.useState<HomeWidgetConfig[]>(() => {
    const parsed = getStorageJSON<HomeWidgetConfig[] | null>(STORAGE_KEYS.homeWidgets, null);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map(normalizeStoredWidget);
    }
    return DEFAULT_HOME_WIDGETS;
  });

  const [layoutModalOpen, setLayoutModalOpen] = React.useState(false);
  const [presetHubOpen, setPresetHubOpen] = React.useState(false);
  const [universalModalOpen, setUniversalModalOpen] = React.useState(false);
  const [editingUniversalConfig, setEditingUniversalConfig] = React.useState<UniversalVisualConfig | null>(null);
  const [homeSearch, setHomeSearch] = React.useState("");
  const [homeNotice, setHomeNotice] = React.useState<string | null>(null);

  const [widgetViews, setWidgetViews] = React.useState<Record<string, WidgetViewMode>>(() =>
    getStorageJSON<Record<string, WidgetViewMode>>(STORAGE_KEYS.homeWidgetViews, {
      folders: "grid",
      recent: "list",
      favorites: "grid",
      unsorted: "compact",
    })
  );

  const [widgetItemLimits, setWidgetItemLimits] = React.useState<Record<string, WidgetItemLimit>>(() =>
    getStorageJSON<Record<string, WidgetItemLimit>>(STORAGE_KEYS.widgetItemLimits, {})
  );

  const [inactiveThreshold, setInactiveThresholdState] = React.useState<number>(
    () => getStorageNumber(STORAGE_KEYS.forgottenThreshold, { min: 1, max: 90 }) ?? 30
  );

  const setInactiveThreshold = React.useCallback((val: number) => {
    setInactiveThresholdState(val);
    setStorageNumber(STORAGE_KEYS.forgottenThreshold, val);
  }, []);

  const homeSearchResults = React.useMemo(() => {
    const q = homeSearch.toLowerCase().trim();
    if (!q) return [];
    return bookmarks
      .filter((bm) => !bm.isArchived)
      .filter((bm) => {
        const matchText = [
          bm.title || "",
          bm.domain || "",
          bm.url || "",
          bm.description || "",
          bm.notes || "",
          ...(bm.tags || []).map((t) => (typeof t === "string" ? t : t.name)),
        ]
          .join(" ")
          .toLowerCase();
        return matchText.includes(q);
      });
  }, [bookmarks, homeSearch]);

  const handleSetWidgetView = (widgetId: string, mode: WidgetViewMode) => {
    setWidgetViews((prev) => {
      const next = { ...prev, [widgetId]: mode };
      setStorageJSON(STORAGE_KEYS.homeWidgetViews, next);
      return next;
    });
  };

  const handleSetWidgetLimit = (widgetId: string, limit: WidgetItemLimit) => {
    setWidgetItemLimits((prev) => {
      const next = { ...prev, [widgetId]: limit };
      setStorageJSON(STORAGE_KEYS.widgetItemLimits, next);
      return next;
    });
  };

  const persistHomeWidgets = React.useCallback((next: HomeWidgetConfig[]) => {
    setStorageJSON(STORAGE_KEYS.homeWidgets, next);
  }, []);

  const handleMoveWidget = (id: HomeWidgetKey, direction: "up" | "down") => {
    setHomeWidgets((prev) => {
      const idx = prev.findIndex((w) => w.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      persistHomeWidgets(copy);
      return copy;
    });
  };

  const handleWidgetColSpanChange = (id: string, newColSpan: WidgetColSpan) => {
    setHomeWidgets((prev) => {
      const next = prev.map((w) =>
        w.id === id ? { ...w, colSpan: newColSpan, span: (newColSpan === 12 ? "2" : "1") as "1" | "2" } : w
      );
      persistHomeWidgets(next);
      return next;
    });
  };

  const handleWidgetRowSpanChange = (id: string, newRowSpan: 1 | 2) => {
    setHomeWidgets((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, rowSpan: newRowSpan } : w));
      persistHomeWidgets(next);
      return next;
    });
  };

  const handleToggleWidgetSpan = (id: HomeWidgetKey) => {
    setHomeWidgets((prev) => {
      const next = prev.map((w) => {
        if (w.id !== id) return w;
        const curr = w.colSpan ?? (w.span === "2" ? 12 : 6);
        const nextSpan: WidgetColSpan = curr === 12 ? 6 : 12;
        return { ...w, colSpan: nextSpan, span: (nextSpan === 12 ? "2" : "1") as "1" | "2" };
      });
      persistHomeWidgets(next);
      return next;
    });
  };

  const handleWidgetDragStart = (e: React.DragEvent, id: HomeWidgetKey) => {
    e.dataTransfer.setData("application/x-markly-widget", id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleWidgetDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleWidgetDrop = (e: React.DragEvent, targetId: HomeWidgetKey) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData("application/x-markly-widget") as HomeWidgetKey;
    if (!sourceId || sourceId === targetId) return;

    setHomeWidgets((prev) => {
      const sourceIdx = prev.findIndex((w) => w.id === sourceId);
      const targetIdx = prev.findIndex((w) => w.id === targetId);
      if (sourceIdx === -1 || targetIdx === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(sourceIdx, 1);
      copy.splice(targetIdx, 0, moved);
      persistHomeWidgets(copy);
      return copy;
    });
  };

  const handleSaveWidgets = (newWidgets: HomeWidgetConfig[]) => {
    setHomeWidgets(newWidgets);
    persistHomeWidgets(newWidgets);
    widgetStore.saveWidgets(newWidgets);
  };

  const handleResetWidgets = () => {
    setHomeWidgets(DEFAULT_HOME_WIDGETS);
    persistHomeWidgets(DEFAULT_HOME_WIDGETS);
    widgetStore.saveWidgets(DEFAULT_HOME_WIDGETS);
  };

  const handleDuplicateCustomWidget = (widget: HomeWidgetConfig) => {
    if (!widget.vizConfig) return;
    const customCount = homeWidgets.filter((w) => w.kind === "custom" || w.id.startsWith("custom:")).length;
    if (customCount >= 30) {
      setHomeNotice("Maximum limit of 30 custom visuals reached. Please remove an existing visual first.");
      setTimeout(() => setHomeNotice(null), 4000);
      return;
    }
    const duplicatedConfig: HomeVizConfig = {
      ...widget.vizConfig,
      id: `viz_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: `${widget.vizConfig.title} (Copy)`,
    };
    const newWidget: HomeWidgetConfig = {
      id: `custom:${duplicatedConfig.id}`,
      label: duplicatedConfig.title,
      visible: true,
      kind: "custom",
      vizConfig: duplicatedConfig,
      colSpan: widget.colSpan || 6,
      span: widget.span || "1",
    };
    setHomeWidgets((prev) => {
      const idx = prev.findIndex((w) => w.id === widget.id);
      const copy = [...prev];
      if (idx !== -1) copy.splice(idx + 1, 0, newWidget);
      else copy.push(newWidget);
      widgetStore.saveWidgets(copy);
      return copy;
    });
  };

  const handleDeleteCustomWidget = (widgetId: string) => {
    setHomeWidgets((prev) => {
      const filtered = prev.filter((w) => w.id !== widgetId);
      widgetStore.saveWidgets(filtered);
      persistHomeWidgets(filtered);
      removeStorageKey(STORAGE_KEYS.boxColSpan(widgetId));
      removeStorageKey(STORAGE_KEYS.boxHeight(widgetId));
      removeStorageKey(STORAGE_KEYS.boxCollapsed(widgetId));
      window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
      return filtered;
    });
  };

  const handleEditBuiltinWidget = (widgetId: string) => {
    const w = homeWidgets.find((x) => x.id === widgetId);
    setEditingUniversalConfig(buildUniversalConfigForBuiltin(widgetId, w, widgetViews, widgetItemLimits));
    setUniversalModalOpen(true);
  };

  const handleEditCustomWidget = (widget: HomeWidgetConfig) => {
    const vc = widget.vizConfig;
    const rawChartType = vc?.chartType as string | undefined;
    let cat: UniversalVisualConfig["category"] = "chart";
    if (rawChartType === "sites" || vc?.siteConfig || widget.siteConfig) cat = "sites";
    else if (rawChartType === "plot" || vc?.plotConfig || widget.plotConfig) cat = "plot";
    else if (rawChartType === "tags" || rawChartType === "wall" || rawChartType === "graph" || widget.intelConfig) cat = "intel";

    setEditingUniversalConfig({
      id: widget.id,
      title: widget.label,
      category: cat,
      colSpan: widget.colSpan || 6,
      rowSpan: widget.rowSpan || 1,
      siteConfig: widget.siteConfig || vc?.siteConfig,
      plotConfig: widget.plotConfig || vc?.plotConfig,
      chartConfig: widget.chartConfig || vc,
      intelConfig: widget.intelConfig || vc?.intelConfig || (cat === "intel" ? { type: (rawChartType as "tags" | "wall" | "graph") || "tags" } : undefined),
    });
    setUniversalModalOpen(true);
  };

  const handleSaveUniversalVisual = (config: UniversalVisualConfig) => {
    if (["folders", "favorites", "recent", "unsorted"].includes(config.id)) {
      if (config.siteConfig?.limit) handleSetWidgetLimit(config.id, config.siteConfig.limit);
      if (config.siteConfig?.viewMode) handleSetWidgetView(config.id, config.siteConfig.viewMode);
      if (config.colSpan) handleWidgetColSpanChange(config.id, config.colSpan);
      if (config.rowSpan) handleWidgetRowSpanChange(config.id, config.rowSpan);
      return;
    }

    const isStudio =
      config.category === "plot_studio" ||
      config.category === "chart_studio" ||
      config.category === "intel_studio" ||
      config.category === "sites_studio" ||
      config.id.startsWith("studio_") ||
      config.id.includes("studio") ||
      config.title?.includes("Studio");

    let vizConfig: HomeVizConfig | undefined;
    if (config.category === "chart" && config.chartConfig) {
      vizConfig = config.chartConfig;
    } else if (config.category === "plot") {
      vizConfig = {
        version: 1,
        id: config.id,
        title: config.title,
        chartType: "bar",
        kind: "plot",
        dimension: "domain",
        measure: "count",
        filters: {},
        sort: { by: "measure", direction: "desc" },
        limit: 8,
        otherBucket: true,
        plotConfig: config.plotConfig,
      };
    } else if (config.category === "intel") {
      vizConfig = {
        version: 1,
        id: config.id,
        title: config.title,
        chartType: (config.intelConfig?.type as VizChartType) || "bar",
        kind: config.intelConfig?.type || "tags",
        dimension: "domain",
        measure: "count",
        filters: {},
        sort: { by: "measure", direction: "desc" },
        limit: 8,
        otherBucket: false,
        intelConfig: config.intelConfig,
      };
    } else if (!isStudio) {
      vizConfig = {
        version: 1,
        id: config.id,
        title: config.title,
        chartType: "bar",
        kind: "sites",
        dimension: "domain",
        measure: "count",
        filters: {},
        sort: { by: "measure", direction: "desc" },
        limit: typeof config.siteConfig?.limit === "number" ? config.siteConfig.limit : 8,
        otherBucket: false,
        siteConfig: config.siteConfig,
      };
    }

    const widgetId = isStudio
      ? config.id.startsWith("studio_")
        ? config.id
        : `studio_${config.category}_${Date.now()}`
      : config.id.startsWith("custom:")
      ? config.id
      : `custom:${config.id}`;

    const newWidget: HomeWidgetConfig = {
      id: widgetId,
      label: config.title,
      visible: true,
      kind: isStudio ? "studio" : "custom",
      category: config.category,
      span: "2",
      colSpan: config.colSpan || 12,
      rowSpan: config.rowSpan || 2,
      chartConfig: config.chartConfig,
      intelConfig: config.intelConfig,
      plotConfig: config.plotConfig,
      siteConfig: config.siteConfig,
      vizConfig,
    };

    const filtered = homeWidgets.filter(
      (w) => w.id !== widgetId && w.id !== `custom:${widgetId}` && w.id !== config.id
    );
    handleSaveWidgets([newWidget, ...filtered]);
  };

  React.useEffect(() => {
    let cancelled = false;
    const loadWidgetsAsync = async () => {
      try {
        const parsed = (await widgetStore.loadWidgets()) as HomeWidgetConfig[] | null;
        if (cancelled) return;
        if (Array.isArray(parsed) && parsed.length > 0) {
          const merged: HomeWidgetConfig[] = [];
          for (const p of parsed) {
            const isStudio = p.kind === "studio" || p.id.startsWith("studio_") || Boolean(p.category?.includes("studio"));
            const isCustom = p.kind === "custom" || p.id.startsWith("custom:");
            if (isStudio || isCustom) {
              merged.push({
                ...p,
                kind: isStudio ? ("studio" as HomeWidgetKind) : "custom",
                span: p.span ?? (isStudio ? "2" : "1"),
                colSpan: (p.colSpan as WidgetColSpan) ?? (isStudio ? 12 : 6),
                rowSpan: p.rowSpan ?? (isStudio ? 2 : 1),
              });
              continue;
            }
            const def = DEFAULT_HOME_WIDGETS.find((d) => d.id === p.id);
            if (def) {
              const colSpan = parseSavedColSpan(p.id, p.colSpan);
              merged.push({
                ...def,
                visible: p.visible ?? true,
                span: p.span ?? def.span ?? "1",
                colSpan: (colSpan as WidgetColSpan) ?? def.colSpan ?? (p.span === "2" ? 12 : 6),
              });
            }
          }
          const finalMerged = merged.length === 0 && parsed.length === 0 ? DEFAULT_HOME_WIDGETS : merged;
          setHomeWidgets((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(finalMerged)) return prev;
            persistHomeWidgets(finalMerged);
            return finalMerged;
          });
        }
      } catch {}
    };
    loadWidgetsAsync();

    const handleWorkspaceUpdated = () => loadWidgetsAsync();
    window.addEventListener("markly-workspace-updated", handleWorkspaceUpdated);
    window.addEventListener("markly-home-widgets-updated", handleWorkspaceUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("markly-workspace-updated", handleWorkspaceUpdated);
      window.removeEventListener("markly-home-widgets-updated", handleWorkspaceUpdated);
    };
  }, [widgetStore, persistHomeWidgets]);

  const handleSiteVisit = React.useCallback(
    async (bm: BookmarkWithDetails) => {
      if (onRecordVisit) {
        onRecordVisit(bm);
        return;
      }
      try {
        bm.visitCount = (bm.visitCount || 0) + 1;
        const now = Date.now();
        bm.lastVisitedAt = now;
        bm.lastClickedAt = now;
        await bookmarksApi.recordVisit(bm.id);
        onRefreshData?.();
      } catch (e) {
        clientLog.error("Visit error:", e);
      }
    },
    [onRecordVisit, onRefreshData]
  );

  const folderCollectionsCount = React.useMemo(
    () => folders.filter((f) => f.id !== "__UNSORTED__" && !f.id.startsWith("fld_unsorted_")).length,
    [folders]
  );
  const totalFavoritesCount = React.useMemo(
    () => bookmarks.filter((b) => b.isFavorite && !b.isArchived).length,
    [bookmarks]
  );
  const quickAccessList = React.useMemo(() => {
    const unarchived = bookmarks.filter((b) => !b.isArchived);
    const activeAndFavs = unarchived.filter((b) => (b.visitCount || 0) > 0 || b.isFavorite);
    if (activeAndFavs.length > 0) {
      return activeAndFavs.sort(
        (a, b) =>
          (b.visitCount || 0) - (a.visitCount || 0) ||
          (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0) ||
          b.createdAt - a.createdAt
      );
    }
    return [...unarchived].sort((a, b) => b.createdAt - a.createdAt);
  }, [bookmarks]);

  const recentlyVisited = React.useMemo(
    () =>
      [...bookmarks]
        .filter((b) => !b.isArchived && Boolean(b.lastClickedAt || b.lastVisitedAt))
        .sort(
          (a, b) =>
            Math.max(b.lastClickedAt || 0, b.lastVisitedAt || 0) -
            Math.max(a.lastClickedAt || 0, a.lastVisitedAt || 0)
        ),
    [bookmarks]
  );

  const favorites = React.useMemo(() => bookmarks.filter((b) => b.isFavorite && !b.isArchived), [bookmarks]);
  const unsortedBookmarks = React.useMemo(
    () =>
      bookmarks.filter(
        (b) => !b.isArchived && (!b.folderId || b.folderId === "__UNSORTED__" || b.folderId.startsWith("fld_unsorted_"))
      ),
    [bookmarks]
  );

  const topTags = React.useMemo(() => {
    const map = new Map<string, { count: number; color: string }>();
    for (const bm of bookmarks) {
      if (bm.isArchived) continue;
      for (const t of bm.tags || []) {
        const existing = map.get(t.name) || { count: 0, color: t.color || DEFAULT_FOLDER_COLOR };
        map.set(t.name, { count: existing.count + 1, color: t.color || DEFAULT_FOLDER_COLOR });
      }
    }
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [bookmarks]);

  const totalCount = bookmarks.filter((b) => !b.isArchived).length;
  const reachableCount = bookmarks.filter((b) => !b.isArchived && b.status !== "dead").length;
  const healthPercent = totalCount > 0 ? Math.round((reachableCount / totalCount) * 100) : 100;

  const formatTimeAgo = React.useCallback((timestamp: string | number | Date | null | undefined) => {
    if (timestamp == null) return "";
    const ms =
      typeof timestamp === "number"
        ? timestamp
        : timestamp instanceof Date
          ? timestamp.getTime()
          : Number(timestamp) || Date.parse(String(timestamp));
    if (!Number.isFinite(ms)) return "";
    const diff = Math.max(0, Date.now() - ms);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 30) return `${days}d ago`;
    return new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }, []);

  const getParentName = React.useCallback(
    (bm: BookmarkWithDetails) => {
      if (!bm.folderId) return "Unsorted";
      const current = folders.find((f) => f.id === bm.folderId);
      if (!current) return bm.folderName || "Unsorted";
      const pid = current.parentId ?? (current as FolderWithLegacyParent).parent_id;
      if (pid) {
        const parent = folders.find((f) => f.id === pid);
        if (parent) return parent.name;
      }
      return current.name;
    },
    [folders]
  );

  return {
    homeWidgets,
    layoutModalOpen,
    setLayoutModalOpen,
    presetHubOpen,
    setPresetHubOpen,
    universalModalOpen,
    setUniversalModalOpen,
    editingUniversalConfig,
    setEditingUniversalConfig,
    homeSearch,
    setHomeSearch,
    homeSearchResults,
    homeNotice,
    widgetViews,
    widgetItemLimits,
    inactiveThreshold,
    setInactiveThreshold,
    folderCollectionsCount,
    totalFavoritesCount,
    quickAccessList,
    recentlyVisited,
    favorites,
    unsortedBookmarks,
    topTags,
    totalCount,
    healthPercent,
    handleSetWidgetView,
    handleSetWidgetLimit,
    handleEditBuiltinWidget,
    handleEditCustomWidget,
    handleSaveUniversalVisual,
    handleMoveWidget,
    handleWidgetColSpanChange,
    handleWidgetRowSpanChange,
    handleToggleWidgetSpan,
    handleWidgetDragStart,
    handleWidgetDragOver,
    handleWidgetDrop,
    handleDuplicateCustomWidget,
    handleDeleteCustomWidget,
    handleSaveWidgets,
    handleResetWidgets,
    handleSiteVisit,
    formatTimeAgo,
    getParentName,
  };
}
