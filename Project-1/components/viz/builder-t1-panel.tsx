"use client";

import * as React from "react";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Info } from "lucide-react";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { BuilderPresetStrip } from "./builder-preset-strip";
import {
  T1_DISPLAY_LAYOUTS,
  T1_LIMIT_OPTIONS,
  T1_PRESETS,
  T1_SORT_OPTIONS,
  T1_SOURCES,
  type T1SiteLimit,
  type T1SiteSort,
  type T1SiteSource,
} from "@/lib/viz/builder-catalog";
import type { Folder as FolderType } from "@/server/db/schema";
import type { VisualBuilderAction, VisualBuilderState, VisualCategory } from "./builder-state";

interface BuilderT1PanelProps {
  state: VisualBuilderState;
  folders: FolderType[];
  uniqueTags: string[];
  dispatch: React.Dispatch<VisualBuilderAction>;
  onPlaceStudioUnit: (
    studioId: string,
    studioTitle: string,
    category: VisualCategory,
    studioIcon: string,
    studioColor: string
  ) => void;
}

export function BuilderT1Panel({
  state,
  folders,
  uniqueTags,
  dispatch,
  onPlaceStudioUnit,
}: BuilderT1PanelProps) {
  return (
    <div className="space-y-4 mk-fade-in">
      <div className="flex items-center justify-between pb-1 border-b border-border/50">
        <span className="mk-eyebrow">Sites Reference Box</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onPlaceStudioUnit(
              "studio_sites_matrix",
              "Sites Matrix Reference Studio",
              "sites_studio",
              "compass",
              STUDIO_ACCENTS.sitesMatrix
            )
          }
          className="h-6 px-2 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-2xs font-medium cursor-pointer"
        >
          Add Full Studio to Destination
        </Button>
      </div>

      <BuilderPresetStrip
        presets={T1_PRESETS.map((p) => ({
          id: p.id,
          label: p.label,
          desc: p.desc,
          badge: p.config.viewMode,
        }))}
        activePresetId={state.t1PresetId}
        onSelectPreset={(presetId) => dispatch({ type: "APPLY_T1_PRESET", presetId })}
        onReset={() => dispatch({ type: "APPLY_T1_PRESET", presetId: "quick_access" })}
      />

      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <span className="text-2xs font-semibold tracking-tight text-muted-foreground block">
          1. Content Source
        </span>
        <Select
          value={state.siteSource}
          onChange={(e) => {
            const next = e.target.value as T1SiteSource;
            dispatch({
              type: "PATCH",
              patch: {
                t1PresetId: null,
                siteSource: next,
                selectedFolderId: next !== "folder" ? "" : state.selectedFolderId,
                selectedTag: next !== "tag" ? "" : state.selectedTag,
              },
            });
          }}
          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground"
        >
          {T1_SOURCES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label} — {s.desc}
            </option>
          ))}
        </Select>

        {state.siteSource === "folder" && (
          <div className="space-y-2 pt-1">
            <UniversalFolderSelect
              folders={folders}
              value={state.selectedFolderId}
              onChange={(id) =>
                dispatch({
                  type: "PATCH",
                  patch: { t1PresetId: null, selectedFolderId: id || "" },
                })
              }
              allowRoot={false}
              placeholder="Select a target folder (required)..."
            />
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={state.siteIncludeSubfolders}
                onChange={(e) =>
                  dispatch({
                    type: "PATCH",
                    patch: { t1PresetId: null, siteIncludeSubfolders: e.target.checked },
                  })
                }
                className="rounded border-border accent-primary h-3.5 w-3.5"
              />
              <span>Include bookmarks from subfolders</span>
            </label>
          </div>
        )}

        {state.siteSource === "tag" && (
          <div className="pt-1">
            <Select
              value={state.selectedTag}
              onChange={(e) =>
                dispatch({
                  type: "PATCH",
                  patch: { t1PresetId: null, selectedTag: e.target.value },
                })
              }
              className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
            >
              <option value="">Select a target tag (required)...</option>
              {uniqueTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <span className="text-2xs font-semibold tracking-tight text-muted-foreground block">
          2. Presentation &amp; Sizing
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {T1_DISPLAY_LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() =>
                dispatch({ type: "PATCH", patch: { t1PresetId: null, siteViewMode: l.id } })
              }
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                state.siteViewMode === l.id
                  ? "bg-primary text-primary-foreground border-primary font-semibold"
                  : "bg-background text-muted-foreground border-border hover:text-foreground"
              }`}
              title={l.desc}
            >
              {l.label}
            </button>
          ))}
        </div>
        {state.siteViewMode === "table" && (
          <p className="text-3xs text-muted-foreground flex items-center gap-1">
            <Info className="h-3 w-3 shrink-0 text-primary" />
            <span>Displays individual bookmark records (unlike the aggregate Summary Table in T3).</span>
          </p>
        )}

        <div className="space-y-1 pt-1">
          <label className="text-2xs font-medium text-foreground block">Sites to Show</label>
          <Select
            value={String(state.siteLimit)}
            onChange={(e) => {
              const v = e.target.value;
              dispatch({
                type: "PATCH",
                patch: {
                  t1PresetId: null,
                  siteLimit: v === "auto" || v === "all" ? v : (Number(v) as T1SiteLimit),
                },
              });
            }}
            className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
          >
            {T1_LIMIT_OPTIONS.map((opt) => (
              <option key={String(opt.value)} value={String(opt.value)}>
                {opt.label}
              </option>
            ))}
          </Select>
          <p className="text-3xs text-muted-foreground">
            Auto-Fit dynamically adjusts the number of visible sites to fit the widget box dimensions.
          </p>
        </div>
      </div>

      <div className="space-y-2 p-3 rounded-xl border border-border/60 bg-secondary/10">
        <span className="text-2xs font-semibold tracking-tight text-muted-foreground block">
          3. Sorting
        </span>
        <Select
          value={state.siteSortBy}
          onChange={(e) =>
            dispatch({
              type: "PATCH",
              patch: { t1PresetId: null, siteSortBy: e.target.value as T1SiteSort },
            })
          }
          className="w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground"
        >
          {T1_SORT_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
