"use client";

import * as React from "react";
import {
  STORAGE_KEYS,
  getStorageNumber,
  getStorageString,
  hasStorageKey,
  removeStorageKey,
  setStorageNumber,
  setStorageString,
} from "@/lib/storage";
import type { ModalFormat, ModalResizeDirection } from "@/lib/schemas";

export type { ModalFormat, ModalResizeDirection };

export interface UseResizableModalOptions {
  modalId: string;
  defaultVerticalWidth?: number;
  defaultHorizontalWidth?: number;
  defaultVerticalHeight?: number;
  defaultHorizontalHeight?: number;
  minWidth?: number;
  minHeight?: number;
  forceFixedDefaultHeight?: boolean;
}

export interface UseResizableModalReturn {
  format: ModalFormat;
  toggleFormat: (newFormat: ModalFormat) => void;
  effectiveWidth: number;
  effectiveHeight: number;
  modalStyle: React.CSSProperties;
  isResizing: ModalResizeDirection | null;
  hasCustomSize: boolean;
  handleRestoreDefaults: () => void;
  startResize: (type: ModalResizeDirection, e: React.MouseEvent) => void;
}

export function useResizableModal({
  modalId,
  defaultVerticalWidth = 520,
  defaultHorizontalWidth = 840,
  defaultVerticalHeight = 580,
  defaultHorizontalHeight = 540,
  minWidth = 380,
  minHeight = 320,
  forceFixedDefaultHeight = false,
}: UseResizableModalOptions): UseResizableModalReturn {
  // 1. Format: vertical vs horizontal (default wrt window auto)
  const [format, setFormat] = React.useState<ModalFormat>(() => {
    if (typeof window !== "undefined") {
      const stored = getStorageString(STORAGE_KEYS.modalFormat(modalId));
      if (stored === "vertical" || stored === "horizontal") return stored;
      return window.innerWidth >= 1024 ? "horizontal" : "vertical";
    }
    return "horizontal";
  });

  const [hasCustomFormat, setHasCustomFormat] = React.useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return hasStorageKey(STORAGE_KEYS.modalFormat(modalId));
    }
    return false;
  });

  // 2. Custom dimensions stored in localStorage
  const [customWidth, setCustomWidth] = React.useState<number | null>(() => {
    if (typeof window !== "undefined") {
      return getStorageNumber(STORAGE_KEYS.modalWidth(modalId), {
        min: minWidth,
        integer: true,
      });
    }
    return null;
  });

  const [customHeight, setCustomHeight] = React.useState<number | null>(() => {
    if (typeof window !== "undefined") {
      return getStorageNumber(STORAGE_KEYS.modalHeight(modalId), {
        min: minHeight,
        integer: true,
      });
    }
    return null;
  });

  const toggleFormat = React.useCallback(
    (newFormat: ModalFormat) => {
      setFormat(newFormat);
      setHasCustomFormat(true);
      setStorageString(STORAGE_KEYS.modalFormat(modalId), newFormat);
    },
    [modalId]
  );

  const handleRestoreDefaults = React.useCallback(() => {
    setCustomWidth(null);
    setCustomHeight(null);
    setHasCustomFormat(false);
    removeStorageKey(STORAGE_KEYS.modalWidth(modalId));
    removeStorageKey(STORAGE_KEYS.modalHeight(modalId));
    removeStorageKey(STORAGE_KEYS.modalFormat(modalId));
    if (typeof window !== "undefined") {
      setFormat(window.innerWidth >= 1024 ? "horizontal" : "vertical");
    }
  }, [modalId]);

  // Drag Resizing State
  const [isResizing, setIsResizing] = React.useState<ModalResizeDirection | null>(null);
  const dragRef = React.useRef<{
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  }>({ startX: 0, startY: 0, startWidth: 0, startHeight: 0 });

  const currentDefaultWidth = format === "horizontal" ? defaultHorizontalWidth : defaultVerticalWidth;
  const currentDefaultHeight = format === "horizontal" ? defaultHorizontalHeight : defaultVerticalHeight;

  const effectiveWidth = customWidth ?? currentDefaultWidth;
  const effectiveHeight = customHeight ?? currentDefaultHeight;

  const startResize = React.useCallback(
    (type: ModalResizeDirection, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsResizing(type);

      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startWidth: effectiveWidth,
        startHeight: effectiveHeight,
      };
    },
    [effectiveHeight, effectiveWidth]
  );

  React.useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const maxWidth = typeof window !== "undefined" ? Math.min(window.innerWidth * 0.94, 1200) : 960;
      const maxHeight = typeof window !== "undefined" ? Math.min(window.innerHeight * 0.90, 850) : 600;

      // Horizontal resize (right vs left)
      if (
        isResizing === "right" ||
        isResizing === "corner" ||
        isResizing === "bottom-right" ||
        isResizing === "top-right"
      ) {
        const deltaX = e.clientX - dragRef.current.startX;
        const nextW = Math.min(maxWidth, Math.max(minWidth, dragRef.current.startWidth + deltaX * 2));
        setCustomWidth(Math.round(nextW));
      } else if (
        isResizing === "left" ||
        isResizing === "bottom-left" ||
        isResizing === "top-left"
      ) {
        const deltaX = dragRef.current.startX - e.clientX;
        const nextW = Math.min(maxWidth, Math.max(minWidth, dragRef.current.startWidth + deltaX * 2));
        setCustomWidth(Math.round(nextW));
      }

      // Vertical resize (bottom vs top)
      if (
        isResizing === "bottom" ||
        isResizing === "corner" ||
        isResizing === "bottom-right" ||
        isResizing === "bottom-left"
      ) {
        const deltaY = e.clientY - dragRef.current.startY;
        const nextH = Math.min(maxHeight, Math.max(minHeight, dragRef.current.startHeight + deltaY * 2));
        setCustomHeight(Math.round(nextH));
      } else if (
        isResizing === "top" ||
        isResizing === "top-left" ||
        isResizing === "top-right"
      ) {
        const deltaY = dragRef.current.startY - e.clientY;
        const nextH = Math.min(maxHeight, Math.max(minHeight, dragRef.current.startHeight + deltaY * 2));
        setCustomHeight(Math.round(nextH));
      }
    };

    const handleMouseUp = () => {
      setIsResizing(null);
      setCustomWidth((w) => {
        if (w !== null) {
          setStorageNumber(STORAGE_KEYS.modalWidth(modalId), w);
        }
        return w;
      });
      setCustomHeight((h) => {
        if (h !== null) {
          setStorageNumber(STORAGE_KEYS.modalHeight(modalId), h);
        }
        return h;
      });
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing, minWidth, minHeight, modalId]);

  const modalStyle: React.CSSProperties = {
    width: typeof window !== "undefined" ? `min(${effectiveWidth}px, 94vw)` : `${effectiveWidth}px`,
    ...(customHeight !== null || forceFixedDefaultHeight
      ? { height: typeof window !== "undefined" ? `min(${effectiveHeight}px, 90vh)` : `${effectiveHeight}px` }
      : {}),
    maxWidth: "94vw",
    maxHeight: "90vh",
  };

  const autoDefaultFormat = typeof window !== "undefined" && window.innerWidth >= 1024 ? "horizontal" : "vertical";
  const hasCustomSize = customWidth !== null || customHeight !== null || hasCustomFormat || format !== autoDefaultFormat;

  return {
    format,
    toggleFormat,
    effectiveWidth,
    effectiveHeight,
    modalStyle,
    isResizing,
    hasCustomSize,
    handleRestoreDefaults,
    startResize,
  };
}

/**
 * Reusable 8-Directional Resize Handles Component for Dialogs
 */
export function ModalResizeHandles({
  onStartResize,
}: {
  onStartResize: (type: ModalResizeDirection, e: React.MouseEvent) => void;
}) {
  return (
    <>
      <div
        onMouseDown={(e) => onStartResize("right", e)}
        title="Drag right border to resize width"
        className="absolute top-2 right-0 bottom-2 w-3.5 cursor-ew-resize group/edge z-50 flex items-center justify-center select-none"
      >
        <div className="w-1 h-12 rounded-full bg-primary/0 group-hover/edge:bg-primary transition-colors shadow-xs" />
      </div>

      <div
        onMouseDown={(e) => onStartResize("left", e)}
        title="Drag left border to resize width"
        className="absolute top-2 left-0 bottom-2 w-3.5 cursor-ew-resize group/edge z-50 flex items-center justify-center select-none"
      >
        <div className="w-1 h-12 rounded-full bg-primary/0 group-hover/edge:bg-primary transition-colors shadow-xs" />
      </div>

      <div
        onMouseDown={(e) => onStartResize("bottom", e)}
        title="Drag bottom border to resize height"
        className="absolute bottom-0 left-2 right-2 h-3.5 cursor-ns-resize group/edge z-50 flex items-center justify-center select-none"
      >
        <div className="h-1 w-16 rounded-full bg-primary/0 group-hover/edge:bg-primary transition-colors shadow-xs" />
      </div>

      <div
        onMouseDown={(e) => onStartResize("top", e)}
        title="Drag top border to resize height"
        className="absolute top-0 left-2 right-2 h-3.5 cursor-ns-resize group/edge z-50 flex items-center justify-center select-none"
      >
        <div className="h-1 w-16 rounded-full bg-primary/0 group-hover/edge:bg-primary transition-colors shadow-xs" />
      </div>

      <div
        onMouseDown={(e) => onStartResize("bottom-right", e)}
        title="Drag bottom-right corner to freely resize width and height"
        className="absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize z-50 flex items-end justify-end p-1 opacity-0 hover:opacity-100 transition-opacity select-none group/corner"
      >
        <svg className="w-3.5 h-3.5 text-muted-foreground group-hover/corner:text-primary transition-colors pointer-events-none" viewBox="0 0 16 16" fill="currentColor">
          <circle cx="14" cy="14" r="1.5" />
          <circle cx="9" cy="14" r="1.5" />
          <circle cx="4" cy="14" r="1.5" />
          <circle cx="14" cy="9" r="1.5" />
          <circle cx="9" cy="9" r="1.5" />
          <circle cx="14" cy="4" r="1.5" />
        </svg>
      </div>

      <div
        onMouseDown={(e) => onStartResize("bottom-left", e)}
        title="Drag bottom-left corner to freely resize width and height"
        className="absolute bottom-0 left-0 w-6 h-6 cursor-nesw-resize z-50 flex items-end justify-start p-1 opacity-0 hover:opacity-100 transition-opacity select-none group/corner"
      >
        <svg className="w-3.5 h-3.5 text-muted-foreground group-hover/corner:text-primary transition-colors pointer-events-none" viewBox="0 0 16 16" fill="currentColor">
          <circle cx="2" cy="14" r="1.5" />
          <circle cx="7" cy="14" r="1.5" />
          <circle cx="12" cy="14" r="1.5" />
          <circle cx="2" cy="9" r="1.5" />
          <circle cx="7" cy="9" r="1.5" />
          <circle cx="2" cy="4" r="1.5" />
        </svg>
      </div>

      <div
        onMouseDown={(e) => onStartResize("top-right", e)}
        title="Drag top-right corner to freely resize width and height"
        className="absolute top-0 right-0 w-6 h-6 cursor-nesw-resize z-50 flex items-start justify-end p-1 opacity-0 hover:opacity-100 transition-opacity select-none group/corner"
      >
        <svg className="w-3.5 h-3.5 text-muted-foreground group-hover/corner:text-primary transition-colors pointer-events-none" viewBox="0 0 16 16" fill="currentColor">
          <circle cx="14" cy="2" r="1.5" />
          <circle cx="9" cy="2" r="1.5" />
          <circle cx="4" cy="2" r="1.5" />
          <circle cx="14" cy="7" r="1.5" />
          <circle cx="9" cy="7" r="1.5" />
          <circle cx="14" cy="12" r="1.5" />
        </svg>
      </div>

      <div
        onMouseDown={(e) => onStartResize("top-left", e)}
        title="Drag top-left corner to freely resize width and height"
        className="absolute top-0 left-0 w-6 h-6 cursor-nwse-resize z-50 flex items-start justify-start p-1 opacity-0 hover:opacity-100 transition-opacity select-none group/corner"
      >
        <svg className="w-3.5 h-3.5 text-muted-foreground group-hover/corner:text-primary transition-colors pointer-events-none" viewBox="0 0 16 16" fill="currentColor">
          <circle cx="2" cy="2" r="1.5" />
          <circle cx="7" cy="2" r="1.5" />
          <circle cx="12" cy="2" r="1.5" />
          <circle cx="2" cy="7" r="1.5" />
          <circle cx="7" cy="7" r="1.5" />
          <circle cx="2" cy="12" r="1.5" />
        </svg>
      </div>
    </>
  );
}
