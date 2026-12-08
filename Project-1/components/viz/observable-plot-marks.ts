import * as Plot from "@observablehq/plot";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import type { ObservablePlotConfig } from "./observable-plot-view";

export type PlotDatum = object;

function numField(d: PlotDatum, key: string, fallback = 0): number {
  const v = (d as Record<string, unknown>)[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function strField(d: PlotDatum, key: string, fallback = ""): string {
  const v = (d as Record<string, unknown>)[key];
  return typeof v === "string" ? v : v != null ? String(v) : fallback;
}

function rawField(d: PlotDatum, key: string): unknown {
  return (d as Record<string, unknown>)[key];
}

export function buildObservablePlotMarks(data: PlotDatum[], config: ObservablePlotConfig): Plot.Markish[] {
  const marks: Plot.Markish[] = [];
  const tipEnabled = config.tip !== false;
  const curve = config.curve || "natural";
  const xField = config.x || "x";
  const yField = config.y || "y";
  const strokeColor = config.stroke || STUDIO_ACCENTS.observableDefault;
  const markerOptions = config.marker ? { markerEnd: "arrow" as const, markerStart: "dot" as const } : {};
  const useColorScheme = Boolean(config.colorScheme && config.colorScheme !== "none");
  const dynamicFill = (d: PlotDatum) =>
    strField(d, "dimension") || strField(d, "group") || strField(d, yField) || strField(d, xField);

  if (config.type === "auto") {
    marks.push(Plot.auto(data, { x: xField, y: yField, color: config.z ? { value: config.z } : undefined }));
  } else if (config.type === "barX") {
    marks.push(Plot.ruleX([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.barX(data, {
        y: yField,
        x: xField,
        fill: useColorScheme ? config.z || dynamicFill : config.fill || STUDIO_ACCENTS.observableDefault,
        rx: 4,
        sort: { y: "-x" },
        tip: tipEnabled,
      })
    );
  } else if (config.type === "barY") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.barY(data, {
        x: xField,
        y: yField,
        fill: useColorScheme ? config.z || dynamicFill : config.fill || STUDIO_ACCENTS.observableDefault,
        rx: 4,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "stackedBarY") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.barY(
        data,
        Plot.stackY({ x: xField, y: yField, fill: config.z || "group", rx: 3, tip: tipEnabled })
      )
    );
  } else if (config.type === "stackedBarX") {
    marks.push(Plot.ruleX([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.barX(
        data,
        Plot.stackX({ y: yField, x: xField, fill: config.z || "group", rx: 3, tip: tipEnabled })
      )
    );
  } else if (config.type === "groupedBar") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.barY(data, {
        x: xField,
        y: yField,
        fx: config.fx || config.z || "group",
        fill: config.z || "group",
        rx: 3,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "box") {
    marks.push(
      Plot.boxY(data, {
        x: xField,
        y: yField,
        fill: strokeColor,
        fillOpacity: 0.35,
        stroke: strokeColor,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "waffle") {
    marks.push(Plot.waffleY(data, { y: yField, fill: config.z || "group", rx: 2, tip: tipEnabled }));
  } else if (config.type === "dot") {
    marks.push(
      Plot.dot(data, {
        x: xField,
        y: yField,
        fill: useColorScheme ? config.z || dynamicFill : config.fill || STUDIO_ACCENTS.observableDefault,
        r: config.r ?? 6,
        fillOpacity: 0.85,
        stroke: "currentColor",
        strokeWidth: 0.75,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "bubble") {
    marks.push(
      Plot.dot(data, {
        x: xField,
        y: yField,
        r: (d: PlotDatum) =>
          Math.min(24, Math.max(5, Math.sqrt(numField(d, "value") || numField(d, "r") || numField(d, "count") || numField(d, "visitCount") || 1) * 3.5)),
        fill: useColorScheme ? config.z || dynamicFill : config.fill || STUDIO_ACCENTS.observableDefault,
        fillOpacity: 0.8,
        stroke: "currentColor",
        strokeWidth: 1,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "tick") {
    marks.push(
      Plot.tickX(data, {
        x: xField,
        stroke: useColorScheme ? config.z || dynamicFill : config.fill || strokeColor,
        strokeWidth: 2,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "rule") {
    marks.push(Plot.ruleX(data, { x: xField, stroke: config.fill || strokeColor, strokeWidth: 2, tip: tipEnabled }));
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: config.fill || strokeColor, r: 5 }));
  } else if (config.type === "line") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.lineY(data, { x: xField, y: yField, stroke: strokeColor, strokeWidth: 2.5, curve, ...markerOptions, tip: tipEnabled })
    );
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: strokeColor, r: 3.5 }));
  } else if (config.type === "stepLine") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(Plot.lineY(data, { x: xField, y: yField, stroke: strokeColor, strokeWidth: 2, curve: "step", tip: tipEnabled }));
  } else if (config.type === "multiLine") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.lineY(data, {
        x: xField,
        y: yField,
        z: config.z || "folder",
        stroke: config.z || "folder",
        strokeWidth: 2,
        curve,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "linearRegression") {
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: "currentColor", fillOpacity: 0.4, r: 3.5 }));
    marks.push(Plot.linearRegressionY(data, { x: xField, y: yField, stroke: strokeColor, strokeWidth: 2.5, ci: 0.95, tip: tipEnabled }));
  } else if (config.type === "bollinger") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(Plot.bollingerY(data, { x: xField, y: yField, stroke: strokeColor, strokeWidth: 2, n: 5, k: 2, tip: tipEnabled }));
  } else if (config.type === "area") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(Plot.areaY(data, { x: xField, y: yField, fill: config.fill || strokeColor, fillOpacity: 0.25, curve }));
    marks.push(Plot.lineY(data, { x: xField, y: yField, stroke: strokeColor, strokeWidth: 2, curve, tip: tipEnabled }));
  } else if (config.type === "stackedArea") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.areaY(data, Plot.stackY({ x: xField, y: yField, fill: config.z || "folder", fillOpacity: 0.8, curve, tip: tipEnabled }))
    );
  } else if (config.type === "difference") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(
      Plot.areaY(data, {
        x: xField,
        y1: (d: PlotDatum) => numField(d, "y1", 0),
        y2: (d: PlotDatum) => numField(d, "y2") || numField(d, "value") || numField(d, "count") || 1,
        fill: strokeColor,
        fillOpacity: 0.2,
        curve,
        tip: tipEnabled,
      })
    );
    marks.push(
      Plot.lineY(data, {
        x: xField,
        y: (d: PlotDatum) => numField(d, "y2") || numField(d, "value") || 1,
        stroke: strokeColor,
        strokeWidth: 2,
        curve,
      })
    );
  } else if (config.type === "histogram") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(Plot.rectY(data, Plot.binX({ y: "count" }, { x: xField, rx: 3, tip: tipEnabled } as Parameters<typeof Plot.binX>[1])));
  } else if (config.type === "density") {
    marks.push(Plot.density(data, { x: xField, y: yField, stroke: strokeColor, strokeWidth: 1.5, bandwidth: 12, thresholds: 8 }));
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: strokeColor, r: 2, fillOpacity: 0.6 }));
  } else if (config.type === "contour") {
    marks.push(Plot.contour(data, { x: xField, y: yField, stroke: strokeColor, fill: strokeColor, fillOpacity: 0.1 }));
  } else if (config.type === "cell") {
    marks.push(Plot.cell(data, { x: xField, y: yField, fill: config.fill || "count", rx: 3, inset: 1, tip: tipEnabled }));
  } else if (config.type === "matrix") {
    marks.push(
      Plot.cell(data, { x: xField, y: yField, fill: (d: PlotDatum) => numField(d, "value") || numField(d, "count") || 1, rx: 2, inset: 1, tip: tipEnabled })
    );
  } else if (config.type === "hexbin") {
    marks.push(
      Plot.dot(
        data,
        Plot.hexbin({ fill: "count", r: "count" }, { x: xField, y: yField, tip: tipEnabled } as Parameters<typeof Plot.hexbin>[1])
      )
    );
  } else if (config.type === "delaunay") {
    marks.push(Plot.delaunayMesh(data, { x: xField, y: yField, stroke: strokeColor, strokeOpacity: 0.35 }));
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: strokeColor, r: 4, tip: tipEnabled }));
  } else if (config.type === "voronoi") {
    marks.push(Plot.voronoi(data, { x: xField, y: yField, stroke: strokeColor, strokeOpacity: 0.5 }));
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: strokeColor, r: 3, tip: tipEnabled }));
  } else if (config.type === "arrow") {
    marks.push(
      Plot.arrow(data, {
        x1: xField,
        y1: yField,
        x2: (d: PlotDatum) => (rawField(d, "x2") !== undefined ? rawField(d, "x2") : numField(d, "x") + numField(d, "dx", 5)),
        y2: (d: PlotDatum) => (rawField(d, "y2") !== undefined ? rawField(d, "y2") : numField(d, "y") + numField(d, "dy", 5)),
        stroke: strokeColor,
        strokeWidth: 1.5,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "vector") {
    marks.push(
      Plot.vector(data, {
        x: xField,
        y: yField,
        length: (d: PlotDatum) => Math.min(30, Math.max(10, numField(d, "value") || numField(d, "visits") || 15)),
        rotate: (d: PlotDatum) => ((numField(d, "value") || numField(d, "visits") || 10) * 17) % 360,
        stroke: strokeColor,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "link") {
    marks.push(
      Plot.link(data, {
        x1: xField,
        y1: yField,
        x2: (d: PlotDatum) => rawField(d, "x2") || rawField(d, "x"),
        y2: (d: PlotDatum) => rawField(d, "y2") || rawField(d, "y"),
        stroke: strokeColor,
        strokeOpacity: 0.6,
        strokeWidth: 1.5,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "text") {
    marks.push(
      Plot.text(data, {
        x: xField,
        y: yField,
        text: (d: PlotDatum) => strField(d, "dimension") || strField(d, "domain") || strField(d, "title") || "Item",
        fontSize: (d: PlotDatum) => Math.min(18, Math.max(10, Math.round((numField(d, "value") || numField(d, "count") || 1) * 2))),
        fill: config.fill || strokeColor,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "tree") {
    marks.push(
      Plot.tree(data, {
        path: (d: PlotDatum) => strField(d, "path") || strField(d, "dimension") || strField(d, "domain") || "Workspace/Root",
        fill: strokeColor,
        stroke: strokeColor,
        tip: tipEnabled,
      })
    );
  } else if (config.type === "lollipop") {
    marks.push(Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.15 }));
    marks.push(Plot.ruleY(data, { x: xField, y: yField, stroke: useColorScheme ? config.z || dynamicFill : strokeColor, strokeWidth: 1.5 }));
    marks.push(Plot.dot(data, { x: xField, y: yField, fill: useColorScheme ? config.z || dynamicFill : strokeColor, r: 5, tip: tipEnabled }));
  } else {
    marks.push(
      Plot.cell(data, {
        x: xField,
        y: yField,
        fill: (d: PlotDatum) => numField(d, "value") || numField(d, "count") || 1,
        rx: 2,
        inset: 1,
        tip: tipEnabled,
      })
    );
  }

  if (config.crosshair) {
    marks.push(Plot.crosshair(data, { x: xField, y: yField }));
  }

  return marks;
}
