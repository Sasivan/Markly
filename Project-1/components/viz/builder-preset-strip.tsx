"use client";

import * as React from "react";
import { Sparkles, RotateCcw, Check } from "lucide-react";

export interface BuilderPresetItem {
  id: string;
  label: string;
  desc: string;
  badge?: string;
}

interface BuilderPresetStripProps {
  presets: BuilderPresetItem[];
  activePresetId: string | null;
  onSelectPreset: (id: string) => void;
  onReset?: () => void;
}

export function BuilderPresetStrip({
  presets,
  activePresetId,
  onSelectPreset,
  onReset,
}: BuilderPresetStripProps) {
  const activePreset = presets.find((p) => p.id === activePresetId);

  return (
    <div className="space-y-2 p-2.5 rounded-xl border border-border/70 bg-secondary/20">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-2xs font-semibold uppercase tracking-wider text-foreground">
            Start with a Preset
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`text-3xs font-mono px-1.5 py-0.5 rounded border ${
              activePreset
                ? "bg-primary/10 text-primary border-primary/30 font-semibold"
                : "bg-secondary text-muted-foreground border-border/60"
            }`}
          >
            {activePreset ? activePreset.label : "Custom Configuration"}
          </span>
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="text-3xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-secondary cursor-pointer transition-colors"
              title="Reset configuration to defaults"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {presets.map((p) => {
          const isSelected = activePresetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPreset(p.id)}
              className={`text-left p-2 rounded-lg border transition-all cursor-pointer flex flex-col gap-0.5 ${
                isSelected
                  ? "bg-primary/10 border-primary/50 shadow-surface ring-1 ring-primary/30"
                  : "bg-card border-border/70 hover:border-primary/35 hover:bg-secondary/40"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-foreground truncate flex items-center gap-1">
                  {isSelected && <Check className="h-3 w-3 text-primary shrink-0" />}
                  <span className="truncate">{p.label}</span>
                </span>
                {p.badge && (
                  <span className="text-3xs font-mono uppercase px-1 py-0.5 rounded bg-secondary/80 text-muted-foreground border border-border/50 shrink-0">
                    {p.badge}
                  </span>
                )}
              </div>
              <span className="text-3xs text-muted-foreground line-clamp-1">{p.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
