"use client";

import * as React from "react";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Filter } from "lucide-react";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { BuilderPresetStrip } from "./builder-preset-strip";
import { CURATED_INTEL_CATALOG, T4_PRESETS } from "@/lib/viz/builder-catalog";
import type { Folder as FolderType } from "@/server/db/schema";
import type { VisualBuilderAction, VisualBuilderState, VisualCategory } from "./builder-state";

interface BuilderT4PanelProps {
  state: VisualBuilderState;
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

export function BuilderT4Panel({
  state,
  folders,
  dispatch,
  onPlaceStudioUnit,
}: BuilderT4PanelProps) {
  return (
    <div className="space-y-4 mk-fade-in">
      <div className="flex items-center justify-between pb-1 border-b border-border/50">
        <span className="mk-eyebrow">Intelligence Systems (4 Core Engines)</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onPlaceStudioUnit(
              "studio_intel_systems",
              "Workspace Intelligence Systems Studio",
              "intel_studio",
              "layers",
              STUDIO_ACCENTS.intelSystems
            )
          }
          className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
        >
          Add Full Studio to Destination
        </Button>
      </div>

      <BuilderPresetStrip
        presets={T4_PRESETS.map((p) => ({
          id: p.id,
          label: p.label,
          desc: p.desc,
          badge: p.type,
        }))}
        activePresetId={state.t4PresetId}
        onSelectPreset={(presetId) => dispatch({ type: "APPLY_T4_PRESET", presetId })}
        onReset={() => dispatch({ type: "APPLY_T4_PRESET", presetId: "active_topic_cloud" })}
      />

      <div className="space-y-3 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <label className="text-2xs font-semibold text-foreground block">Intelligence System</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {CURATED_INTEL_CATALOG.map((sys) => (
            <button
              key={sys.id}
              type="button"
              onClick={() =>
                dispatch({ type: "PATCH", patch: { t4PresetId: null, intelType: sys.id } })
              }
              className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                state.intelType === sys.id
                  ? "bg-primary/10 border-primary text-foreground font-semibold"
                  : "bg-background border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <div className="text-xs font-semibold">{sys.label}</div>
              <div className="text-3xs text-muted-foreground line-clamp-1">{sys.desc}</div>
            </button>
          ))}
        </div>

        {state.intelType === "tags" && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50">
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Max Tags</label>
              <Select
                value={state.intelTagLimit}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t4PresetId: null, intelTagLimit: Number(e.target.value) },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
              >
                {[15, 30, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} tags
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Min Count</label>
              <Select
                value={state.intelMinTagCount}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t4PresetId: null, intelMinTagCount: Number(e.target.value) },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
              >
                {[1, 2, 3, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}+ sites
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Sort</label>
              <Select
                value={state.intelTagSort}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: {
                      t4PresetId: null,
                      intelTagSort: e.target.value as "count" | "alpha",
                    },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
              >
                <option value="count">Count</option>
                <option value="alpha">Alphabetical</option>
              </Select>
            </div>
          </div>
        )}

        {state.intelType === "wall" && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50">
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Max Sites</label>
              <Select
                value={state.intelWallLimit}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t4PresetId: null, intelWallLimit: Number(e.target.value) },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
              >
                {[24, 48, 72, 120].map((n) => (
                  <option key={n} value={n}>
                    {n} sites
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Sort</label>
              <Select
                value={state.intelWallSort}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: {
                      t4PresetId: null,
                      intelWallSort: e.target.value as "visits" | "recent" | "alpha",
                    },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
              >
                <option value="visits">Most Visits</option>
                <option value="recent">Recently Added</option>
                <option value="alpha">Alphabetical</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-3xs font-medium text-muted-foreground block">Density</label>
              <Select
                value={state.intelWallDensity}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: {
                      t4PresetId: null,
                      intelWallDensity: e.target.value as "compact" | "standard" | "cozy",
                    },
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-border bg-background text-xs"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="cozy">Cozy</option>
              </Select>
            </div>
          </div>
        )}

        {state.intelType === "graph" && (
          <div className="pt-2 border-t border-border/50 space-y-1">
            <label className="text-2xs font-medium text-foreground block">Graph Connection Depth</label>
            <div className="flex gap-2">
              {([1, 2, 3] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    dispatch({ type: "PATCH", patch: { t4PresetId: null, intelGraphDepth: d } })
                  }
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    state.intelGraphDepth === d
                      ? "bg-primary text-primary-foreground border-primary font-semibold"
                      : "bg-background border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Depth {d}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <div className="flex items-center gap-1.5 text-2xs font-semibold tracking-tight text-muted-foreground">
          <Filter className="h-3 w-3" />
          <span>Common Filters</span>
        </div>
        <UniversalFolderSelect
          folders={folders}
          value={state.intelScopeFolderId === "all" ? "" : state.intelScopeFolderId}
          onChange={(id) =>
            dispatch({
              type: "PATCH",
              patch: { t4PresetId: null, intelScopeFolderId: id || "all" },
            })
          }
          allowRoot={true}
          rootLabel="All Folders (Workspace Scope)"
        />
        <div className="flex flex-wrap gap-3 text-xs pt-1">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.intelOnlyFavorites}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t4PresetId: null, intelOnlyFavorites: e.target.checked },
                })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Favorites Only</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.intelOnlyAlive}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t4PresetId: null, intelOnlyAlive: e.target.checked },
                })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Alive Only</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.intelExcludeArchived}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t4PresetId: null, intelExcludeArchived: e.target.checked },
                })
              }
              className="accent-primary h-3.5 w-3.5"
            />
            <span>Exclude Archived</span>
          </label>
        </div>
      </div>
    </div>
  );
}
