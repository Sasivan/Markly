"use client";

import * as React from "react";
import type { BoxResizeDirection } from "./widget-box-types";

function CornerDots({ dots }: { dots: Array<[number, number]> }) {
  return (
    <svg className="w-3.5 h-3.5 text-muted-foreground/60 hover:text-primary transition-colors" viewBox="0 0 16 16" fill="currentColor">
      {dots.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="1.5" />
      ))}
    </svg>
  );
}

const SE_DOTS: Array<[number, number]> = [
  [14, 14],
  [9, 14],
  [4, 14],
  [14, 9],
  [9, 9],
  [14, 4],
];
const SW_DOTS: Array<[number, number]> = [
  [2, 14],
  [7, 14],
  [12, 14],
  [2, 9],
  [7, 9],
  [2, 4],
];
const NE_DOTS: Array<[number, number]> = [
  [14, 2],
  [9, 2],
  [4, 2],
  [14, 7],
  [9, 7],
  [14, 12],
];
const NW_DOTS: Array<[number, number]> = [
  [2, 2],
  [7, 2],
  [12, 2],
  [2, 7],
  [7, 7],
  [2, 12],
];

export function WidgetBoxResizeHandles({
  isPinned,
  isCollapsed,
  isResizing,
  startResize,
  onCycleColSpan,
  onToggleRowSpan,
}: {
  isPinned: boolean;
  isCollapsed: boolean;
  isResizing: BoxResizeDirection | null;
  startResize: (dir: BoxResizeDirection, e: React.MouseEvent) => void;
  onCycleColSpan: () => void;
  onToggleRowSpan: () => void;
}) {
  if (isPinned) return null;

  const isEast = isResizing === "width" || isResizing === "both" || isResizing === "e" || isResizing === "se" || isResizing === "ne";
  const isWest = isResizing === "w" || isResizing === "sw" || isResizing === "nw";
  const isSouth = isResizing === "height" || isResizing === "both" || isResizing === "s" || isResizing === "se" || isResizing === "sw";
  const isNorth = isResizing === "n" || isResizing === "ne" || isResizing === "nw";

  return (
    <>
      <div
        onMouseDown={(e) => startResize("e", e)}
        onDoubleClick={onCycleColSpan}
        className="absolute top-2 -right-2 bottom-2 w-4 cursor-ew-resize z-20 flex items-center justify-center opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
        title="Drag right edge to resize column width (Double-click to cycle 1/4 -> 1/3 -> 1/2 -> Full)"
      >
        <div className={`w-1 h-14 rounded-full transition-[width,background-color] ${isEast ? "bg-primary w-1.5 shadow-sm" : "bg-muted-foreground/40 hover:bg-primary hover:w-1.5"}`} />
      </div>

      <div
        onMouseDown={(e) => startResize("w", e)}
        onDoubleClick={onCycleColSpan}
        className="absolute top-2 -left-2 bottom-2 w-4 cursor-ew-resize z-20 flex items-center justify-center opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
        title="Drag left edge to resize column width"
      >
        <div className={`w-1 h-14 rounded-full transition-[width,background-color] ${isWest ? "bg-primary w-1.5 shadow-sm" : "bg-muted-foreground/40 hover:bg-primary hover:w-1.5"}`} />
      </div>

      {!isCollapsed && (
        <>
          <div
            onMouseDown={(e) => startResize("s", e)}
            onDoubleClick={onToggleRowSpan}
            className="absolute -bottom-2 left-2 right-2 h-4 cursor-ns-resize z-20 flex items-center justify-center opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
            title="Drag bottom edge to resize box height (Double click to toggle 1x standard / 2x Bento tall)"
          >
            <div className={`h-1 w-20 rounded-full transition-[width,background-color] ${isSouth ? "bg-primary h-1.5 shadow-sm" : "bg-muted-foreground/40 hover:bg-primary hover:h-1.5"}`} />
          </div>

          <div
            onMouseDown={(e) => startResize("n", e)}
            onDoubleClick={onToggleRowSpan}
            className="absolute -top-2 left-2 right-2 h-4 cursor-ns-resize z-20 flex items-center justify-center opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
            title="Drag top edge to resize box height"
          >
            <div className={`h-1 w-20 rounded-full transition-[width,background-color] ${isNorth ? "bg-primary h-1.5 shadow-sm" : "bg-muted-foreground/40 hover:bg-primary hover:h-1.5"}`} />
          </div>

          <div
            onMouseDown={(e) => startResize("se", e)}
            className="absolute -bottom-1 -right-1 w-6 h-6 cursor-nwse-resize z-30 flex items-end justify-end p-1 opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
            title="Drag bottom-right corner to freely resize width and height"
          >
            <CornerDots dots={SE_DOTS} />
          </div>

          <div
            onMouseDown={(e) => startResize("sw", e)}
            className="absolute -bottom-1 -left-1 w-6 h-6 cursor-nesw-resize z-30 flex items-end justify-start p-1 opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
            title="Drag bottom-left corner to freely resize width and height"
          >
            <CornerDots dots={SW_DOTS} />
          </div>

          <div
            onMouseDown={(e) => startResize("ne", e)}
            className="absolute -top-1 -right-1 w-6 h-6 cursor-nesw-resize z-30 flex items-start justify-end p-1 opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
            title="Drag top-right corner to freely resize width and height"
          >
            <CornerDots dots={NE_DOTS} />
          </div>

          <div
            onMouseDown={(e) => startResize("nw", e)}
            className="absolute -top-1 -left-1 w-6 h-6 cursor-nwse-resize z-30 flex items-start justify-start p-1 opacity-0 group-hover/box:opacity-100 hover:!opacity-100 transition-opacity select-none"
            title="Drag top-left corner to freely resize width and height"
          >
            <CornerDots dots={NW_DOTS} />
          </div>
        </>
      )}
    </>
  );
}
