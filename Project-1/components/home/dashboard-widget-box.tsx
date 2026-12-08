"use client";

import * as React from "react";
import {
  BookmarkCheck,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Copy,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Pin,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { HomeWidgetConfig, WidgetColSpan } from "./home-layout-modal";
import {
  getDomainGradient,
  UNIVERSAL_BOX_VIEWS,
  WidgetBoxContext,
  type CardCoverStyle,
  type WidgetBoxContextType,
  type WidgetItemLimit,
  type WidgetViewMode,
} from "./widget-box-types";
import { BookmarkItemsView, type BookmarkItemsViewProps } from "./bookmark-items-view";
import { resolveTabRef, useWidgetBoxState } from "./use-widget-box-state";
import { WidgetBoxTitleHover } from "./widget-box-title-hover";
import { WidgetBoxLimitPopover } from "./widget-box-limit-popover";
import { WidgetBoxViewPopover } from "./widget-box-view-popover";
import { WidgetBoxResizeHandles } from "./widget-box-resize-handles";

export {
  BookmarkItemsView,
  getDomainGradient,
  UNIVERSAL_BOX_VIEWS,
  WidgetBoxContext,
  type BookmarkItemsViewProps,
  type CardCoverStyle,
  type WidgetBoxContextType,
  type WidgetItemLimit,
  type WidgetViewMode,
};

interface DashboardWidgetBoxProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  badgeText?: string | number;
  tabRef?: "T1" | "T2" | "T3" | "T4" | string;
  tabScope?: "universal" | "custom";
  isPinned?: boolean;
  onPinToggle?: (pinned: boolean) => void;
  span?: "1" | "2";
  colSpan?: WidgetColSpan;
  initialColSpan?: WidgetColSpan;
  minHeight?: number;
  onColSpanChange?: (span: WidgetColSpan) => void;
  rowSpan?: 1 | 2;
  onRowSpanChange?: (span: 1 | 2) => void;
  viewMode?: WidgetViewMode;
  availableViews?: WidgetViewMode[];
  onViewModeChange?: (mode: WidgetViewMode) => void;
  onToggleSpan?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  onViewAll?: () => void;
  viewAllLabel?: string;
  extraHeaderAction?: React.ReactNode;
  onEditWidget?: () => void;
  onDuplicateWidget?: () => void;
  onDeleteWidget?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  showItemLimitPicker?: boolean;
  itemLimit?: WidgetItemLimit;
  onItemLimitChange?: (limit: WidgetItemLimit) => void;
  widgetConfig?: HomeWidgetConfig;
  children: React.ReactNode;
}

const COL_SPAN_CLASSES: Record<WidgetColSpan, string> = {
  2: "col-span-1 lg:col-span-2",
  3: "col-span-1 lg:col-span-3",
  4: "col-span-1 lg:col-span-4",
  6: "col-span-1 lg:col-span-6",
  8: "col-span-1 lg:col-span-8",
  9: "col-span-1 lg:col-span-9",
  12: "col-span-1 lg:col-span-12",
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

export function DashboardWidgetBox(props: DashboardWidgetBoxProps) {
  const {
    id,
    title,
    icon,
    badgeText,
    tabRef,
    tabScope,
    isPinned: propsIsPinned,
    onPinToggle,
    span = "1",
    colSpan,
    initialColSpan,
    minHeight,
    onColSpanChange,
    rowSpan,
    onRowSpanChange,
    viewMode,
    availableViews,
    onViewModeChange,
    onViewAll,
    viewAllLabel = "View all",
    extraHeaderAction,
    onEditWidget,
    onDuplicateWidget,
    onDeleteWidget,
    onDragStart,
    onDragOver,
    onDrop,
    showItemLimitPicker,
    itemLimit,
    onItemLimitChange,
    widgetConfig,
    children,
  } = props;

  const state = useWidgetBoxState({
    id,
    span,
    colSpan,
    initialColSpan,
    rowSpan,
    propsIsPinned,
    viewMode,
    itemLimit,
    onColSpanChange,
    onRowSpanChange,
    onPinToggle,
    onItemLimitChange,
  });

  const [isTitleHovered, setIsTitleHovered] = React.useState(false);
  const hoverTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [limitMenuOpen, setLimitMenuOpen] = React.useState(false);
  const [viewBoxMenuOpen, setViewBoxMenuOpen] = React.useState(false);

  const handleTitleMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsTitleHovered(true);
  };

  const handleTitleMouseLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => setIsTitleHovered(false), 250);
  };

  const colSpanClass = COL_SPAN_CLASSES[state.colSpanState] || "col-span-1 lg:col-span-6";
  const spanLabel = SPAN_LABELS[state.colSpanState] || `${state.colSpanState}/12`;
  const resolvedTabRef = React.useMemo(
    () => resolveTabRef(tabRef, id, title, badgeText),
    [tabRef, id, title, badgeText]
  );

  const resolvedTabCategoryName = React.useMemo(() => {
    switch (resolvedTabRef) {
      case "T1":
        return "T1: Sites Reference Matrix";
      case "T2":
        return "T2: ObservableHQ Plot Graphics";
      case "T3":
        return "T3: Classic Charts Studio";
      case "T4":
        return "T4: Workspace Intelligence Systems";
      default:
        return "Universal Visual Studio";
    }
  }, [resolvedTabRef]);

  const renderBoxMenuItems = (
    GroupComp: typeof DropdownMenuGroup | typeof ContextMenuGroup,
    ItemComp: typeof DropdownMenuItem | typeof ContextMenuItem,
    SepComp: typeof DropdownMenuSeparator | typeof ContextMenuSeparator
  ) => (
    <>
      <GroupComp>
        <ItemComp
          onClick={() => {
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
                    colSpan: state.colSpanState,
                    rowSpan: state.rowSpanState,
                    boxHeight: state.boxHeight,
                    itemLimit: state.activeLimit,
                    viewMode: viewMode || baseConfig.siteConfig?.viewMode,
                    cardCoverStyle: state.boxCoverStyle,
                    category: baseConfig.category || baseConfig.kind || "chart_studio",
                    kind: baseConfig.kind || baseConfig.category || "custom",
                    siteConfig: baseConfig.siteConfig,
                    plotConfig: baseConfig.plotConfig,
                    chartConfig: baseConfig.chartConfig || baseConfig.vizConfig,
                    intelConfig: baseConfig.intelConfig,
                  },
                },
              })
            );
          }}
        >
          <Box className="h-3.5 w-3.5 text-primary" />
          <span>Save as Preset Box...</span>
        </ItemComp>

        <ItemComp onClick={(e) => state.handleTogglePin(e)}>
          <Pin className={`h-3.5 w-3.5 ${state.isPinned ? "fill-amber-500 text-amber-500" : "text-muted-foreground"}`} />
          <span>{state.isPinned ? "Unpin Box" : "Pin Box (Lock Size)"}</span>
        </ItemComp>
      </GroupComp>

      <SepComp />

      <GroupComp>
        <ItemComp onClick={state.toggleRowSpan}>
          <Columns3 className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{state.rowSpanState === 2 ? "Standard 1x Height" : "Bento 2x Tall (1:2)"}</span>
        </ItemComp>
        <ItemComp onClick={state.handleSetCustomDefault}>
          <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
          <span>Set as custom default</span>
        </ItemComp>
        {state.hasCustomDefault && (
          <ItemComp onClick={state.handleResetBoxDimensions} className="text-primary">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to custom default</span>
          </ItemComp>
        )}
        {state.hasCustomDefault && (
          <ItemComp variant="destructive" onClick={state.handleClearCustomDefault}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear custom default</span>
          </ItemComp>
        )}
        {!state.hasCustomDefault && state.hasCustomDimensions && (
          <ItemComp onClick={state.handleResetBoxDimensions} className="text-primary">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset default size</span>
          </ItemComp>
        )}
      </GroupComp>

      {(onEditWidget || onDuplicateWidget || onDeleteWidget) && (
        <>
          <SepComp />
          <GroupComp>
            {onEditWidget && (
              <ItemComp onClick={onEditWidget}>
                <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Edit visual</span>
              </ItemComp>
            )}
            {onDuplicateWidget && (
              <ItemComp onClick={onDuplicateWidget}>
                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Duplicate visual</span>
              </ItemComp>
            )}
            {onDeleteWidget && (
              <ItemComp variant="destructive" onClick={onDeleteWidget}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete visual</span>
              </ItemComp>
            )}
          </GroupComp>
        </>
      )}
    </>
  );

  return (
    <div
      ref={state.boxRef}
      id={id}
      onDragOver={onDragOver}
      onDrop={onDrop}
      style={{
        gridColumn: state.isMdViewport ? `span ${state.colSpanState} / span ${state.colSpanState}` : undefined,
        gridRow: state.isMdViewport && state.rowSpanState === 2 ? "span 2" : undefined,
        height: state.isCollapsed ? "auto" : state.boxHeight ? `${state.boxHeight}px` : undefined,
        minHeight: state.isCollapsed
          ? undefined
          : state.boxHeight
          ? `${state.boxHeight}px`
          : minHeight
          ? `${minHeight}px`
          : state.rowSpanState === 2
          ? "440px"
          : "auto",
      }}
      className={`min-w-0 rounded-xl border border-border bg-card shadow-surface flex flex-col transition-[border-color,background-color] duration-150 group/box relative ${colSpanClass} ${
        state.rowSpanState === 2 ? "lg:row-span-2" : "lg:row-span-1"
      } ${state.isResizing ? "ring-2 ring-primary/40 select-none" : ""}`}
    >
      <ContextMenu>
        <ContextMenuTrigger className="flex flex-1 flex-col min-h-0 w-full">
          <div className="px-3 py-2 border-b border-border bg-card/90 flex flex-wrap items-center justify-between gap-2 select-none">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={state.toggleCollapsed}
                className="h-6 w-6 rounded hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                title={state.isCollapsed ? "Expand section (Notion toggle)" : "Collapse section (Notion toggle)"}
              >
                {state.isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
              <div
                draggable={!state.isResizing && !state.isPinned}
                onDragStart={state.isPinned ? undefined : onDragStart}
                className={`p-0.5 rounded transition-colors ${
                  state.isPinned
                    ? "text-muted-foreground/20 cursor-not-allowed"
                    : "cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground hover:bg-secondary"
                }`}
                title={state.isPinned ? "Box is pinned: unpin to reorder" : "Drag to place section anywhere in N rows / N cols"}
              >
                <GripVertical className="h-3.5 w-3.5" />
              </div>
              <div
                className="h-6 w-6 rounded-md bg-secondary text-foreground flex items-center justify-center flex-shrink-0 border border-border/60 cursor-pointer"
                onMouseEnter={handleTitleMouseEnter}
                onMouseLeave={handleTitleMouseLeave}
              >
                {icon}
              </div>
              <div
                className="relative flex items-center gap-1.5 select-text group/title max-w-72 sm:max-w-90"
                onMouseEnter={handleTitleMouseEnter}
                onMouseLeave={handleTitleMouseLeave}
              >
                <button
                  type="button"
                  onClick={state.toggleCollapsed}
                  className="text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-w-0"
                >
                  <h2 className="text-xs font-semibold text-foreground truncate group-hover/title:text-primary transition-colors">
                    {title}
                  </h2>
                </button>
                {badgeText !== undefined && (
                  <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/60 tabular-nums">
                    {badgeText}
                  </span>
                )}
                {state.isPinned && (
                  <span
                    className="text-3xs font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/30 font-semibold flex items-center gap-1 shrink-0"
                    title="Pinned: resizing and format changes locked"
                  >
                    <Pin className="h-2.5 w-2.5 fill-amber-500" />
                    <span>Pinned</span>
                  </span>
                )}
                {state.customDefaultSavedToast && (
                  <span className="text-3xs text-emerald-500 font-mono font-semibold flex items-center gap-1 mk-fade-in shrink-0 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
                    <Check className="h-2.5 w-2.5" />
                    <span>Default Saved</span>
                  </span>
                )}
                {isTitleHovered && (
                  <WidgetBoxTitleHover
                    id={id}
                    title={title}
                    resolvedTabRef={resolvedTabRef}
                    resolvedTabCategoryName={resolvedTabCategoryName}
                    colSpanState={state.colSpanState}
                    spanLabel={spanLabel}
                    boxHeight={state.boxHeight}
                    rowSpanState={state.rowSpanState}
                    activeLimit={state.activeLimit}
                    viewMode={viewMode}
                    tabScope={tabScope}
                    widgetConfig={widgetConfig}
                    onClose={() => setIsTitleHovered(false)}
                    onMouseEnter={handleTitleMouseEnter}
                    onMouseLeave={handleTitleMouseLeave}
                  />
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 flex-shrink-0">
              {extraHeaderAction}
              {(showItemLimitPicker || availableViews) && (
                <WidgetBoxLimitPopover
                  open={limitMenuOpen}
                  onOpenChange={setLimitMenuOpen}
                  activeLimit={state.activeLimit}
                  onSelectLimit={(lim, shouldClose) => {
                    state.handleSelectLimit(lim);
                    if (shouldClose) setLimitMenuOpen(false);
                  }}
                />
              )}

              {availableViews && availableViews.length > 0 && onViewModeChange && viewMode && (
                <WidgetBoxViewPopover
                  open={viewBoxMenuOpen}
                  onOpenChange={setViewBoxMenuOpen}
                  availableViews={availableViews}
                  viewMode={viewMode}
                  onViewModeChange={onViewModeChange}
                  boxCoverStyle={state.boxCoverStyle}
                  onSetBoxCoverStyle={state.handleSetBoxCoverStyle}
                />
              )}

              {(onEditWidget || onDuplicateWidget || onDeleteWidget) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="h-6 w-6 rounded border border-border/60 hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
                      title="Visual widget options"
                      aria-label="Visual widget options"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" sideOffset={6} className="w-48">
                    {renderBoxMenuItems(DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator)}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {!(onEditWidget || onDuplicateWidget || onDeleteWidget || onRowSpanChange) && state.hasCustomDimensions && (
                <button
                  type="button"
                  onClick={state.handleResetBoxDimensions}
                  aria-label="Reset custom size"
                  className="h-6 w-6 rounded border border-border/60 hover:bg-secondary text-primary hover:text-foreground flex items-center justify-center cursor-pointer transition-colors shadow-surface"
                  title="Reset custom size"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}

              {onViewAll && (
                <button
                  type="button"
                  onClick={onViewAll}
                  aria-label={viewAllLabel || "Open page"}
                  className="h-6 w-6 rounded hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  title={viewAllLabel || "Open page"}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {!state.isCollapsed && (
            <WidgetBoxContext.Provider
              value={{
                colSpan: state.colSpanState,
                rowSpan: state.rowSpanState,
                boxHeight: state.boxHeight,
                cardCoverStyle: state.boxCoverStyle,
                setCardCoverStyle: state.handleSetBoxCoverStyle,
              }}
            >
              <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden mk-scroll rounded-b-xl mk-fade-in relative">
                {children}
              </div>
            </WidgetBoxContext.Provider>
          )}

          {state.isResizing && (
            <div className="absolute bottom-3 right-8 px-2.5 py-1 rounded-md bg-foreground text-background text-2xs font-mono font-medium shadow-raised pointer-events-none z-50 flex items-center gap-1.5 mk-fade-in">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>
                {spanLabel} ({state.colSpanState}/12)
              </span>
              <span className="opacity-60">×</span>
              <span>{state.boxHeight ? `${state.boxHeight}px` : state.rowSpanState === 2 ? "440px" : "Auto"}</span>
            </div>
          )}

          <WidgetBoxResizeHandles
            isPinned={state.isPinned}
            isCollapsed={state.isCollapsed}
            isResizing={state.isResizing}
            startResize={state.startResize}
            onCycleColSpan={state.handleCycleColSpan}
            onToggleRowSpan={state.toggleRowSpan}
          />
        </ContextMenuTrigger>
        <ContextMenuContent className="w-48">
          {renderBoxMenuItems(ContextMenuGroup, ContextMenuItem, ContextMenuSeparator)}
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}
