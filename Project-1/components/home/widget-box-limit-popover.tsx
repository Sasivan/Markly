"use client";

import * as React from "react";
import { ChevronDown, Minus, Plus, Sparkles } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { WidgetItemLimit } from "./widget-box-types";

export function WidgetBoxLimitPopover({
  open,
  onOpenChange,
  activeLimit,
  onSelectLimit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeLimit: WidgetItemLimit;
  onSelectLimit: (limit: WidgetItemLimit, shouldClose?: boolean) => void;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="h-6 px-2 rounded-md bg-secondary/80 hover:bg-secondary text-foreground border border-border/50 text-3xs font-mono flex items-center gap-1.5 cursor-pointer transition-colors shadow-surface"
          title="Change number of sites displayed or enable auto-fitting"
        >
          {activeLimit === "auto" ? (
            <span className="flex items-center gap-1 text-primary font-semibold">
              <Sparkles className="h-2.5 w-2.5" />
              <span>Auto</span>
            </span>
          ) : activeLimit === "all" ? (
            <span className="font-semibold">All sites</span>
          ) : (
            <span>{activeLimit} sites</span>
          )}
          <ChevronDown className="h-2.5 w-2.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={6} className="w-60 space-y-2.5 p-2.5 text-xs">
        <div className="flex items-center justify-between border-b border-border/60 pb-1.5">
          <span className="mk-eyebrow">Sites Displayed</span>
          <span className="text-3xs font-mono font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded">
            {activeLimit === "auto" ? "Adaptive" : activeLimit === "all" ? "All" : `${activeLimit} Max`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectLimit("auto", true)}
            className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
              activeLimit === "auto"
                ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                : "bg-secondary text-foreground border-border hover:bg-secondary/80"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Auto-Fit</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectLimit("all", true)}
            className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center cursor-pointer transition-colors ${
              activeLimit === "all"
                ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                : "bg-secondary text-foreground border-border hover:bg-secondary/80"
            }`}
          >
            Show All
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground">
            <span>Exact Count:</span>
            <span className="font-mono text-foreground font-semibold">
              {typeof activeLimit === "number" ? `${activeLimit} sites` : "Adaptive"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const current = typeof activeLimit === "number" ? activeLimit : 4;
                onSelectLimit(Math.max(1, current - 1));
              }}
              aria-label="Decrease sites limit"
              className="h-7 w-7 rounded-md bg-secondary hover:bg-secondary/80 text-foreground flex items-center justify-center font-semibold text-sm cursor-pointer transition-colors border border-border/60"
              title="Decrease sites"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="number"
              aria-label="Custom sites limit"
              min={1}
              max={60}
              value={typeof activeLimit === "number" ? activeLimit : ""}
              placeholder="Auto"
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val >= 1) onSelectLimit(val);
              }}
              className="flex-1 h-7 text-center font-mono text-xs bg-background rounded-md border border-border text-foreground focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={() => {
                const current = typeof activeLimit === "number" ? activeLimit : 4;
                onSelectLimit(Math.min(60, current + 1));
              }}
              aria-label="Increase sites limit"
              className="h-7 w-7 rounded-md bg-secondary hover:bg-secondary/80 text-foreground flex items-center justify-center font-semibold text-sm cursor-pointer transition-colors border border-border/60"
              title="Increase sites"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="space-y-1 pt-1 border-t border-border/50">
          <div className="flex items-center justify-between text-3xs text-muted-foreground">
            <span>Tune Slider</span>
            <span className="font-mono text-3xs">1 – 24 sites</span>
          </div>
          <input
            type="range"
            aria-label="Sites limit slider"
            min={1}
            max={24}
            value={typeof activeLimit === "number" ? activeLimit : 4}
            onChange={(e) => onSelectLimit(Number(e.target.value))}
            className="w-full accent-primary h-1.5 bg-secondary rounded-lg cursor-pointer"
          />
        </div>

        <div className="space-y-1 pt-1 border-t border-border/50">
          <div className="text-3xs text-muted-foreground font-medium">Quick Presets:</div>
          <div className="grid grid-cols-4 gap-1">
            {[2, 4, 6, 8, 10, 12, 16, 20].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => onSelectLimit(num, true)}
                className={`py-1 rounded text-2xs font-mono text-center cursor-pointer transition-colors border ${
                  activeLimit === num
                    ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                    : "bg-secondary/60 hover:bg-secondary text-foreground border-border/50"
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
