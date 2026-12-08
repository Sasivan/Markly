"use client";

import * as React from "react";
import { Select } from "@/components/ui/input";
import { UniversalColorPicker } from "@/components/ui/universal-color-picker";
import { UniversalIconPicker } from "@/components/ui/universal-icon-picker";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import type { PlotDimension, PlotMeasure, PlotSortOrder, PlotTransform } from "@/lib/viz/plot-engine";
import type { ObservableCurveType } from "./observable-plot-view";
import type { Folder as FolderType } from "@/server/db/schema";

export function ObservablePlotControls({
  folders,
  plotDimension,
  setPlotDimension,
  plotMeasure,
  setPlotMeasure,
  plotGroup,
  setPlotGroup,
  plotTransform,
  setPlotTransform,
  plotSortOrder,
  setPlotSortOrder,
  plotLimit,
  setPlotLimit,
  plotColorScheme,
  setPlotColorScheme,
  plotCurve,
  setPlotCurve,
  filterFolderId,
  setFilterFolderId,
  plotShowGrid,
  setPlotShowGrid,
  plotShowTip,
  setPlotShowTip,
  plotShowLegend,
  setPlotShowLegend,
  filterOnlyFavorites,
  setFilterOnlyFavorites,
  filterOnlyAlive,
  setFilterOnlyAlive,
  plotCustomColor,
  setPlotCustomColor,
  plotCustomIcon,
  setPlotCustomIcon,
}: {
  folders: FolderType[];
  plotDimension: PlotDimension;
  setPlotDimension: (v: PlotDimension) => void;
  plotMeasure: PlotMeasure;
  setPlotMeasure: (v: PlotMeasure) => void;
  plotGroup: PlotDimension | "none";
  setPlotGroup: (v: PlotDimension | "none") => void;
  plotTransform: PlotTransform;
  setPlotTransform: (v: PlotTransform) => void;
  plotSortOrder: PlotSortOrder;
  setPlotSortOrder: (v: PlotSortOrder) => void;
  plotLimit: number | "all";
  setPlotLimit: (v: number | "all") => void;
  plotColorScheme: string;
  setPlotColorScheme: (v: string) => void;
  plotCurve: ObservableCurveType;
  setPlotCurve: (v: ObservableCurveType) => void;
  filterFolderId: string;
  setFilterFolderId: (v: string) => void;
  plotShowGrid: boolean;
  setPlotShowGrid: (v: boolean) => void;
  plotShowTip: boolean;
  setPlotShowTip: (v: boolean) => void;
  plotShowLegend: boolean;
  setPlotShowLegend: (v: boolean) => void;
  filterOnlyFavorites: boolean;
  setFilterOnlyFavorites: (v: boolean) => void;
  filterOnlyAlive: boolean;
  setFilterOnlyAlive: (v: boolean) => void;
  plotCustomColor: string;
  setPlotCustomColor: (v: string) => void;
  plotCustomIcon: string;
  setPlotCustomIcon: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 p-2.5 bg-secondary/30 rounded-xl border border-border text-xs">
      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Dimension</label>
        <Select
          value={plotDimension}
          aria-label="Dimension"
          onChange={(e) => setPlotDimension(e.target.value as PlotDimension)}
          className="w-full h-7 px-2 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer font-medium"
        >
          <option value="domain">Web Domain</option>
          <option value="folder">Folder Collection</option>
          <option value="tag">Primary Tag</option>
          <option value="status">Health Status</option>
          <option value="favorite">Starred Status</option>
          <option value="month">Month Added</option>
          <option value="week">Week of Year</option>
          <option value="dayOfWeek">Day of Week</option>
          <option value="year">Year Created</option>
          <option value="recency">Activity Recency</option>
          <option value="visitBucket">Visit Volume Tier</option>
          <option value="protocol">HTTPS Protocol</option>
          <option value="tld">Top-Level Domain</option>
          <option value="urlDepth">URL Path Depth</option>
          <option value="hasNotes">Notes Presence</option>
        </Select>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Measure Metric</label>
        <Select
          value={plotMeasure}
          aria-label="Measure Metric"
          onChange={(e) => setPlotMeasure(e.target.value as PlotMeasure)}
          className="w-full h-7 px-2 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer font-medium"
        >
          <option value="count">Bookmark Count</option>
          <option value="sum_visits">Sum Total Visits</option>
          <option value="avg_visits">Average Visits</option>
          <option value="max_visits">Max Visits</option>
          <option value="median_visits">Median Visits</option>
          <option value="stale_days">Avg Inactive Days</option>
          <option value="tag_count">Avg Tag Count</option>
          <option value="title_length">Avg Title Length</option>
        </Select>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Group / Series</label>
        <Select
          value={plotGroup}
          aria-label="Group or Series"
          onChange={(e) => setPlotGroup(e.target.value as PlotDimension | "none")}
          className="w-full h-7 px-2 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer font-medium"
        >
          <option value="none">None (Single Series)</option>
          <option value="folder">By Folder Collection</option>
          <option value="favorite">By Starred Status</option>
          <option value="status">By Health Status</option>
          <option value="recency">By Activity Recency</option>
          <option value="protocol">By Protocol (HTTPS/HTTP)</option>
          <option value="tld">By TLD (.com, .org...)</option>
        </Select>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Transform</label>
        <Select
          value={plotTransform}
          aria-label="Transform"
          onChange={(e) => setPlotTransform(e.target.value as PlotTransform)}
          className="w-full h-7 px-2 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer font-medium"
        >
          <option value="raw">Absolute Raw</option>
          <option value="percentage">Percentage (0-100%)</option>
          <option value="cumulative">Cumulative Running</option>
          <option value="log">Logarithmic (log10)</option>
        </Select>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Sort &amp; Limit</label>
        <div className="flex items-center gap-1">
          <Select
            value={plotSortOrder}
            aria-label="Sort Order"
            onChange={(e) => setPlotSortOrder(e.target.value as PlotSortOrder)}
            className="w-1/2 h-7 px-1.5 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer"
          >
            <option value="desc">Desc</option>
            <option value="asc">Asc</option>
            <option value="alpha">A-Z</option>
            <option value="chrono">Chrono</option>
          </Select>
          <Select
            value={String(plotLimit)}
            aria-label="Row Limit"
            onChange={(e) => setPlotLimit(e.target.value === "all" ? "all" : Number(e.target.value))}
            className="w-1/2 h-7 px-1.5 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer"
          >
            <option value="5">5</option>
            <option value="8">8</option>
            <option value="10">10</option>
            <option value="15">15</option>
            <option value="20">20</option>
            <option value="all">All</option>
          </Select>
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Color Palette</label>
        <Select
          value={plotColorScheme}
          aria-label="Color Palette"
          onChange={(e) => setPlotColorScheme(e.target.value)}
          className="w-full h-7 px-2 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer font-mono"
        >
          <option value="tableau10">Tableau 10</option>
          <option value="observable10">Observable 10</option>
          <option value="blues">Blues</option>
          <option value="viridis">Viridis</option>
          <option value="turbo">Turbo</option>
          <option value="spectral">Spectral</option>
          <option value="warm">Warm</option>
          <option value="cool">Cool</option>
        </Select>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Curve Spline</label>
        <Select
          value={plotCurve}
          aria-label="Curve Spline"
          onChange={(e) => setPlotCurve(e.target.value as ObservableCurveType)}
          className="w-full h-7 px-2 rounded-lg border border-border bg-card text-foreground text-xs cursor-pointer"
        >
          <option value="natural">Natural Spline</option>
          <option value="linear">Linear Straight</option>
          <option value="step">Step Discrete</option>
          <option value="basis">Basis Smooth</option>
          <option value="monotone-x">Monotone-X</option>
        </Select>
      </div>

      <div className="space-y-0.5">
        <label className="mk-eyebrow block">Folder Filter</label>
        <UniversalFolderSelect
          folders={folders}
          value={filterFolderId === "all" ? null : filterFolderId}
          onChange={(id) => setFilterFolderId(id || "all")}
          allowRoot={true}
          rootLabel="All Folders"
        />
      </div>

      <div className="col-span-2 flex items-center gap-3 pt-3 text-2xs">
        {[
          { label: "Grid", checked: plotShowGrid, set: setPlotShowGrid },
          { label: "Tooltip", checked: plotShowTip, set: setPlotShowTip },
          { label: "Legend", checked: plotShowLegend, set: setPlotShowLegend },
          { label: "Starred Only", checked: filterOnlyFavorites, set: setFilterOnlyFavorites },
          { label: "Alive Only", checked: filterOnlyAlive, set: setFilterOnlyAlive },
        ].map((item) => (
          <label key={item.label} className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.set(e.target.checked)}
              className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>

      <div className="flex items-center justify-end gap-1.5 col-span-2 sm:col-span-1 pt-2">
        <UniversalColorPicker value={plotCustomColor} onChange={setPlotCustomColor} contextKey="studio_plot_color" />
        <UniversalIconPicker value={plotCustomIcon} onChange={setPlotCustomIcon} contextKey="studio_plot_icon" />
      </div>
    </div>
  );
}
