"use client";

import * as React from "react";
import { Box, Sparkles } from "lucide-react";
import type { HomeWidgetConfig, WidgetColSpan } from "./home-layout-modal";
import type { WidgetItemLimit, WidgetViewMode } from "./widget-box-types";

export function WidgetBoxTitleHover({
  id,
  title,
  resolvedTabRef,
  resolvedTabCategoryName,
  colSpanState,
  spanLabel,
  boxHeight,
  rowSpanState,
  activeLimit,
  viewMode,
  tabScope,
  widgetConfig,
  onClose,
  onMouseEnter,
  onMouseLeave,
}: {
  id: string;
  title: string;
  resolvedTabRef: "T1" | "T2" | "T3" | "T4" | null;
  resolvedTabCategoryName: string;
  colSpanState: WidgetColSpan;
  spanLabel: string;
  boxHeight: number | null;
  rowSpanState: 1 | 2;
  activeLimit: WidgetItemLimit;
  viewMode?: WidgetViewMode;
  tabScope?: "universal" | "custom";
  widgetConfig?: HomeWidgetConfig;
  onClose: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  return (
    <div
      className="absolute left-0 top-full z-50 mt-2 w-72 mk-menu pointer-events-auto select-none text-xs"
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/60">
        <div className="flex items-center gap-1.5 min-w-0">
          {resolvedTabRef && (
            <span className="text-3xs font-mono font-semibold px-1.5 py-0.5 rounded border border-border/60 bg-secondary text-muted-foreground tracking-wider shrink-0">
              {resolvedTabRef}
            </span>
          )}
          <span className="font-semibold text-xs text-foreground truncate">{title}</span>
        </div>
        <span className="text-3xs text-muted-foreground font-mono shrink-0">
          {resolvedTabRef === "T1"
            ? "Sites Reference"
            : resolvedTabRef === "T2"
            ? "Observable Plot"
            : resolvedTabRef === "T3"
            ? "Classic Charts"
            : "Intelligence"}
        </span>
      </div>

      <div className="space-y-1.5 text-2xs">
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Category Studio:</span>
          <span className="font-mono text-foreground font-medium">{resolvedTabCategoryName}</span>
        </div>
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Column Width:</span>
          <span className="font-mono text-foreground">
            {colSpanState}/12 cols ({spanLabel})
          </span>
        </div>
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Box Height:</span>
          <span className="font-mono text-foreground">
            {boxHeight ? `${boxHeight}px custom` : rowSpanState === 2 ? "2x Bento Tall" : "1x Standard"}
          </span>
        </div>
        {activeLimit && (
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Item Limit:</span>
            <span className="font-mono text-foreground">
              {activeLimit === "auto" ? "Adaptive Auto-Fit" : activeLimit === "all" ? "All Sites" : `${activeLimit} sites`}
            </span>
          </div>
        )}
        {viewMode && (
          <div className="flex items-center justify-between text-muted-foreground">
            <span>View Format:</span>
            <span className="font-mono text-foreground capitalize">{viewMode}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Tab Scope:</span>
          <span className="font-mono text-foreground">
            {tabScope === "custom" ? "Custom Tab" : tabScope === "universal" ? "Universal Tab" : "Adaptive"}
          </span>
        </div>
      </div>

      <div className="mt-2.5 pt-2 border-t border-border/60 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
            window.dispatchEvent(
              new CustomEvent("markly-open-visual-builder", {
                detail: {
                  activeCategory:
                    resolvedTabRef === "T1"
                      ? "sites"
                      : resolvedTabRef === "T2"
                      ? "plot"
                      : resolvedTabRef === "T3"
                      ? "chart"
                      : "intel",
                  widgetId: id,
                  editConfig: widgetConfig,
                },
              })
            );
          }}
          className="flex-1 py-1 px-2 rounded-md bg-secondary hover:bg-secondary/80 text-3xs font-semibold text-foreground flex items-center justify-center gap-1 cursor-pointer transition-colors border border-border/60"
        >
          <Sparkles className="h-2.5 w-2.5 text-primary" />
          <span>Edit in Add Visuals</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
            const baseConfig = widgetConfig || ({} as Partial<HomeWidgetConfig>);
            window.dispatchEvent(
              new CustomEvent("markly-open-save-preset-dialog", {
                detail: {
                  name: title,
                  category: "box",
                  sourceLocation: `Visual Box: ${title}`,
                  data: {
                    ...baseConfig,
                    id,
                    title,
                    colSpan: colSpanState,
                    rowSpan: rowSpanState,
                    boxHeight,
                    itemLimit: activeLimit,
                    viewMode: viewMode || baseConfig.siteConfig?.viewMode,
                    tabRef: resolvedTabRef,
                    category:
                      baseConfig.category ||
                      (resolvedTabRef === "T1"
                        ? "sites_studio"
                        : resolvedTabRef === "T2"
                        ? "plot_studio"
                        : resolvedTabRef === "T3"
                        ? "chart_studio"
                        : "intel_studio"),
                  },
                },
              })
            );
          }}
          className="flex-1 py-1 px-2 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-3xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-surface"
        >
          <Box className="h-2.5 w-2.5" />
          <span>Save as Preset</span>
        </button>
      </div>
    </div>
  );
}
