"use client";

import * as React from "react";
import { ResizableDialog, ModalFormatControls } from "@/components/ui/resizable-dialog";
import { DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Activity, AlertCircle, BarChart3, ChevronDown, ChevronUp, Compass, Layers, Sliders } from "lucide-react";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import { UniversalColorPicker } from "@/components/ui/universal-color-picker";
import { UniversalIconPicker } from "@/components/ui/universal-icon-picker";
import type { VizConfig } from "@/lib/viz";
import { computePlotData } from "@/lib/viz/plot-engine";
import {
  CLASSIC_CHART_CATALOG,
  CURATED_INTEL_CATALOG,
  CURATED_PLOT_CATALOG,
  T1_DISPLAY_LAYOUTS,
  filterAndSortT1Sites,
  filterIntelBookmarks,
  validateT1Config,
  validateT2Config,
  validateT3Config,
  validateT4Config,
} from "@/lib/viz/builder-catalog";
import {
  createInitialBuilderState,
  visualBuilderReducer,
  type UniversalVisualConfig,
  type VisualCategory,
} from "./builder-state";
import {
  buildUniversalVisualConfig,
  dispatchVisualConfigToDestination,
  type StoredTabItem,
} from "./builder-dispatch";
import { BuilderT1Panel } from "./builder-t1-panel";
import { BuilderT2Panel } from "./builder-t2-panel";
import { BuilderT3Panel } from "./builder-t3-panel";
import { BuilderT4Panel } from "./builder-t4-panel";
import { BuilderPreviewPane } from "./builder-preview-pane";
import { BuilderFooterBar } from "./builder-footer-bar";
import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";

export type { VisualCategory, UniversalVisualConfig };

export interface UniversalVisualBuilderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialConfig?: UniversalVisualConfig | null;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  onSave: (config: UniversalVisualConfig) => void;
  destinationName?: string;
  destinationType?: "home" | "visuals" | "folder" | "universal_folders";
  currentFolderId?: string | null;
}

export function UniversalVisualBuilderModal({
  open,
  onOpenChange,
  initialConfig,
  bookmarks,
  folders,
  onSave,
  destinationName = "current view",
  destinationType,
  currentFolderId,
}: UniversalVisualBuilderModalProps) {
  const resolveInitialDestination = React.useCallback((): string => {
    if (destinationType === "folder" && currentFolderId) return `folder:${currentFolderId}`;
    if (destinationType === "universal_folders") return "universal_folders";
    if (destinationType === "visuals") return "visuals";
    if (destinationType === "home") return "home";
    const lower = (destinationName || "").toLowerCase();
    if (lower.includes("visual")) return "visuals";
    if (lower.includes("folder") && currentFolderId) return `folder:${currentFolderId}`;
    return "home";
  }, [destinationType, currentFolderId, destinationName]);

  const [state, dispatch] = React.useReducer(
    visualBuilderReducer,
    undefined,
    () => createInitialBuilderState(initialConfig, resolveInitialDestination())
  );

  React.useEffect(() => {
    if (open) dispatch({ type: "PATCH", patch: { targetDestination: resolveInitialDestination() } });
  }, [open, resolveInitialDestination]);

  React.useEffect(() => {
    if (initialConfig) dispatch({ type: "HYDRATE_CONFIG", config: initialConfig });
  }, [initialConfig]);

  const availableDestinationTabs = React.useMemo<StoredTabItem[]>(() => {
    if (typeof window === "undefined") return [{ id: "tab_default", label: "Overview" }];
    const storageKey = state.targetDestination.startsWith("folder:")
      ? STORAGE_KEYS.folderTabs(state.targetDestination.replace("folder:", ""))
      : STORAGE_KEYS.universalFolderTabs;
    const direct = getStorageJSON<StoredTabItem[]>(storageKey, []);
    if (Array.isArray(direct) && direct.length > 0) return direct;
    const universal = getStorageJSON<StoredTabItem[]>(STORAGE_KEYS.universalFolderTabs, []);
    if (Array.isArray(universal) && universal.length > 0) return universal;
    return [{ id: "tab_default", label: "Overview" }];
  }, [state.targetDestination]);

  const uniqueTags = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const bm of bookmarks) {
      for (const t of bm.tags || []) {
        const name = typeof t === "string" ? t : t.name;
        map.set(name, (map.get(name) || 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [bookmarks]);

  const plotMeta = React.useMemo(
    () => CURATED_PLOT_CATALOG.find((p) => p.type === state.plotType) || CURATED_PLOT_CATALOG[0],
    [state.plotType]
  );

  const chartMeta = React.useMemo(
    () => CLASSIC_CHART_CATALOG.find((c) => c.type === state.chartType) || CLASSIC_CHART_CATALOG[0],
    [state.chartType]
  );

  const activeValidation = React.useMemo(() => {
    if (state.activeTab === "sites") {
      return validateT1Config({ source: state.siteSource, folderId: state.selectedFolderId, tag: state.selectedTag });
    }
    if (state.activeTab === "plot") {
      return validateT2Config({
        type: state.plotType,
        dimension: state.plotDimension,
        measure: state.plotMeasure,
        group: state.plotGroup,
        transform: state.plotTransform,
      });
    }
    if (state.activeTab === "chart") {
      return validateT3Config({
        chartType: state.chartType,
        dimension: state.chartDimension,
        measure: state.chartMeasure,
        splitBy: state.chartSplitBy,
      });
    }
    if (state.activeTab === "intel") return validateT4Config({ type: state.intelType });
    return { valid: true, errors: [] as string[], warnings: [] as string[] };
  }, [state]);

  const previewSiteItems = React.useMemo(
    () =>
      filterAndSortT1Sites(bookmarks, folders, {
        source: state.siteSource,
        folderId: state.selectedFolderId,
        includeSubfolders: state.siteIncludeSubfolders,
        tag: state.selectedTag,
        viewMode: state.siteViewMode,
        limit: state.siteLimit,
        sortBy: state.siteSortBy,
      }),
    [bookmarks, folders, state]
  );

  const previewPlotData = React.useMemo(() => {
    if (state.activeTab === "plot" && !activeValidation.valid) return [];
    return computePlotData(bookmarks, folders, {
      type: state.plotType,
      dimension: state.plotDimension,
      measure: state.plotMeasure,
      group: state.plotGroup,
      transform: state.plotTransform,
      sortOrder: state.plotSortOrder,
      limit: state.plotLimit,
      colorScheme: state.plotColorScheme,
      curve: state.plotCurve,
      showGrid: state.plotShowGrid,
      showTip: state.plotShowTip,
      showLegend: state.plotShowLegend,
      filters: {
        folderId: state.filterFolderId,
        minVisits: state.filterMinVisits,
        onlyFavorites: state.filterOnlyFavorites,
        onlyAlive: state.filterOnlyAlive,
        excludeArchived: state.filterExcludeArchived,
        protocol: state.filterProtocol,
      },
    });
  }, [state, activeValidation.valid, bookmarks, folders]);

  const previewChartConfig: VizConfig = React.useMemo(() => {
    const filters: NonNullable<VizConfig["filters"]> = {};
    if (state.chartFilterFolderId !== "all") {
      filters.folderId = state.chartFilterFolderId;
      filters.includeSubfolders = state.chartFilterIncludeSubfolders;
    }
    if (state.chartFilterFavorite === "favorites_only") filters.favorite = true;
    if (state.chartFilterStatus !== "all") filters.status = [state.chartFilterStatus];
    if (state.chartFilterDateRange !== "all") {
      const daysMap = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "1y": 365 };
      filters.dateRangeField = "created";
      filters.dateAfter = Date.now() - daysMap[state.chartFilterDateRange] * 24 * 60 * 60 * 1000;
    }
    if (state.chartFilterSearch.trim()) filters.searchQuery = state.chartFilterSearch.trim();
    filters.includeArchived = !state.chartFilterExcludeArchived;

    return {
      version: 1,
      id: "preview",
      title: state.title || "Chart Preview",
      chartType: state.chartType,
      dimension: state.chartDimension,
      splitBy: state.chartSplitBy === "none" ? undefined : state.chartSplitBy,
      measure: state.chartMeasure,
      filters,
      sort: { by: state.chartSortBy, direction: state.chartSortDir },
      limit: state.chartLimit,
      otherBucket: state.chartOtherBucket,
      displayOptions: {
        showGrid: state.chartShowGrid,
        showLegend: state.chartShowLegend,
        colorAccent: state.color || STUDIO_ACCENTS.classicCharts,
        unitLabel: state.chartUnitLabel || undefined,
        valuePrefix: state.chartValuePrefix || undefined,
        valueSuffix: state.chartValueSuffix || undefined,
      },
    };
  }, [state]);

  const filteredIntelBookmarks = React.useMemo(
    () =>
      filterIntelBookmarks(bookmarks, folders, {
        folderId: state.intelScopeFolderId,
        onlyFavorites: state.intelOnlyFavorites,
        onlyAlive: state.intelOnlyAlive,
        excludeArchived: state.intelExcludeArchived,
      }),
    [bookmarks, folders, state]
  );

  const intelTagItems = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const bm of filteredIntelBookmarks) {
      for (const t of bm.tags || []) {
        const name = typeof t === "string" ? t : t.name;
        counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
    const items = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .filter((t) => t.count >= state.intelMinTagCount);
    if (state.intelTagSort === "count") items.sort((a, b) => b.count - a.count);
    else items.sort((a, b) => a.name.localeCompare(b.name));
    return items.slice(0, state.intelTagLimit);
  }, [filteredIntelBookmarks, state.intelMinTagCount, state.intelTagSort, state.intelTagLimit]);

  const intelEngagementCounts = React.useMemo(() => {
    const counts = { frequent: 0, active: 0, occasional: 0, dormant: 0 };
    for (const bm of filteredIntelBookmarks) {
      const v = bm.visitCount || 0;
      if (v >= 21) counts.frequent++;
      else if (v >= 6) counts.active++;
      else if (v >= 1) counts.occasional++;
      else counts.dormant++;
    }
    return counts;
  }, [filteredIntelBookmarks]);

  const intelWallItems = React.useMemo(() => {
    const list = [...filteredIntelBookmarks];
    if (state.intelWallSort === "visits") list.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
    else if (state.intelWallSort === "recent") {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      list.sort((a, b) => (a.title || a.domain || "").localeCompare(b.title || b.domain || ""));
    }
    return list.slice(0, state.intelWallLimit);
  }, [filteredIntelBookmarks, state.intelWallSort, state.intelWallLimit]);

  const handleSave = () => {
    if (!activeValidation.valid) return;
    const builtConfig = buildUniversalVisualConfig(state, plotMeta, previewChartConfig, initialConfig?.id);
    onSave(builtConfig);
    dispatchVisualConfigToDestination(builtConfig, state);
    onOpenChange(false);
  };

  const handlePlaceStudioUnit = (
    studioId: string,
    studioTitle: string,
    category: VisualCategory,
    studioIcon: string,
    studioColor: string
  ) => {
    const cfg: UniversalVisualConfig = {
      id: studioId,
      title: studioTitle,
      category,
      colSpan: 12,
      rowSpan: 2,
      icon: studioIcon,
      color: studioColor,
    };
    onSave(cfg);
    dispatchVisualConfigToDestination(cfg, state);
    const hidden = getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []);
    if (hidden.includes(studioId)) {
      setStorageJSON(STORAGE_KEYS.hiddenVisualStudioUnits, hidden.filter((id) => id !== studioId));
      window.dispatchEvent(new CustomEvent("markly-unhide-studio-unit", { detail: { id: studioId } }));
    }
    onOpenChange(false);
  };

  const activeCategoryLabel = React.useMemo(() => {
    if (state.activeTab === "sites") {
      return T1_DISPLAY_LAYOUTS.find((l) => l.id === state.siteViewMode)?.label || "Sites";
    }
    if (state.activeTab === "plot") return plotMeta.label;
    if (state.activeTab === "chart") return chartMeta.label;
    return CURATED_INTEL_CATALOG.find((i) => i.id === state.intelType)?.label || "Intelligence";
  }, [state.activeTab, state.siteViewMode, plotMeta, chartMeta, state.intelType]);

  return (
    <ResizableDialog
      open={open}
      onOpenChange={onOpenChange}
      modalId="universal_visual_builder"
      defaultVerticalWidth={740}
      defaultHorizontalWidth={1120}
      defaultVerticalHeight={700}
      defaultHorizontalHeight={680}
      minWidth={540}
      minHeight={460}
      contentClassName="flex flex-col p-0 overflow-hidden max-w-[98vw] max-h-[96vh]"
    >
      {({ format: modalFormat, toggleFormat: toggleModalFormat, hasCustomSize, handleRestoreDefaults }) => (
        <>
          <DialogHeader className="p-4 sm:px-6 border-b border-border bg-secondary/30 flex-shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  className="flex items-center gap-1.5 p-1 rounded-xl bg-background border shadow-surface transition-colors"
                  style={{ borderColor: `${state.color}60` }}
                >
                  <UniversalIconPicker
                    icon={state.icon}
                    color={state.color}
                    onChange={(icon) => dispatch({ type: "PATCH", patch: { icon } })}
                  />
                  <UniversalColorPicker
                    color={state.color}
                    onChange={(color) => dispatch({ type: "PATCH", patch: { color } })}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <DialogTitle className="sr-only">Add Visual Builder</DialogTitle>
                  <DialogDescription className="sr-only">
                    Configure and preview bookmarks, ObservableHQ plots, Classic Charts, and Intelligence Systems.
                  </DialogDescription>
                  <input
                    type="text"
                    value={state.title}
                    onChange={(e) => dispatch({ type: "PATCH", patch: { title: e.target.value } })}
                    placeholder="Enter visual title..."
                    className="w-full text-base sm:text-lg font-bold bg-transparent text-foreground border-b border-transparent hover:border-border focus:border-primary focus:outline-none px-1 py-0.5 transition-colors"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => dispatch({ type: "PATCH", patch: { showAppearanceSettings: !state.showAppearanceSettings } })}
                  className={`h-7 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                    state.showAppearanceSettings
                      ? "bg-secondary text-foreground border-border font-semibold"
                      : "border-border/60 hover:bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Sliders className="h-3 w-3" />
                  <span>Layout &amp; Size</span>
                  {state.showAppearanceSettings ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>

                <ModalFormatControls
                  format={modalFormat}
                  onToggleFormat={toggleModalFormat}
                  hasCustomSize={hasCustomSize}
                  onRestoreDefaults={handleRestoreDefaults}
                />
              </div>
            </div>

            {state.showAppearanceSettings && (
              <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap items-center gap-4 text-xs bg-background/60 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5">
                  <span className="text-3xs font-mono text-muted-foreground">Width:</span>
                  {[
                    { label: "1/3", val: 4 as WidgetColSpan },
                    { label: "1/2", val: 6 as WidgetColSpan },
                    { label: "2/3", val: 8 as WidgetColSpan },
                    { label: "Full", val: 12 as WidgetColSpan },
                  ].map((s) => (
                    <button
                      key={s.val}
                      type="button"
                      onClick={() => dispatch({ type: "PATCH", patch: { colSpan: s.val } })}
                      className={`px-2 py-0.5 rounded text-2xs font-mono font-semibold cursor-pointer transition-colors ${
                        state.colSpan === s.val
                          ? "bg-primary text-primary-foreground font-bold shadow-surface"
                          : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="h-4 w-px bg-border" />
                <div className="flex items-center gap-1.5">
                  <span className="text-3xs font-mono text-muted-foreground">Height:</span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "PATCH", patch: { rowSpan: state.rowSpan === 2 ? 1 : 2 } })}
                    className={`px-2 py-0.5 rounded text-2xs font-medium cursor-pointer transition-colors ${
                      state.rowSpan === 2
                        ? "bg-primary text-primary-foreground font-bold shadow-surface"
                        : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {state.rowSpan === 2 ? "2x Tall (Bento)" : "1x Standard"}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-3 border-t border-border/40 mt-3 text-xs overflow-x-auto">
              {[
                { id: "sites" as const, tabRef: "T1", label: "Sites Reference Box", icon: Compass },
                { id: "plot" as const, tabRef: "T2", label: "ObservableHQ Plots", icon: Activity },
                { id: "chart" as const, tabRef: "T3", label: "Classic Charts", icon: BarChart3 },
                { id: "intel" as const, tabRef: "T4", label: "Intelligence Systems", icon: Layers },
              ].map((cat) => {
                const IconComp = cat.icon;
                const isSelected = state.activeTab === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => dispatch({ type: "PATCH", patch: { activeTab: cat.id } })}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left cursor-pointer transition-colors shrink-0 ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                        : "bg-card text-muted-foreground border-border hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    <span
                      className={`text-3xs font-mono font-semibold px-1.5 py-0.5 rounded border tracking-wider shrink-0 ${
                        isSelected
                          ? "bg-primary-foreground/20 text-primary-foreground border-primary-foreground/30"
                          : "bg-secondary text-muted-foreground border-border/60"
                      }`}
                    >
                      {cat.tabRef}
                    </span>
                    <IconComp className="h-3.5 w-3.5" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </DialogHeader>

          <div
            className={`flex-1 min-h-0 p-4 sm:p-5 ${
              modalFormat === "vertical"
                ? "flex flex-col gap-5 overflow-y-auto"
                : "grid grid-cols-1 md:grid-cols-12 gap-5 overflow-hidden"
            }`}
          >
            <div
              className={`${
                modalFormat === "vertical"
                  ? "w-full space-y-4"
                  : "md:col-span-5 h-full overflow-y-auto pr-2 space-y-4 mk-scroll"
              }`}
            >
              {!activeValidation.valid && (
                <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <div className="space-y-0.5">
                    {activeValidation.errors.map((err, i) => (
                      <div key={i}>{err}</div>
                    ))}
                  </div>
                </div>
              )}

              {state.activeTab === "sites" && (
                <BuilderT1Panel
                  state={state}
                  folders={folders}
                  uniqueTags={uniqueTags}
                  dispatch={dispatch}
                  onPlaceStudioUnit={handlePlaceStudioUnit}
                />
              )}

              {state.activeTab === "plot" && (
                <BuilderT2Panel
                  state={state}
                  plotMeta={plotMeta}
                  folders={folders}
                  dispatch={dispatch}
                  onPlaceStudioUnit={handlePlaceStudioUnit}
                />
              )}

              {state.activeTab === "chart" && (
                <BuilderT3Panel
                  state={state}
                  chartMeta={chartMeta}
                  folders={folders}
                  dispatch={dispatch}
                  onPlaceStudioUnit={handlePlaceStudioUnit}
                />
              )}

              {state.activeTab === "intel" && (
                <BuilderT4Panel
                  state={state}
                  folders={folders}
                  dispatch={dispatch}
                  onPlaceStudioUnit={handlePlaceStudioUnit}
                />
              )}
            </div>

            <BuilderPreviewPane
              modalFormat={modalFormat}
              state={state}
              activeCategoryLabel={activeCategoryLabel}
              activeValidation={activeValidation}
              plotMeta={plotMeta}
              bookmarks={bookmarks}
              folders={folders}
              previewSiteItems={previewSiteItems}
              previewPlotData={previewPlotData as unknown as Array<Record<string, unknown>>}
              previewChartConfig={previewChartConfig}
              filteredIntelBookmarks={filteredIntelBookmarks}
              intelTagItems={intelTagItems}
              intelEngagementCounts={intelEngagementCounts}
              intelWallItems={intelWallItems}
            />
          </div>

          <BuilderFooterBar
            state={state}
            folders={folders}
            availableDestinationTabs={availableDestinationTabs}
            dispatch={dispatch}
            isValid={activeValidation.valid}
            onCancel={() => onOpenChange(false)}
            onSave={handleSave}
          />
        </>
      )}
    </ResizableDialog>
  );
}
