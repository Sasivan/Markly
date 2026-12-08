"use client";

import * as React from "react";
import { BookmarkPlus, Check, FolderPlus, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardWidgetBox } from "@/components/home/dashboard-widget-box";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { ObservablePlotView, type ObservableCurveType, type ObservablePlotConfig } from "./observable-plot-view";
import { ObservablePlotControls } from "./observable-plot-controls";
import { addStudioVisualToFolder, pinStudioVisualToHome } from "./studio-destination-helpers";
import {
  computePlotData,
  OBSERVABLE_PLOT_VARIATIONS,
  type PlotDimension,
  type PlotMeasure,
  type PlotSortOrder,
  type PlotTransform,
} from "@/lib/viz/plot-engine";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import type { UniversalVisualConfig } from "./builder-types";

export const PLOT_VARIATIONS = OBSERVABLE_PLOT_VARIATIONS;

export interface ObservablePlotStudioBoxProps {
  id?: string;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  initialColSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  onColSpanChange?: (span: WidgetColSpan) => void;
  onRowSpanChange?: (span: 1 | 2) => void;
  onDeleteWidget?: () => void;
  onPinHome?: (visual: { id: string; title: string; kind: "plot"; plotConfig: NonNullable<UniversalVisualConfig["plotConfig"]> }) => void;
  onAddToFolder?: (visual: { id: string; title: string; kind: "plot"; plotConfig: NonNullable<UniversalVisualConfig["plotConfig"]> }) => void;
}

export function ObservablePlotStudioBox({
  id = "studio_observable_plot",
  bookmarks,
  folders,
  initialColSpan = 12,
  rowSpan = 2,
  onColSpanChange,
  onRowSpanChange,
  onDeleteWidget,
  onPinHome,
}: ObservablePlotStudioBoxProps) {
  const [plotType, setPlotType] = React.useState<ObservablePlotConfig["type"]>("barX");
  const [plotCategory, setPlotCategory] = React.useState<string>("All");
  const [plotDimension, setPlotDimension] = React.useState<PlotDimension>("domain");
  const [plotMeasure, setPlotMeasure] = React.useState<PlotMeasure>("count");
  const [plotGroup, setPlotGroup] = React.useState<PlotDimension | "none">("none");
  const [plotTransform, setPlotTransform] = React.useState<PlotTransform>("raw");
  const [plotSortOrder, setPlotSortOrder] = React.useState<PlotSortOrder>("desc");
  const [plotLimit, setPlotLimit] = React.useState<number | "all">(10);
  const [plotCurve, setPlotCurve] = React.useState<ObservableCurveType>("natural");
  const [plotColorScheme, setPlotColorScheme] = React.useState<string>("tableau10");
  const [plotShowGrid, setPlotShowGrid] = React.useState<boolean>(true);
  const [plotShowTip, setPlotShowTip] = React.useState<boolean>(true);
  const [plotShowLegend, setPlotShowLegend] = React.useState<boolean>(false);
  const [filterFolderId, setFilterFolderId] = React.useState<string>("all");
  const [filterOnlyFavorites, setFilterOnlyFavorites] = React.useState<boolean>(false);
  const [filterOnlyAlive, setFilterOnlyAlive] = React.useState<boolean>(false);
  const [plotCustomColor, setPlotCustomColor] = React.useState<string>(STUDIO_ACCENTS.observableDefault);
  const [plotCustomIcon, setPlotCustomIcon] = React.useState<string>("activity");
  const [savedPresetMsg, setSavedPresetMsg] = React.useState<string | null>(null);
  const [folderModalOpen, setFolderModalOpen] = React.useState(false);
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(null);

  const filteredVariations = React.useMemo(() => {
    if (plotCategory === "All") return PLOT_VARIATIONS;
    return PLOT_VARIATIONS.filter((v) => v.category === plotCategory);
  }, [plotCategory]);

  const activeVariationMeta = PLOT_VARIATIONS.find((p) => p.type === plotType) || PLOT_VARIATIONS[0];

  const currentPlotConfig: NonNullable<UniversalVisualConfig["plotConfig"]> = React.useMemo(
    () => ({
      type: plotType,
      dimension: plotDimension,
      measure: plotMeasure,
      group: plotGroup,
      transform: plotTransform,
      sortOrder: plotSortOrder,
      limit: plotLimit,
      colorScheme: plotColorScheme,
      curve: plotCurve,
      showGrid: plotShowGrid,
      showTip: plotShowTip,
      showLegend: plotShowLegend,
      filters: {
        folderId: filterFolderId,
        onlyFavorites: filterOnlyFavorites,
        onlyAlive: filterOnlyAlive,
      },
    }),
    [
      plotType,
      plotDimension,
      plotMeasure,
      plotGroup,
      plotTransform,
      plotSortOrder,
      plotLimit,
      plotColorScheme,
      plotCurve,
      plotShowGrid,
      plotShowTip,
      plotShowLegend,
      filterFolderId,
      filterOnlyFavorites,
      filterOnlyAlive,
    ]
  );

  const plotData = React.useMemo(() => computePlotData(bookmarks, folders, currentPlotConfig), [bookmarks, folders, currentPlotConfig]);

  const handleSaveAsPreset = () => {
    window.dispatchEvent(
      new CustomEvent("markly-open-save-preset-dialog", {
        detail: {
          name: `Observable ${activeVariationMeta.label}`,
          description: `T2 Observable HQ Plot with ${plotColorScheme} scale and ${plotDimension} dimension.`,
          category: "box",
          sourceLocation: "Observable Plot Studio (T2)",
          data: {
            id: `plot_${plotType}_${Date.now()}`,
            title: `Observable ${activeVariationMeta.label}`,
            kind: "plot",
            category: "plot",
            plotConfig: currentPlotConfig,
            colSpan: 12,
            rowSpan: 2,
          },
        },
      })
    );
  };

  const handleExecutePinHome = () => {
    if (onPinHome) {
      onPinHome({
        id: `plot_${plotType}_${Date.now()}`,
        title: `Observable ${activeVariationMeta.label}`,
        kind: "plot",
        plotConfig: currentPlotConfig,
      });
    } else {
      pinStudioVisualToHome({
        id: `custom:plot_${Date.now()}`,
        label: `Observable ${activeVariationMeta.label}`,
        visible: true,
        kind: "custom",
        category: "plot",
        colSpan: 12,
        span: "2",
        rowSpan: 2,
        plotConfig: currentPlotConfig,
      });
    }
    setSavedPresetMsg("Pinned to dashboard home.");
    setTimeout(() => setSavedPresetMsg(null), 3000);
  };

  const handleConfirmAddToFolder = () => {
    if (!selectedFolderId) return;
    addStudioVisualToFolder(selectedFolderId, {
      id: `folder_plot_${Date.now()}`,
      title: `Observable ${activeVariationMeta.label}`,
      kind: "plot",
      colSpan: 12,
      rowSpan: 2,
      plotConfig: currentPlotConfig,
    });
    setFolderModalOpen(false);
    setSavedPresetMsg(`Added to ${folders.find((f) => f.id === selectedFolderId)?.name || "Folder"}!`);
    setTimeout(() => setSavedPresetMsg(null), 3000);
  };

  return (
    <DashboardWidgetBox
      id={id}
      tabRef="T2"
      title={`Observable Plot Studio (${PLOT_VARIATIONS.length} Variations)`}
      icon={<FolderIconRenderer icon={plotCustomIcon} color={plotCustomColor} className="h-4 w-4" />}
      initialColSpan={initialColSpan}
      rowSpan={rowSpan}
      minHeight={660}
      badgeText={`${PLOT_VARIATIONS.length} MARKS`}
      onColSpanChange={onColSpanChange}
      onRowSpanChange={onRowSpanChange}
      onDeleteWidget={onDeleteWidget}
      extraHeaderAction={
        <div className="flex items-center gap-1.5">
          {savedPresetMsg && (
            <span className="text-2xs text-emerald-500 font-semibold flex items-center gap-1 mk-fade-in">
              <Check className="h-3 w-3" />
              <span>{savedPresetMsg}</span>
            </span>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={handleSaveAsPreset}
            className="text-xs h-7 px-2 cursor-pointer gap-1 text-muted-foreground hover:text-foreground"
            title="Save current plot settings as a preset"
          >
            <BookmarkPlus className="h-3 w-3 text-amber-500" />
            <span className="hidden sm:inline">Save Preset</span>
          </Button>
          {onPinHome && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleExecutePinHome}
              className="text-xs h-7 px-2 cursor-pointer gap-1 text-muted-foreground hover:text-foreground"
              title="Pin this plot to Dashboard Home"
            >
              <Pin className="h-3 w-3 text-muted-foreground" />
              <span>Pin Home</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setFolderModalOpen(true)}
            className="text-xs h-7 px-2 cursor-pointer gap-1 text-muted-foreground hover:text-foreground"
            title="Put this plot into any folder"
          >
            <FolderPlus className="h-3 w-3 text-primary" />
            <span>+ Folder</span>
          </Button>
        </div>
      }
    >
      <div className="p-3.5 space-y-3 select-none text-foreground min-w-0">
        <div className="flex items-center justify-between gap-1.5 pb-1 border-b border-border/50 text-xs">
          <div className="flex items-center gap-1 overflow-x-auto mk-scroll">
            {["All", "Bars", "Points", "Trends", "Areas", "Matrix", "Hierarchy"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPlotCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  plotCategory === cat
                    ? "bg-primary text-primary-foreground font-semibold shadow-surface"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-3xs font-mono text-muted-foreground hidden sm:inline">
            {filteredVariations.length} types shown
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto mk-scroll p-1 bg-secondary/15 rounded-xl border border-border/60">
          {filteredVariations.map((v) => {
            const isSel = plotType === v.type;
            return (
              <button
                key={v.type}
                type="button"
                onClick={() => setPlotType(v.type)}
                style={isSel ? { borderColor: plotCustomColor, backgroundColor: `${plotCustomColor}15` } : undefined}
                className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                  isSel ? "shadow-surface ring-1 ring-primary/40 font-semibold" : "border-border/60 bg-card hover:bg-secondary/70 hover:border-border"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-2xs font-semibold truncate ${isSel ? "text-primary" : "text-foreground"}`}>{v.label}</span>
                  <span className="text-3xs font-mono text-muted-foreground">{v.category}</span>
                </div>
                <p className="text-3xs text-muted-foreground truncate mt-0.5">{v.desc}</p>
              </button>
            );
          })}
        </div>

        <ObservablePlotControls
          folders={folders}
          plotDimension={plotDimension}
          setPlotDimension={setPlotDimension}
          plotMeasure={plotMeasure}
          setPlotMeasure={setPlotMeasure}
          plotGroup={plotGroup}
          setPlotGroup={setPlotGroup}
          plotTransform={plotTransform}
          setPlotTransform={setPlotTransform}
          plotSortOrder={plotSortOrder}
          setPlotSortOrder={setPlotSortOrder}
          plotLimit={plotLimit}
          setPlotLimit={setPlotLimit}
          plotColorScheme={plotColorScheme}
          setPlotColorScheme={setPlotColorScheme}
          plotCurve={plotCurve}
          setPlotCurve={setPlotCurve}
          filterFolderId={filterFolderId}
          setFilterFolderId={setFilterFolderId}
          plotShowGrid={plotShowGrid}
          setPlotShowGrid={setPlotShowGrid}
          plotShowTip={plotShowTip}
          setPlotShowTip={setPlotShowTip}
          plotShowLegend={plotShowLegend}
          setPlotShowLegend={setPlotShowLegend}
          filterOnlyFavorites={filterOnlyFavorites}
          setFilterOnlyFavorites={setFilterOnlyFavorites}
          filterOnlyAlive={filterOnlyAlive}
          setFilterOnlyAlive={setFilterOnlyAlive}
          plotCustomColor={plotCustomColor}
          setPlotCustomColor={setPlotCustomColor}
          plotCustomIcon={plotCustomIcon}
          setPlotCustomIcon={setPlotCustomIcon}
        />

        <div
          className="rounded-xl border border-border bg-background p-3.5 shadow-inner transition-colors flex-1 min-h-64 flex flex-col"
          style={{ borderColor: `${plotCustomColor}30` }}
        >
          <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-2">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: plotCustomColor }} />
              Live ObservableHQ Plot: {activeVariationMeta.label}
            </span>
            <span className="text-3xs font-mono text-muted-foreground px-2 py-0.5 rounded bg-secondary border border-border">
              {plotType} • {plotData.length} marks computed
            </span>
          </div>

          <div className="flex-1 w-full min-h-56">
            <ObservablePlotView
              data={plotData}
              config={{
                type: plotType,
                x: plotType === "barX" || plotType === "stackedBarX" ? "value" : "dimension",
                y: plotType === "barX" || plotType === "stackedBarX" ? "dimension" : "value",
                z: plotGroup !== "none" ? "group" : undefined,
                fill: plotCustomColor,
                stroke: plotCustomColor,
                colorScheme: plotColorScheme,
                curve: plotCurve,
                grid: plotShowGrid,
                tip: plotShowTip,
                legend: plotShowLegend,
              }}
            />
          </div>
        </div>
      </div>

      <Dialog open={folderModalOpen} onOpenChange={setFolderModalOpen}>
        <DialogContent className="max-w-md p-5 bg-card border border-border shadow-overlay rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-foreground">Put Observable Plot Into Folder</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Select which folder page should display this {activeVariationMeta.label} graphic.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="text-xs font-semibold text-foreground block">Target Folder</label>
            <UniversalFolderSelect
              folders={folders}
              value={selectedFolderId}
              onChange={setSelectedFolderId}
              allowRoot={false}
              placeholder="Choose destination folder..."
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button size="sm" variant="outline" onClick={() => setFolderModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={!selectedFolderId} onClick={handleConfirmAddToFolder} className="font-semibold">
              Add to Folder
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardWidgetBox>
  );
}
