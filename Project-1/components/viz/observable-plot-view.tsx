"use client";

import * as React from "react";
import * as Plot from "@observablehq/plot";
import { WidgetBoxContext } from "@/components/home/dashboard-widget-box";
import { clientLog } from "@/lib/logger";
import { buildObservablePlotMarks, type PlotDatum } from "./observable-plot-marks";

export type ObservablePlotType =
  | "barX"
  | "barY"
  | "stackedBarY"
  | "stackedBarX"
  | "groupedBar"
  | "lollipop"
  | "box"
  | "waffle"
  | "dot"
  | "bubble"
  | "tick"
  | "rule"
  | "line"
  | "stepLine"
  | "multiLine"
  | "difference"
  | "linearRegression"
  | "bollinger"
  | "area"
  | "stackedArea"
  | "histogram"
  | "density"
  | "contour"
  | "cell"
  | "matrix"
  | "hexbin"
  | "delaunay"
  | "voronoi"
  | "arrow"
  | "vector"
  | "link"
  | "text"
  | "tree"
  | "auto";

export type ObservableCurveType =
  | "natural"
  | "linear"
  | "step"
  | "step-after"
  | "step-before"
  | "bump-x"
  | "basis"
  | "catmull-rom"
  | "monotone-x";

export interface ObservablePlotConfig {
  type: ObservablePlotType;
  x?: string;
  y?: string;
  z?: string;
  fill?: string;
  stroke?: string;
  r?: string | number;
  fx?: string;
  fy?: string;
  colorScheme?: string;
  colorType?: "categorical" | "sequential" | "diverging" | "linear" | "ordinal";
  xType?: "linear" | "log" | "sqrt" | "time" | "utc" | "ordinal" | "band" | "point";
  yType?: "linear" | "log" | "sqrt" | "ordinal" | "band";
  xLabel?: string;
  yLabel?: string;
  title?: string;
  subtitle?: string;
  caption?: string;
  height?: number;
  width?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
  inset?: number;
  padding?: number;
  grid?: boolean;
  tip?: boolean;
  crosshair?: boolean;
  legend?: boolean;
  curve?: ObservableCurveType;
  marker?: boolean;
  x1?: string;
  y1?: string;
  x2?: string;
  y2?: string;
  ariaLabel?: string;
  ariaDescription?: string;
}

export interface ObservablePlotViewProps {
  data: PlotDatum[];
  config: ObservablePlotConfig;
  className?: string;
  onItemClick?: (item: PlotDatum) => void;
}

const SEQUENTIAL_SCHEMES = new Set([
  "viridis",
  "magma",
  "inferno",
  "plasma",
  "cividis",
  "turbo",
  "warm",
  "cool",
  "blues",
  "greens",
  "reds",
  "spectral",
  "rdylbu",
]);

export function ObservablePlotView({ data, config, className = "", onItemClick }: ObservablePlotViewProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(500);
  const [containerHeight, setContainerHeight] = React.useState<number>(260);
  const [renderError, setRenderError] = React.useState<string | null>(null);
  const boxCtx = React.useContext(WidgetBoxContext);

  React.useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 50) setContainerWidth(Math.floor(entry.contentRect.width));
        if (entry.contentRect.height > 80) setContainerHeight(Math.floor(entry.contentRect.height));
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    if (!containerRef.current || !data || data.length === 0) {
      if (containerRef.current) containerRef.current.innerHTML = "";
      return;
    }

    try {
      setRenderError(null);
      const hasGrid = config.grid !== false;
      const height =
        config.height || (boxCtx.boxHeight ? Math.max(160, boxCtx.boxHeight - 65) : Math.max(220, containerHeight));
      const width = config.width || containerWidth;
      const useColorScheme = Boolean(config.colorScheme && config.colorScheme !== "none");
      const marks = buildObservablePlotMarks(data, config);

      const resolvedColorType =
        config.colorType ||
        (SEQUENTIAL_SCHEMES.has(String(config.colorScheme).toLowerCase())
          ? "linear"
          : config.type === "cell" || config.type === "density" || config.type === "matrix"
          ? "linear"
          : "categorical");

      const plot = Plot.plot({
        width,
        height,
        marginTop: config.marginTop ?? 20,
        marginRight: config.marginRight ?? 35,
        marginBottom: config.marginBottom ?? 35,
        marginLeft: config.marginLeft ?? (config.type === "barX" || config.type === "stackedBarX" ? 175 : 55),
        inset: config.inset ?? 6,
        grid: hasGrid,
        ariaLabel: config.ariaLabel || config.title || `Observable ${config.type} plot`,
        ariaDescription: config.ariaDescription || `Interactive data visualization displaying ${data.length} records.`,
        style: {
          background: "transparent",
          color: "currentColor",
          fontSize: "11px",
          fontFamily: "inherit",
        },
        color: useColorScheme
          ? {
              scheme: config.colorScheme as NonNullable<Plot.PlotOptions["color"]>["scheme"],
              type: resolvedColorType,
              legend: config.legend ?? true,
            }
          : undefined,
        x: { type: config.xType, label: config.xLabel ?? null },
        y: { type: config.yType, label: config.yLabel ?? null },
        marks,
      });

      if (containerRef.current) {
        containerRef.current.innerHTML = "";
        plot.querySelectorAll("g[aria-label]").forEach((g) => {
          if (!g.hasAttribute("role")) g.setAttribute("role", "group");
        });
        containerRef.current.appendChild(plot);

        if (onItemClick) {
          const markElements = containerRef.current.querySelectorAll("rect, circle, path");
          markElements.forEach((el, idx) => {
            el.addEventListener("click", () => {
              if (data[idx]) onItemClick(data[idx]);
            });
          });
        }
      }
    } catch (err) {
      clientLog.error("Observable Plot render error", err);
      setRenderError(err instanceof Error ? err.message : "Failed to render plot.");
    }
  }, [data, config, containerWidth, containerHeight, onItemClick, boxCtx.boxHeight]);

  if (renderError) {
    return (
      <div
        role="alert"
        className="w-full rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center text-xs text-destructive"
      >
        Unable to render plot: {renderError}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={config.ariaLabel || config.title || `Observable ${config.type} plot`}
      className={`w-full overflow-x-auto flex items-center justify-center select-none ${className}`}
      style={{ minHeight: `${config.height || 260}px` }}
    />
  );
}
