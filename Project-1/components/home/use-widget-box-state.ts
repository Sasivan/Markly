"use client";

import * as React from "react";
import {
  STORAGE_KEYS,
  getStorageBoolean,
  getStorageJSON,
  getStorageNumber,
  getStorageString,
  hasStorageKey,
  removeStorageKey,
  setStorageBoolean,
  setStorageJSON,
  setStorageNumber,
  setStorageString,
} from "@/lib/storage";
import type { HomeWidgetConfig, WidgetColSpan } from "./home-layout-modal";
import type { BoxResizeDirection, CardCoverStyle, WidgetItemLimit, WidgetViewMode } from "./widget-box-types";

const VALID_COL_SPANS: WidgetColSpan[] = [2, 3, 4, 6, 8, 9, 12];

interface CustomBoxDefault {
  colSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  boxHeight?: number | null;
  itemLimit?: WidgetItemLimit;
  viewMode?: WidgetViewMode;
}

export function resolveTabRef(
  tabRef: string | undefined,
  id: string,
  title: string,
  badgeText?: string | number
): "T1" | "T2" | "T3" | "T4" | null {
  if (tabRef === "T1" || tabRef === "T2" || tabRef === "T3" || tabRef === "T4") return tabRef;
  const lower = `${id} ${title} ${badgeText || ""}`.toLowerCase();
  if (/(observable|plot|mark|marks|grammar)/.test(lower)) return "T2";
  if (/(intel|graph|force|obsidian|spectrum|engagement|heatmap|wall|system|topic|tag|frequency|cloud)/.test(lower)) {
    return "T4";
  }
  if (/(site|matrix|folder|recent|favorite|unsorted|scratchpad|inbox|collection|quick)/.test(lower)) return "T1";
  if (/(classic|rechart|bar|line|area|donut|radar|pie|velocity|domain|distribution|metric|analytics|pattern|chart)/.test(lower)) {
    return "T3";
  }
  return null;
}

export function useWidgetBoxState({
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
}: {
  id: string;
  span: "1" | "2";
  colSpan?: WidgetColSpan;
  initialColSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  propsIsPinned?: boolean;
  viewMode?: WidgetViewMode;
  itemLimit?: WidgetItemLimit;
  onColSpanChange?: (span: WidgetColSpan) => void;
  onRowSpanChange?: (span: 1 | 2) => void;
  onPinToggle?: (pinned: boolean) => void;
  onItemLimitChange?: (limit: WidgetItemLimit) => void;
}) {
  const [boxCoverStyle, setBoxCoverStyle] = React.useState<CardCoverStyle>(() => {
    const stored = getStorageString(STORAGE_KEYS.cardCoverStyle(id));
    if (stored === "thumbnail" || stored === "icon" || stored === "monogram") return stored;
    return "thumbnail";
  });

  const handleSetBoxCoverStyle = (style: CardCoverStyle) => {
    setBoxCoverStyle(style);
    setStorageString(STORAGE_KEYS.cardCoverStyle(id), style);
    window.dispatchEvent(new CustomEvent("markly-card-cover-changed", { detail: { id, style } }));
  };

  const [isCollapsed, setIsCollapsed] = React.useState<boolean>(() =>
    getStorageBoolean(STORAGE_KEYS.boxCollapsed(id), false)
  );

  const [colSpanState, setColSpanState] = React.useState<WidgetColSpan>(() => {
    const stored = getStorageNumber(STORAGE_KEYS.boxColSpan(id));
    if (stored && VALID_COL_SPANS.includes(stored as WidgetColSpan)) {
      return stored as WidgetColSpan;
    }
    const legacyW = getStorageNumber(STORAGE_KEYS.boxWidth(id));
    if (legacyW !== null) {
      if (legacyW >= 90) return 12;
      if (legacyW >= 70) return 9;
      if (legacyW >= 58) return 8;
      if (legacyW >= 42) return 6;
      if (legacyW >= 28) return 4;
      if (legacyW >= 20) return 3;
      return 2;
    }
    if (colSpan) return colSpan;
    if (initialColSpan) return initialColSpan;
    return span === "2" ? 12 : 6;
  });

  const [hasCustomDimensions, setHasCustomDimensions] = React.useState<boolean>(
    () =>
      hasStorageKey(STORAGE_KEYS.boxColSpan(id)) ||
      hasStorageKey(STORAGE_KEYS.boxHeight(id)) ||
      hasStorageKey(STORAGE_KEYS.boxRowSpan(id)) ||
      getStorageBoolean(STORAGE_KEYS.boxCustom(id), false)
  );

  React.useEffect(() => {
    if (!hasCustomDimensions && colSpan && colSpan !== colSpanState) {
      setColSpanState(colSpan);
    }
  }, [colSpan, hasCustomDimensions, colSpanState]);

  const [rowSpanState, setRowSpanState] = React.useState<1 | 2>(() => {
    const stored = getStorageNumber(STORAGE_KEYS.boxRowSpan(id));
    if (stored === 1 || stored === 2) return stored;
    return rowSpan || 1;
  });

  React.useEffect(() => {
    if (!hasCustomDimensions && rowSpan && rowSpan !== rowSpanState) {
      setRowSpanState(rowSpan);
    }
  }, [rowSpan, hasCustomDimensions, rowSpanState]);

  const [isPinned, setIsPinned] = React.useState<boolean>(() => {
    if (hasStorageKey(STORAGE_KEYS.boxPinned(id))) {
      return getStorageBoolean(STORAGE_KEYS.boxPinned(id), false);
    }
    return Boolean(propsIsPinned);
  });

  React.useEffect(() => {
    if (propsIsPinned !== undefined) {
      setIsPinned(propsIsPinned);
    }
  }, [propsIsPinned]);

  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !isPinned;
    setIsPinned(next);
    onPinToggle?.(next);
    setStorageBoolean(STORAGE_KEYS.boxPinned(id), next);
  };

  const [boxHeight, setBoxHeight] = React.useState<number | null>(() =>
    getStorageNumber(STORAGE_KEYS.boxHeight(id), { min: 140, max: 1600 })
  );

  const [hasCustomDefault, setHasCustomDefault] = React.useState<boolean>(() =>
    hasStorageKey(STORAGE_KEYS.boxCustomDefault(id))
  );
  const [customDefaultSavedToast, setCustomDefaultSavedToast] = React.useState(false);

  const [internalLimit, setInternalLimit] = React.useState<WidgetItemLimit>(() => {
    const stored = getStorageString(STORAGE_KEYS.boxItemLimit(id));
    if (stored === "all") return "all";
    if (stored === "auto") return "auto";
    if (stored) {
      const num = Number(stored);
      if (Number.isFinite(num) && num > 0) return num;
    }
    return itemLimit ?? "auto";
  });

  const activeLimit = itemLimit ?? internalLimit;

  const [isMdViewport, setIsMdViewport] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsMdViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const handleSelectLimit = (lim: WidgetItemLimit) => {
    setInternalLimit(lim);
    setStorageString(STORAGE_KEYS.boxItemLimit(id), String(lim));
    onItemLimitChange?.(lim);
  };

  const toggleRowSpan = () => {
    if (isPinned) return;
    const next: 1 | 2 = rowSpanState === 1 ? 2 : 1;
    setRowSpanState(next);
    setHasCustomDimensions(true);
    setStorageNumber(STORAGE_KEYS.boxRowSpan(id), next);
    setStorageBoolean(STORAGE_KEYS.boxCustom(id), true);
    onRowSpanChange?.(next);
  };

  const handleSetCustomDefault = () => {
    const config: CustomBoxDefault = {
      colSpan: colSpanState,
      rowSpan: rowSpanState,
      boxHeight,
      itemLimit: activeLimit,
      viewMode,
    };
    setStorageJSON(STORAGE_KEYS.boxCustomDefault(id), config);
    setHasCustomDefault(true);
    setCustomDefaultSavedToast(true);
    setTimeout(() => setCustomDefaultSavedToast(false), 2500);
  };

  const handleClearCustomDefault = () => {
    removeStorageKey(STORAGE_KEYS.boxCustomDefault(id));
    setHasCustomDefault(false);
  };

  const handleResetBoxDimensions = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const customDef = getStorageJSON<CustomBoxDefault | null>(STORAGE_KEYS.boxCustomDefault(id), null);
    if (customDef) {
      if (customDef.colSpan) {
        setColSpanState(customDef.colSpan);
        onColSpanChange?.(customDef.colSpan);
        setStorageNumber(STORAGE_KEYS.boxColSpan(id), customDef.colSpan);
      }
      if (customDef.rowSpan) {
        setRowSpanState(customDef.rowSpan);
        onRowSpanChange?.(customDef.rowSpan);
        setStorageNumber(STORAGE_KEYS.boxRowSpan(id), customDef.rowSpan);
      }
      if (customDef.boxHeight) {
        setBoxHeight(customDef.boxHeight);
        setStorageNumber(STORAGE_KEYS.boxHeight(id), customDef.boxHeight);
      } else {
        setBoxHeight(null);
        removeStorageKey(STORAGE_KEYS.boxHeight(id));
      }
      setHasCustomDimensions(false);
      return;
    }

    removeStorageKey(STORAGE_KEYS.boxColSpan(id));
    removeStorageKey(STORAGE_KEYS.boxHeight(id));
    removeStorageKey(STORAGE_KEYS.boxRowSpan(id));
    removeStorageKey(STORAGE_KEYS.boxCustom(id));
    setHasCustomDimensions(false);
    setBoxHeight(null);
    const defColSpan = colSpan || initialColSpan || (span === "2" ? 12 : 6);
    const defRowSpan = rowSpan || 1;
    setColSpanState(defColSpan);
    setRowSpanState(defRowSpan);
    onColSpanChange?.(defColSpan);
    onRowSpanChange?.(defRowSpan);
  };

  const boxRef = React.useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = React.useState<BoxResizeDirection | null>(null);

  const startResize = React.useCallback(
    (direction: BoxResizeDirection, startEvent: React.MouseEvent) => {
      if (isPinned) return;
      startEvent.preventDefault();
      startEvent.stopPropagation();
      setIsResizing(direction);

      const startX = startEvent.clientX;
      const startY = startEvent.clientY;
      const boxElem = boxRef.current;
      if (!boxElem) return;

      const parentElem = boxElem.parentElement;
      const parentWidth = parentElem ? parentElem.getBoundingClientRect().width : window.innerWidth;
      const initialRect = boxElem.getBoundingClientRect();
      let lastSpan: WidgetColSpan = colSpanState;

      const prevCursor = document.body.style.cursor;
      const prevSelect = document.body.style.userSelect;
      document.body.style.userSelect = "none";
      document.body.style.cursor =
        direction === "width" || direction === "e" || direction === "w"
          ? "ew-resize"
          : direction === "height" || direction === "s" || direction === "n"
          ? "ns-resize"
          : direction === "ne" || direction === "sw"
          ? "nesw-resize"
          : "nwse-resize";

      const isHoriz = ["width", "both", "e", "w", "se", "sw", "ne", "nw"].includes(direction);
      const isVert = ["height", "both", "s", "n", "se", "sw", "ne", "nw"].includes(direction);

      const onMouseMove = (moveEvent: MouseEvent) => {
        if (isHoriz) {
          const deltaX =
            direction === "w" || direction === "sw" || direction === "nw"
              ? startX - moveEvent.clientX
              : moveEvent.clientX - startX;
          const newWidthPx = Math.max(120, initialRect.width + deltaX);
          const rawCols = Math.round((newWidthPx / parentWidth) * 12);
          let closest = VALID_COL_SPANS[0];
          let minDiff = Math.abs(closest - rawCols);
          for (const s of VALID_COL_SPANS) {
            const diff = Math.abs(s - rawCols);
            if (diff < minDiff) {
              minDiff = diff;
              closest = s;
            }
          }
          lastSpan = closest;
          setColSpanState(closest);
        }

        if (isVert) {
          const deltaY =
            direction === "n" || direction === "ne" || direction === "nw"
              ? startY - moveEvent.clientY
              : moveEvent.clientY - startY;
          const newHeightPx = Math.min(1600, Math.max(140, Math.round(initialRect.height + deltaY)));
          setBoxHeight(newHeightPx);
          const nextRowSpan: 1 | 2 = newHeightPx >= 350 ? 2 : 1;
          setRowSpanState(nextRowSpan);
          onRowSpanChange?.(nextRowSpan);
          setStorageNumber(STORAGE_KEYS.boxRowSpan(id), nextRowSpan);
        }
      };

      const onMouseUp = () => {
        setIsResizing(null);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevSelect;
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);

        setStorageNumber(STORAGE_KEYS.boxColSpan(id), lastSpan);
        setStorageBoolean(STORAGE_KEYS.boxCustom(id), true);
        setHasCustomDimensions(true);
        onColSpanChange?.(lastSpan);
        setBoxHeight((currH) => {
          if (currH !== null) setStorageNumber(STORAGE_KEYS.boxHeight(id), currH);
          return currH;
        });
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [id, isPinned, colSpanState, onColSpanChange, onRowSpanChange]
  );

  const toggleCollapsed = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIsCollapsed((prev) => {
      const next = !prev;
      setStorageBoolean(STORAGE_KEYS.boxCollapsed(id), next);
      return next;
    });
  };

  const handleCycleColSpan = () => {
    if (isPinned) return;
    const cycleOrder: WidgetColSpan[] = [12, 6, 4, 3];
    const idx = cycleOrder.indexOf(colSpanState);
    const nextSpan = idx !== -1 && idx < cycleOrder.length - 1 ? cycleOrder[idx + 1] : cycleOrder[0];
    setColSpanState(nextSpan);
    setHasCustomDimensions(true);
    setStorageNumber(STORAGE_KEYS.boxColSpan(id), nextSpan);
    setStorageBoolean(STORAGE_KEYS.boxCustom(id), true);
    onColSpanChange?.(nextSpan);
  };

  const persistPinBoxToHome = (
    title: string,
    badgeText: string | number | undefined,
    resolvedTabRef: "T1" | "T2" | "T3" | "T4" | null
  ) => {
    const list = getStorageJSON<HomeWidgetConfig[]>(STORAGE_KEYS.homeWidgets, []);
    const isStudio = id.startsWith("studio_") || Boolean(badgeText && String(badgeText).toLowerCase().includes("studio"));
    const targetId = isStudio ? id : `custom:${id}_${Date.now()}`;
    const filtered = list.filter((w) => w.id !== targetId && w.id !== id);
    filtered.unshift({
      id: targetId,
      label: title,
      visible: true,
      kind: isStudio ? "studio" : "custom",
      category:
        resolvedTabRef === "T1"
          ? "sites_studio"
          : resolvedTabRef === "T2"
          ? "plot_studio"
          : resolvedTabRef === "T3"
          ? "chart_studio"
          : "intel_studio",
      colSpan: colSpanState,
      rowSpan: rowSpanState,
    });
    setStorageJSON(STORAGE_KEYS.homeWidgets, filtered);
    window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
    setCustomDefaultSavedToast(true);
    setTimeout(() => setCustomDefaultSavedToast(false), 2500);
  };

  return {
    boxRef,
    boxCoverStyle,
    handleSetBoxCoverStyle,
    isCollapsed,
    toggleCollapsed,
    colSpanState,
    rowSpanState,
    toggleRowSpan,
    hasCustomDimensions,
    hasCustomDefault,
    customDefaultSavedToast,
    handleSetCustomDefault,
    handleClearCustomDefault,
    handleResetBoxDimensions,
    persistPinBoxToHome,
    isPinned,
    handleTogglePin,
    boxHeight,
    activeLimit,
    handleSelectLimit,
    isMdViewport,
    isResizing,
    startResize,
    handleCycleColSpan,
  };
}
