"use client";

import * as React from "react";
import {
  Activity,
  BarChart3,
  Clock,
  Compass,
  Eye,
  EyeOff,
  FileEdit,
  Folder,
  Globe,
  GripVertical,
  Hash,
  Inbox,
  PieChart,
  Star,
  TrendingUp,
  Zap,
} from "lucide-react";
import type { HomeWidgetConfig, HomeWidgetKey, WidgetColSpan } from "./home-layout-defaults";

export type BoxResizeDirection = "width" | "height" | "both" | "e" | "w" | "s" | "n" | "se" | "sw" | "ne" | "nw";

const COL_SPAN_CLASSES: Record<WidgetColSpan, string> = {
  2: "col-span-12 sm:col-span-2",
  3: "col-span-12 sm:col-span-3",
  4: "col-span-12 sm:col-span-4",
  6: "col-span-12 sm:col-span-6",
  8: "col-span-12 sm:col-span-8",
  9: "col-span-12 sm:col-span-9",
  12: "col-span-12",
};

const SPAN_LABELS: Record<WidgetColSpan, string> = {
  12: "Full (100%)",
  9: "3/4 (75%)",
  8: "2/3 (67%)",
  6: "1/2 (50%)",
  4: "1/3 (33%)",
  3: "1/4 (25%)",
  2: "1/6 (16%)",
};

function getWidgetIcon(id: string) {
  if (id.startsWith("custom:")) return <BarChart3 className="h-4 w-4 text-primary shrink-0" />;
  switch (id) {
    case "heatmap":
      return <Activity className="h-4 w-4 text-emerald-500 shrink-0" />;
    case "scratchpad":
      return <FileEdit className="h-4 w-4 text-primary shrink-0" />;
    case "folders":
      return <Folder className="h-4 w-4 text-primary shrink-0" />;
    case "recent":
      return <Clock className="h-4 w-4 text-cyan-500 shrink-0" />;
    case "favorites":
      return <Star className="h-4 w-4 text-amber-500 shrink-0" />;
    case "unsorted":
      return <Inbox className="h-4 w-4 text-purple-500 shrink-0" />;
    case "tags":
      return <Hash className="h-4 w-4 text-pink-500 shrink-0" />;
    case "spectrum":
      return <Zap className="h-4 w-4 text-primary shrink-0" />;
    case "analytics_velocity":
      return <TrendingUp className="h-4 w-4 text-emerald-500 shrink-0" />;
    case "analytics_domains":
      return <Globe className="h-4 w-4 text-primary shrink-0" />;
    case "analytics_radar":
      return <Compass className="h-4 w-4 text-violet-500 shrink-0" />;
    case "analytics_tags":
      return <PieChart className="h-4 w-4 text-orange-500 shrink-0" />;
    default:
      return <BarChart3 className="h-4 w-4 text-primary shrink-0" />;
  }
}

interface HomeLayoutWidgetCardProps {
  widget: HomeWidgetConfig;
  index: number;
  isDragging: boolean;
  isOver: boolean;
  isResizing: boolean;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  onToggleVisibility: (id: HomeWidgetKey) => void;
  onCycleColSpan: (id: string) => void;
  onToggleRowSpan: (id: string) => void;
  onStartBoxResize: (widgetId: string, dir: BoxResizeDirection, e: React.MouseEvent) => void;
}

export function HomeLayoutWidgetCard({
  widget,
  index,
  isDragging,
  isOver,
  isResizing,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onToggleVisibility,
  onCycleColSpan,
  onToggleRowSpan,
  onStartBoxResize,
}: HomeLayoutWidgetCardProps) {
  const currentSpan = widget.colSpan ?? (widget.span === "2" ? 12 : 6);
  const colSpanClass = COL_SPAN_CLASSES[currentSpan] || "col-span-12 sm:col-span-6";
  const spanLabel = SPAN_LABELS[currentSpan] || `${currentSpan}/12`;

  const edgeBarClass = (vertical: boolean) =>
    vertical
      ? `w-1 h-8 rounded-full transition-[width,background-color] ${
          isResizing ? "bg-primary w-1.5 shadow-sm" : "bg-muted-foreground/50 hover:bg-primary hover:w-1.5"
        }`
      : `h-1 w-12 rounded-full transition-[width,background-color] ${
          isResizing ? "bg-primary h-1.5 shadow-sm" : "bg-muted-foreground/50 hover:bg-primary hover:h-1.5"
        }`;

  return (
    <div
      draggable={!isResizing}
      onDragStart={(e) => onDragStart(e, index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, index)}
      onDragEnd={onDragEnd}
      className={`layout-widget-card group/card relative p-3 rounded-xl border text-xs transition-colors select-none cursor-grab active:cursor-grabbing flex flex-col justify-between gap-2.5 ${
        widget.rowSpan === 2 ? "min-h-36" : "min-h-24"
      } ${colSpanClass} ${
        isDragging
          ? "opacity-30 border-dashed border-primary scale-95"
          : isOver
          ? "ring-2 ring-primary border-primary bg-primary/10 scale-[1.01] shadow-surface"
          : isResizing
          ? "ring-2 ring-primary border-primary bg-primary/10 shadow-surface"
          : widget.visible
          ? "bg-secondary/40 border-border hover:border-border-strong hover:bg-secondary/70 shadow-surface"
          : "bg-muted/20 border-border/40 opacity-55"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1 rounded-md bg-background border border-border shrink-0 shadow-surface">
            {getWidgetIcon(widget.id)}
          </div>
          <div className="min-w-0">
            <span
              className={`font-semibold text-xs truncate block ${
                widget.visible ? "text-foreground" : "text-muted-foreground line-through"
              }`}
            >
              {widget.label}
            </span>
            <span className="text-3xs text-muted-foreground font-mono">Slot #{index + 1}</span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <GripVertical className="h-4 w-4 text-muted-foreground/60 group-hover/card:text-foreground cursor-grab" />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border/40 text-2xs gap-1.5 relative z-10">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleVisibility(widget.id);
          }}
          className={`px-2 py-0.5 rounded-md border flex items-center gap-1 cursor-pointer transition-colors ${
            widget.visible
              ? "bg-background border-border text-foreground hover:bg-accent"
              : "bg-destructive/10 border-destructive/20 text-destructive hover:bg-destructive/20"
          }`}
          title={widget.visible ? "Hide this box" : "Show this box"}
        >
          {widget.visible ? <Eye className="h-3 w-3 text-primary" /> : <EyeOff className="h-3 w-3" />}
          <span>{widget.visible ? "Active" : "Hidden"}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCycleColSpan(widget.id);
          }}
          className="flex items-center gap-1 font-mono text-3xs text-muted-foreground hover:text-foreground bg-background/80 hover:bg-background px-2 py-0.5 rounded-md border border-border/60 cursor-pointer transition-colors shadow-surface"
          title="Click to cycle width, or drag right/bottom edges to resize directly"
        >
          <span className="font-semibold text-foreground">{spanLabel}</span>
          <span className="opacity-40">•</span>
          <span className={widget.rowSpan === 2 ? "text-primary font-semibold" : ""}>
            {widget.rowSpan === 2 ? "2x Tall" : "1x"}
          </span>
        </button>
      </div>

      <div
        onMouseDown={(e) => onStartBoxResize(widget.id, "e", e)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onCycleColSpan(widget.id);
        }}
        className="absolute top-1 -right-1.5 bottom-1 w-3 cursor-ew-resize z-20 flex items-center justify-center opacity-0 group-hover/card:opacity-100 hover:!opacity-100 transition-opacity select-none"
        title="Drag right edge to resize column width (Double-click to cycle)"
      >
        <div className={edgeBarClass(true)} />
      </div>

      <div
        onMouseDown={(e) => onStartBoxResize(widget.id, "w", e)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onCycleColSpan(widget.id);
        }}
        className="absolute top-1 -left-1.5 bottom-1 w-3 cursor-ew-resize z-20 flex items-center justify-center opacity-0 group-hover/card:opacity-100 hover:!opacity-100 transition-opacity select-none"
        title="Drag left edge to resize column width"
      >
        <div className={edgeBarClass(true)} />
      </div>

      <div
        onMouseDown={(e) => onStartBoxResize(widget.id, "s", e)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onToggleRowSpan(widget.id);
        }}
        className="absolute -bottom-1.5 left-1 right-1 h-3 cursor-ns-resize z-20 flex items-center justify-center opacity-0 group-hover/card:opacity-100 hover:!opacity-100 transition-opacity select-none"
        title="Drag bottom edge to toggle 1x standard / 2x Bento tall"
      >
        <div className={edgeBarClass(false)} />
      </div>

      <div
        onMouseDown={(e) => onStartBoxResize(widget.id, "n", e)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onToggleRowSpan(widget.id);
        }}
        className="absolute -top-1.5 left-1 right-1 h-3 cursor-ns-resize z-20 flex items-center justify-center opacity-0 group-hover/card:opacity-100 hover:!opacity-100 transition-opacity select-none"
        title="Drag top edge to resize height"
      >
        <div className={edgeBarClass(false)} />
      </div>

      {(
        [
          { dir: "se" as const, pos: "-bottom-1 -right-1 items-end justify-end cursor-nwse-resize", dots: [[14, 14], [9, 14], [14, 9], [4, 14], [9, 9], [14, 4]] },
          { dir: "sw" as const, pos: "-bottom-1 -left-1 items-end justify-start cursor-nesw-resize", dots: [[2, 14], [7, 14], [2, 9], [12, 14], [7, 9], [2, 4]] },
          { dir: "ne" as const, pos: "-top-1 -right-1 items-start justify-end cursor-nesw-resize", dots: [[14, 2], [9, 2], [14, 7], [4, 2], [9, 7], [14, 12]] },
          { dir: "nw" as const, pos: "-top-1 -left-1 items-start justify-start cursor-nwse-resize", dots: [[2, 2], [7, 2], [2, 7], [12, 2], [7, 7], [2, 12]] },
        ] as const
      ).map((c) => (
        <div
          key={c.dir}
          onMouseDown={(e) => onStartBoxResize(widget.id, c.dir, e)}
          className={`absolute ${c.pos} w-5 h-5 z-30 flex p-0.5 opacity-0 group-hover/card:opacity-100 hover:!opacity-100 transition-opacity select-none`}
          title="Drag corner to freely resize width and height"
        >
          <svg className="w-3 h-3 text-muted-foreground/70 hover:text-primary transition-colors" viewBox="0 0 16 16" fill="currentColor">
            {c.dots.map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="1.5" />
            ))}
          </svg>
        </div>
      ))}
    </div>
  );
}
