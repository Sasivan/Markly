"use client";

import * as React from "react";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Filter, Info } from "lucide-react";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { BuilderPresetStrip } from "./builder-preset-strip";
import type { VizChartType, VizDimension, VizMeasure, VizSplitByDimension } from "@/lib/viz";
import {
  CLASSIC_CHART_CATALOG,
  T3_PRESETS,
  T3_TIME_DIMENSIONS,
} from "@/lib/viz/builder-catalog";
type ClassicChartCatalogEntry = (typeof CLASSIC_CHART_CATALOG)[number];
import type { Folder as FolderType } from "@/server/db/schema";
import {
  T3_ALL_DIMENSIONS,
  T3_ALL_MEASURES,
  T3_SPLIT_DIMENSIONS,
  type VisualBuilderAction,
  type VisualBuilderState,
  type VisualCategory,
} from "./builder-state";

interface BuilderT3PanelProps {
  state: VisualBuilderState;
  chartMeta: ClassicChartCatalogEntry;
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

export function BuilderT3Panel({
  state,
  chartMeta,
  folders,
  dispatch,
  onPlaceStudioUnit,
}: BuilderT3PanelProps) {
  return (
    <div className="space-y-4 mk-fade-in">
      <div className="flex items-center justify-between pb-1 border-b border-border/50">
        <span className="mk-eyebrow">Classic Charts (8 Formats)</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onPlaceStudioUnit(
              "studio_classic_charts",
              "Classic Charts Analytics Studio (8 Formats)",
              "chart_studio",
              "bar-chart-3",
              STUDIO_ACCENTS.classicCharts
            )
          }
          className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
        >
          Add Full Studio to Destination
        </Button>
      </div>

      <BuilderPresetStrip
        presets={T3_PRESETS.map((p) => ({
          id: p.id,
          label: p.label,
          desc: p.desc,
          badge: CLASSIC_CHART_CATALOG.find((c) => c.type === p.chartType)?.label,
        }))}
        activePresetId={state.t3PresetId}
        onSelectPreset={(presetId) => dispatch({ type: "APPLY_T3_PRESET", presetId })}
        onReset={() => dispatch({ type: "APPLY_T3_PRESET", presetId: "top_domains_visits" })}
      />

      <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <div className="space-y-1">
          <label className="text-2xs font-semibold text-foreground block">Chart Format</label>
          <Select
            value={state.chartType}
            onChange={(e) =>
              dispatch({ type: "SELECT_CHART_TYPE", chartType: e.target.value as VizChartType })
            }
            className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
          >
            {CLASSIC_CHART_CATALOG.map((c) => (
              <option key={c.type} value={c.type}>
                {c.label} — {c.desc}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {chartMeta.supportsDimension && (
            <div className="space-y-1">
              <label className="text-2xs font-semibold text-foreground block">
                {chartMeta.requiresTimeDimension
                  ? "Date Dimension (Required)"
                  : "Category / Dimension"}
              </label>
              <Select
                value={state.chartDimension}
                onChange={(e) => {
                  const nextDim = e.target.value as VizDimension;
                  dispatch({
                    type: "PATCH",
                    patch: {
                      t3PresetId: null,
                      chartDimension: nextDim,
                      chartMeasure:
                        nextDim === "domain" && state.chartMeasure === "distinct_domains"
                          ? "count"
                          : state.chartMeasure,
                    },
                  });
                }}
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
              >
                {T3_ALL_DIMENSIONS.filter((d) => {
                  if (chartMeta.requiresTimeDimension) return T3_TIME_DIMENSIONS.includes(d.id);
                  if (!chartMeta.allowsTagDimension && d.id === "tag") return false;
                  return true;
                }).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className={`space-y-1 ${!chartMeta.supportsDimension ? "sm:col-span-2" : ""}`}>
            <label className="text-2xs font-semibold text-foreground block">Measure</label>
            <Select
              value={state.chartMeasure}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t3PresetId: null, chartMeasure: e.target.value as VizMeasure },
                })
              }
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {T3_ALL_MEASURES.filter(
                (m) => !(state.chartDimension === "domain" && m.id === "distinct_domains")
              ).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {state.chartDimension === "tag" && chartMeta.allowsTagDimension && (
          <p className="text-3xs text-muted-foreground flex items-center gap-1">
            <Info className="h-3 w-3 shrink-0 text-primary" />
            <span>
              Bookmarks with multiple tags contribute to each assigned tag category (overlapping totals).
            </span>
          </p>
        )}

        {chartMeta.requiresBreakdown && (
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-foreground block">
              Breakdown Dimension (Required)
            </label>
            <Select
              value={state.chartSplitBy === "none" ? "" : state.chartSplitBy}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t3PresetId: null, chartSplitBy: e.target.value as VizSplitByDimension },
                })
              }
              className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              {T3_SPLIT_DIMENSIONS.filter((s) => s.id !== (state.chartDimension as string)).map(
                (s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                )
              )}
            </Select>
          </div>
        )}

        {chartMeta.supportsKpiFormat && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Prefix</label>
              <Input
                type="text"
                value={state.chartValuePrefix}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t3PresetId: null, chartValuePrefix: e.target.value },
                  })
                }
                placeholder="e.g. $"
                className="bg-background"
              />
            </div>
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Suffix</label>
              <Input
                type="text"
                value={state.chartValueSuffix}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t3PresetId: null, chartValueSuffix: e.target.value },
                  })
                }
                placeholder="e.g. +"
                className="bg-background"
              />
            </div>
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Unit Label</label>
              <Input
                type="text"
                value={state.chartUnitLabel}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t3PresetId: null, chartUnitLabel: e.target.value },
                  })
                }
                placeholder="e.g. Bookmarks"
                className="bg-background"
              />
            </div>
          </div>
        )}

        {(chartMeta.supportsSort || chartMeta.supportsTopN || chartMeta.supportsTableLimit) && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {chartMeta.supportsSort && (
              <div className="space-y-1">
                <label className="text-2xs font-medium text-foreground block">Sort</label>
                <Select
                  value={`${state.chartSortBy}:${state.chartSortDir}`}
                  onChange={(e) => {
                    const [by, dir] = e.target.value.split(":") as [
                      "measure" | "dimension",
                      "asc" | "desc",
                    ];
                    dispatch({
                      type: "PATCH",
                      patch: { t3PresetId: null, chartSortBy: by, chartSortDir: dir },
                    });
                  }}
                  className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                >
                  <option value="measure:desc">Value (High → Low)</option>
                  <option value="measure:asc">Value (Low → High)</option>
                  <option value="dimension:asc">Name (A → Z)</option>
                  <option value="dimension:desc">Name (Z → A)</option>
                </Select>
              </div>
            )}

            {(chartMeta.supportsTopN || chartMeta.supportsTableLimit) && (
              <div className="space-y-1">
                <label className="text-2xs font-medium text-foreground block">
                  {chartMeta.supportsTableLimit
                    ? "Rows to Display"
                    : state.chartType === "donut"
                    ? "Slice Limit"
                    : "Top N Limit"}
                </label>
                <Select
                  value={state.chartLimit}
                  onChange={(e) =>
                    dispatch({
                      type: "PATCH",
                      patch: { t3PresetId: null, chartLimit: Number(e.target.value) },
                    })
                  }
                  className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
                >
                  {[5, 6, 8, 10, 12, 15, 20, 30].map((n) => (
                    <option key={n} value={n}>
                      {chartMeta.supportsTableLimit ? `${n} rows` : `Top ${n}`}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        )}

        {(chartMeta.supportsOtherBucket || chartMeta.supportsGrid || chartMeta.supportsLegend) && (
          <div className="flex flex-wrap gap-3 text-xs pt-1">
            {chartMeta.supportsOtherBucket && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.chartOtherBucket}
                  onChange={(e) =>
                    dispatch({
                      type: "PATCH",
                      patch: { t3PresetId: null, chartOtherBucket: e.target.checked },
                    })
                  }
                  className="accent-primary h-3.5 w-3.5"
                />
                <span>Group overflow into &quot;Other&quot;</span>
              </label>
            )}
            {chartMeta.supportsGrid && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.chartShowGrid}
                  onChange={(e) =>
                    dispatch({ type: "PATCH", patch: { chartShowGrid: e.target.checked } })
                  }
                  className="accent-primary h-3.5 w-3.5"
                />
                <span>Gridlines</span>
              </label>
            )}
            {chartMeta.supportsLegend && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.chartShowLegend}
                  onChange={(e) =>
                    dispatch({ type: "PATCH", patch: { chartShowLegend: e.target.checked } })
                  }
                  className="accent-primary h-3.5 w-3.5"
                />
                <span>Legend</span>
              </label>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-2xs font-semibold tracking-tight text-muted-foreground">
            <Filter className="h-3 w-3" />
            <span>Filters</span>
          </div>
          <span className="text-3xs font-mono text-muted-foreground">Workspace In-Memory Query Engine</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <UniversalFolderSelect
            folders={folders}
            value={state.chartFilterFolderId === "all" ? "" : state.chartFilterFolderId}
            onChange={(id) =>
              dispatch({
                type: "PATCH",
                patch: { t3PresetId: null, chartFilterFolderId: id || "all" },
              })
            }
            allowRoot={true}
            rootLabel="All Folders"
          />
          <Select
            value={state.chartFilterStatus}
            onChange={(e) =>
              dispatch({
                type: "PATCH",
                patch: {
                  t3PresetId: null,
                  chartFilterStatus: e.target.value as "all" | "alive" | "dead" | "pending",
                },
              })
            }
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
          >
            <option value="all">Status: All</option>
            <option value="alive">Alive Only</option>
            <option value="dead">Dead Only</option>
            <option value="pending">Pending Check</option>
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Select
            value={state.chartFilterFavorite}
            onChange={(e) =>
              dispatch({
                type: "PATCH",
                patch: {
                  t3PresetId: null,
                  chartFilterFavorite: e.target.value as "all" | "favorites_only",
                },
              })
            }
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
          >
            <option value="all">All Bookmarks</option>
            <option value="favorites_only">Starred Favorites Only</option>
          </Select>
          <Select
            value={state.chartFilterDateRange}
            onChange={(e) =>
              dispatch({
                type: "PATCH",
                patch: {
                  t3PresetId: null,
                  chartFilterDateRange: e.target.value as "all" | "24h" | "7d" | "30d" | "90d" | "1y",
                },
              })
            }
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs text-foreground"
          >
            <option value="all">Date Range: All Time</option>
            <option value="24h">Past 24 Hours</option>
            <option value="7d">Past 7 Days</option>
            <option value="30d">Past 30 Days</option>
            <option value="90d">Past 90 Days</option>
            <option value="1y">Past Year</option>
          </Select>
        </div>

        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={state.chartFilterExcludeArchived}
            onChange={(e) =>
              dispatch({
                type: "PATCH",
                patch: { t3PresetId: null, chartFilterExcludeArchived: e.target.checked },
              })
            }
            className="accent-primary h-3.5 w-3.5"
          />
          <span>Exclude Archived Bookmarks</span>
        </label>
      </div>
    </div>
  );
}
