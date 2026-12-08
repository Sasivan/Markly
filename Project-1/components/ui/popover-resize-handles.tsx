"use client";

import * as React from "react";
import type { PopoverResizeDirection } from "./use-resizable-popover";

function CornerGripDots({ dots }: { dots: Array<[number, number]> }) {
  return (
    <svg className="w-3 h-3 text-muted-foreground hover:text-primary transition-colors" viewBox="0 0 16 16" fill="currentColor">
      {dots.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="1.5" />
      ))}
    </svg>
  );
}

const SE: Array<[number, number]> = [[14, 14], [9, 14], [14, 9]];
const SW: Array<[number, number]> = [[2, 14], [7, 14], [2, 9]];
const NE: Array<[number, number]> = [[14, 2], [9, 2], [14, 7]];
const NW: Array<[number, number]> = [[2, 2], [7, 2], [2, 7]];

export function PopoverResizeHandles({
  onStartResize,
  cornerTitle = "Drag corner to freely resize",
}: {
  onStartResize: (dir: PopoverResizeDirection, e: React.MouseEvent) => void;
  cornerTitle?: string;
}) {
  return (
    <>
      <div
        onMouseDown={(e) => onStartResize("e", e)}
        className="absolute top-2 -right-1.5 bottom-2 w-3 cursor-ew-resize z-30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
        title="Drag right edge to resize width"
      >
        <div className="w-1 h-8 rounded-full bg-primary" />
      </div>
      <div
        onMouseDown={(e) => onStartResize("w", e)}
        className="absolute top-2 -left-1.5 bottom-2 w-3 cursor-ew-resize z-30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
        title="Drag left edge to resize width"
      >
        <div className="w-1 h-8 rounded-full bg-primary" />
      </div>
      <div
        onMouseDown={(e) => onStartResize("s", e)}
        className="absolute -bottom-1.5 left-2 right-2 h-3 cursor-ns-resize z-30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
        title="Drag bottom edge to resize height"
      >
        <div className="h-1 w-12 rounded-full bg-primary" />
      </div>
      <div
        onMouseDown={(e) => onStartResize("n", e)}
        className="absolute -top-1.5 left-2 right-2 h-3 cursor-ns-resize z-30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
        title="Drag top edge to resize height"
      >
        <div className="h-1 w-12 rounded-full bg-primary" />
      </div>
      <div
        onMouseDown={(e) => onStartResize("se", e)}
        className="absolute -bottom-1 -right-1 w-5 h-5 cursor-nwse-resize z-30 flex items-end justify-end p-0.5 opacity-60 hover:opacity-100 transition-opacity"
        title={cornerTitle}
      >
        <CornerGripDots dots={SE} />
      </div>
      <div
        onMouseDown={(e) => onStartResize("sw", e)}
        className="absolute -bottom-1 -left-1 w-5 h-5 cursor-nesw-resize z-30 flex items-end justify-start p-0.5 opacity-60 hover:opacity-100 transition-opacity"
        title={cornerTitle}
      >
        <CornerGripDots dots={SW} />
      </div>
      <div
        onMouseDown={(e) => onStartResize("ne", e)}
        className="absolute -top-1 -right-1 w-5 h-5 cursor-nesw-resize z-30 flex items-start justify-end p-0.5 opacity-60 hover:opacity-100 transition-opacity"
        title={cornerTitle}
      >
        <CornerGripDots dots={NE} />
      </div>
      <div
        onMouseDown={(e) => onStartResize("nw", e)}
        className="absolute -top-1 -left-1 w-5 h-5 cursor-nwse-resize z-30 flex items-start justify-start p-0.5 opacity-60 hover:opacity-100 transition-opacity"
        title={cornerTitle}
      >
        <CornerGripDots dots={NW} />
      </div>
    </>
  );
}
