"use client";

import * as React from "react";
import { Check, ChevronDown, LayoutGrid, List, Rows3, Table as TableIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CardCoverStyle, WidgetViewMode } from "./widget-box-types";

const VIEW_MODE_OPTIONS: { id: WidgetViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "cards", label: "Visual Cards", icon: LayoutGrid },
  { id: "grid", label: "Grid Cards", icon: LayoutGrid },
  { id: "list", label: "Document List", icon: List },
  { id: "table", label: "Data Table", icon: TableIcon },
  { id: "compact", label: "Compact Rows", icon: Rows3 },
];

const CARD_COVER_VARIATIONS: { id: CardCoverStyle; label: string }[] = [
  { id: "thumbnail", label: "Snapshot" },
  { id: "monogram", label: "Gradient" },
  { id: "icon", label: "Logo" },
];

interface WidgetBoxViewPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableViews: WidgetViewMode[];
  viewMode: WidgetViewMode;
  onViewModeChange: (mode: WidgetViewMode) => void;
  boxCoverStyle: CardCoverStyle;
  onSetBoxCoverStyle: (style: CardCoverStyle) => void;
}

export function WidgetBoxViewPopover({
  open,
  onOpenChange,
  availableViews,
  viewMode,
  onViewModeChange,
  boxCoverStyle,
  onSetBoxCoverStyle,
}: WidgetBoxViewPopoverProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="h-6 px-1.5 rounded-md bg-secondary/80 hover:bg-secondary text-foreground border border-border/50 text-2xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
          title="Switch widget view mode"
        >
          {(viewMode === "grid" || viewMode === "cards") && <LayoutGrid className="h-3 w-3 text-primary" />}
          {viewMode === "list" && <List className="h-3 w-3 text-primary" />}
          {viewMode === "table" && <TableIcon className="h-3 w-3 text-primary" />}
          {viewMode === "compact" && <Rows3 className="h-3 w-3 text-primary" />}
          <ChevronDown className="h-2.5 w-2.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-44 p-1.5 text-xs">
        <div className="mk-eyebrow px-1">View Mode</div>
        {VIEW_MODE_OPTIONS.filter((v) => availableViews.includes(v.id)).map((v) => {
          const Icon = v.icon;
          const isSel = viewMode === v.id;
          return (
            <div key={v.id} className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  onViewModeChange(v.id);
                  if (v.id !== "cards") onOpenChange(false);
                }}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-left transition-colors cursor-pointer ${
                  isSel ? "bg-primary/10 text-primary font-medium" : "text-foreground hover:bg-secondary"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className={`h-3 w-3 ${isSel ? "text-primary" : "text-muted-foreground"}`} />
                  <span className="text-2xs">{v.label}</span>
                </div>
                {isSel && <Check className="h-3 w-3 text-primary" />}
              </button>

              {v.id === "cards" && isSel && (
                <div className="pl-5 pr-1 py-1 space-y-1 bg-secondary/30 rounded-md">
                  <div className="mk-eyebrow flex items-center justify-between">
                    <span>3 Card Variations</span>
                    <span className="capitalize text-primary font-mono">{boxCoverStyle}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {CARD_COVER_VARIATIONS.map((cv) => (
                      <button
                        key={cv.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetBoxCoverStyle(cv.id);
                          if (viewMode !== "cards") onViewModeChange("cards");
                        }}
                        className={`px-1 py-1 rounded text-3xs font-medium border text-center cursor-pointer transition-colors ${
                          boxCoverStyle === cv.id
                            ? "bg-primary text-primary-foreground border-primary font-semibold"
                            : "bg-background text-foreground border-border hover:bg-secondary"
                        }`}
                        title={`Cover variant: ${cv.label}`}
                      >
                        {cv.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
