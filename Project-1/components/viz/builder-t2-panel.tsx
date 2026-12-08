"use client";

import * as React from "react";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Filter } from "lucide-react";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { BuilderPresetStrip } from "./builder-preset-strip";
import type { ObservableCurveType } from "./observable-plot-view";
import {
  OBSERVABLE_PLOT_VARIATIONS,
  type PlotDimension,
  type PlotMeasure,
  type PlotSortOrder,
  type PlotTransform,
} from "@/lib/viz/plot-engine";
import {
  CURATED_PLOT_CATALOG,
  type PlotCapabilityMeta,
  T2_DIMENSIONS,
  T2_GROUP_DIMENSIONS,
  T2_MEASURES,
  T2_PRESETS,
  type CuratedPlotType,
} from "@/lib/viz/builder-catalog";
import type { Folder as FolderType } from "@/server/db/schema";
import type { VisualBuilderAction, VisualBuilderState, VisualCategory } from "./builder-state";

interface BuilderT2PanelProps {
  state: VisualBuilderState;
  plotMeta: PlotCapabilityMeta;
  folders: FolderType[];
  dispatch: React.Dispatch<VisualBuilderAction>;
  onPlaceStudioUnit: (
    studioId: string,
    studioTitle: string,
    category: VisualCategory,
    studioIcon: string,
    studioColor: string
  ) => void;
}

export function BuilderT2Panel({
  state,
  plotMeta,
  folders,
  dispatch,
  onPlaceStudioUnit,
}: BuilderT2PanelProps) {
  return (
    <div className="space-y-4 mk-fade-in">
      <div className="flex items-center justify-between pb-1 border-b border-border/50">
        <span className="mk-eyebrow">ObservableHQ Plots (7 Curated Types)</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onPlaceStudioUnit(
              "studio_observable_plot",
              `Observable Plot Studio (${OBSERVABLE_PLOT_VARIATIONS.length} Variations)`,
              "plot_studio",
              "activity",
              STUDIO_ACCENTS.observableSlate
            )
          }
          className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
        >
          Add Full Studio to Destination
        </Button>
      </div>

      <BuilderPresetStrip
        presets={T2_PRESETS.map((p) => ({
          id: p.id,
          label: p.label,
          desc: p.desc,
          badge: CURATED_PLOT_CATALOG.find((c) => c.type === p.type)?.label,
        }))}
        activePresetId={state.t2PresetId}
        onSelectPreset={(presetId) => dispatch({ type: "APPLY_T2_PRESET", presetId })}
        onReset={() => dispatch({ type: "APPLY_T2_PRESET", presetId: "tag_popularity" })}
      />

      <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <div className="space-y-1">
          <label className="text-2xs font-semibold text-foreground block">Plot Type</label>
          <Select
            value={state.plotType}
            onChange={(e) =>
              dispatch({ type: "SELECT_PLOT_TYPE", plotType: e.target.value as CuratedPlotType })
            }
            className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
          >
            {CURATED_PLOT_CATALOG.map((p) => (
              <option key={p.type} value={p.type}>
                {p.label} — {p.purpose}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-foreground block">
              {plotMeta.requiresTemporal ? "Time Dimension (Required)" : "Primary Dimension"}
            </label>
            <Select
              value={state.plotDimension}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, plotDimension: e.target.value as PlotDimension },
                })
              }
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {(plotMeta.requiresTemporal ? T2_DIMENSIONS.filter((d) => d.isTime) : T2_DIMENSIONS).map(
                (d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                )
              )}
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-2xs font-semibold text-foreground block">Measure</label>
            <Select
              value={state.plotMeasure}
              onChange={(e) => {
                const nextM = e.target.value as PlotMeasure;
                const mMeta = T2_MEASURES.find((m) => m.id === nextM);
                dispatch({
                  type: "PATCH",
                  patch: {
                    t2PresetId: null,
                    plotMeasure: nextM,
                    plotTransform:
                      state.plotTransform === "percentage" && mMeta && !mMeta.isAdditive
                        ? "raw"
                        : state.plotTransform,
                  },
                });
              }}
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {T2_MEASURES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {plotMeta.requiresGroup && (
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-foreground block">
              Series Group (Required)
            </label>
            <Select
              value={state.plotGroup === "none" ? "" : state.plotGroup}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, plotGroup: e.target.value as PlotDimension },
                })
              }
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {T2_GROUP_DIMENSIONS.filter((g) => g.id !== state.plotDimension).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </Select>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-2xs font-medium text-foreground block">Transform</label>
            <Select
              value={state.plotTransform}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, plotTransform: e.target.value as PlotTransform },
                })
              }
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {plotMeta.compatibleTransforms.map((t: PlotTransform) => {
                const mMeta = T2_MEASURES.find((m) => m.id === state.plotMeasure);
                const disabled = t === "percentage" && mMeta && !mMeta.isAdditive;
                return (
                  <option key={t} value={t} disabled={disabled}>
                    {t === "raw"
                      ? "Raw Values"
                      : t === "percentage"
                      ? "Percentage Share (%)"
                      : t === "cumulative"
                      ? "Cumulative Total"
                      : "Logarithmic (log10)"}
                  </option>
                );
              })}
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-2xs font-medium text-foreground block">Sort Order</label>
            <Select
              value={state.plotSortOrder}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, plotSortOrder: e.target.value as PlotSortOrder },
                })
              }
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {plotMeta.requiresTemporal ? (
                <>
                  <option value="chrono">Chronological (Oldest → Newest)</option>
                  <option value="desc">Highest Value First</option>
                </>
              ) : (
                <>
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                  <option value="alpha">Alphabetical</option>
                </>
              )}
            </Select>
          </div>

          {plotMeta.supportsTopN && (
            <div className="space-y-1">
              <label className="text-2xs font-medium text-foreground block">Top N Limit</label>
              <Select
                value={String(state.plotLimit)}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: {
                      t2PresetId: null,
                      plotLimit: e.target.value === "all" ? "all" : Number(e.target.value),
                    },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
              >
                <option value="6">Top 6</option>
                <option value="8">Top 8</option>
                <option value="10">Top 10</option>
                <option value="12">Top 12</option>
                <option value="20">Top 20</option>
                <option value="all">All Categories</option>
              </Select>
            </div>
          )}
        </div>

        {state.plotTransform === "log" && (
          <p className="text-3xs text-muted-foreground">
            Logarithmic scale applies log10(value + 1), safely handling 0 values while compressing large outliers.
          </p>
        )}
      </div>

      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <div className="flex items-center gap-1.5 text-2xs font-semibold tracking-tight text-muted-foreground">
          <Filter className="h-3 w-3" />
          <span>Data Filters</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <UniversalFolderSelect
            folders={folders}
            value={state.filterFolderId === "all" ? "" : state.filterFolderId}
            onChange={(id) =>
              dispatch({
                type: "PATCH",
                patch: { t2PresetId: null, filterFolderId: id || "all" },
              })
            }
            allowRoot={true}
            rootLabel="All Folders"
          />
          <Select
            value={state.filterProtocol}
            onChange={(e) =>
              dispatch({
                type: "PATCH",
                patch: {
                  t2PresetId: null,
                  filterProtocol: e.target.value as "all" | "https" | "http",
                },
              })
            }
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
          >
            <option value="all">All Protocols (HTTPS &amp; HTTP)</option>
            <option value="https">HTTPS Only</option>
            <option value="http">HTTP Only</option>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.filterOnlyFavorites}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, filterOnlyFavorites: e.target.checked },
                })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Favorites Only</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.filterOnlyAlive}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, filterOnlyAlive: e.target.checked },
                })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Alive Only</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.filterExcludeArchived}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, filterExcludeArchived: e.target.checked },
                })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Exclude Archived</span>
          </label>
        </div>
      </div>

      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <span className="text-2xs font-semibold tracking-tight text-muted-foreground block">
          Appearance
        </span>
        <div className="grid grid-cols-2 gap-2">
          <Select
            value={state.plotColorScheme}
            onChange={(e) =>
              dispatch({
                type: "PATCH",
                patch: { t2PresetId: null, plotColorScheme: e.target.value },
              })
            }
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
          >
            <option value="tableau10">Tableau 10</option>
            <option value="category10">Category 10</option>
            <option value="paired">Paired</option>
            <option value="set2">Pastel Set 2</option>
            <option value="viridis">Viridis</option>
          </Select>

          {plotMeta.supportsCurve && (
            <Select
              value={state.plotCurve}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t2PresetId: null, plotCurve: e.target.value as ObservableCurveType },
                })
              }
              className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              <option value="natural">Curve: Natural</option>
              <option value="monotone-x">Curve: Monotone</option>
              <option value="linear">Curve: Linear</option>
              <option value="step">Curve: Step</option>
            </Select>
          )}
        </div>

        <div className="flex flex-wrap gap-3 text-xs pt-1">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.plotShowGrid}
              onChange={(e) => dispatch({ type: "PATCH", patch: { plotShowGrid: e.target.checked } })}
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Gridlines</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.plotShowTip}
              onChange={(e) => dispatch({ type: "PATCH", patch: { plotShowTip: e.target.checked } })}
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Value Tips</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.plotShowLegend}
              onChange={(e) =>
                dispatch({ type: "PATCH", patch: { plotShowLegend: e.target.checked } })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Legend</span>
          </label>
        </div>
      </div>
    </div>
  );
}
