"use client";

import * as React from "react";
import { getStorageJSON, removeStorageKey, setStorageJSON } from "@/lib/storage";

export type PopoverResizeDirection = "width" | "height" | "both" | "e" | "w" | "s" | "n" | "se" | "sw" | "ne" | "nw";

export function useResizablePopover({
  storageKey,
  getDefaultWidth,
  getDefaultHeight,
}: {
  storageKey: string;
  getDefaultWidth: () => number;
  getDefaultHeight: () => number;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const [coords, setCoords] = React.useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const [popupWidth, setPopupWidth] = React.useState<number>(() => {
    const parsed = getStorageJSON<{ width?: number; height?: number } | null>(storageKey, null);
    if (parsed && typeof parsed.width === "number" && parsed.width >= 260) return parsed.width;
    return getDefaultWidth();
  });

  const [popupHeight, setPopupHeight] = React.useState<number>(() => {
    const parsed = getStorageJSON<{ width?: number; height?: number } | null>(storageKey, null);
    if (parsed && typeof parsed.height === "number" && parsed.height >= 260) return parsed.height;
    return getDefaultHeight();
  });

  React.useEffect(() => {
    if (!isOpen) return;
    const parsed = getStorageJSON<{ width?: number; height?: number } | null>(storageKey, null);
    if (parsed && typeof parsed.width === "number" && parsed.width >= 260) setPopupWidth(parsed.width);
    if (parsed && typeof parsed.height === "number" && parsed.height >= 260) setPopupHeight(parsed.height);
  }, [isOpen, storageKey]);

  const hasCustomSize = popupWidth !== getDefaultWidth() || popupHeight !== getDefaultHeight();

  const handleResetSize = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPopupWidth(getDefaultWidth());
    setPopupHeight(getDefaultHeight());
    removeStorageKey(storageKey);
  };

  const calculateCoords = React.useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return { top: 60, left: 60 };
    const rect = triggerRef.current.getBoundingClientRect();
    const pad = 8;

    let top = rect.bottom + 4;
    if (top + popupHeight > window.innerHeight - pad) {
      top = rect.top - popupHeight - 4 > pad ? rect.top - popupHeight - 4 : Math.max(pad, window.innerHeight - popupHeight - pad);
    }

    let left = rect.left;
    if (left + popupWidth > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - popupWidth - pad);
    }

    return { top: Math.max(pad, top), left: Math.max(pad, left) };
  }, [popupWidth, popupHeight]);

  const updateCoords = React.useCallback(() => {
    setCoords(calculateCoords());
  }, [calculateCoords]);

  const handleClose = React.useCallback(() => {
    setIsOpen(false);
    setCoords({ top: 0, left: 0 });
  }, []);

  const handleToggle = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isOpen) {
      setCoords(calculateCoords());
      setIsOpen(true);
    } else {
      handleClose();
    }
  };

  React.useLayoutEffect(() => {
    if (!isOpen) return;
    updateCoords();
    window.addEventListener("resize", updateCoords);
    window.addEventListener("scroll", updateCoords, true);
    return () => {
      window.removeEventListener("resize", updateCoords);
      window.removeEventListener("scroll", updateCoords, true);
    };
  }, [isOpen, updateCoords]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (popoverRef.current && !popoverRef.current.contains(target) && triggerRef.current && !triggerRef.current.contains(target)) {
        handleClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, handleClose]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  const startPopupResize = (direction: PopoverResizeDirection, startEvent: React.MouseEvent) => {
    startEvent.preventDefault();
    startEvent.stopPropagation();

    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const initialW = popupWidth;
    const initialH = popupHeight;
    const initialCoords = { ...coords };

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

    let currentW = initialW;
    let currentH = initialH;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (["width", "both", "e", "se", "ne"].includes(direction)) {
        currentW = Math.min(700, Math.max(260, initialW + (moveEvent.clientX - startX)));
        setPopupWidth(currentW);
      } else if (["w", "sw", "nw"].includes(direction)) {
        currentW = Math.min(700, Math.max(260, initialW + (startX - moveEvent.clientX)));
        setPopupWidth(currentW);
        setCoords((prev) => ({ ...prev, left: initialCoords.left - (currentW - initialW) }));
      }

      if (["height", "both", "s", "se", "sw"].includes(direction)) {
        currentH = Math.min(750, Math.max(260, initialH + (moveEvent.clientY - startY)));
        setPopupHeight(currentH);
      } else if (["n", "ne", "nw"].includes(direction)) {
        currentH = Math.min(750, Math.max(260, initialH + (startY - moveEvent.clientY)));
        setPopupHeight(currentH);
        setCoords((prev) => ({ ...prev, top: initialCoords.top - (currentH - initialH) }));
      }
    };

    const onMouseUp = () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      setStorageJSON(storageKey, { width: currentW, height: currentH });
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  return {
    isOpen,
    setIsOpen,
    triggerRef,
    popoverRef,
    coords,
    popupWidth,
    popupHeight,
    hasCustomSize,
    handleResetSize,
    handleToggle,
    startPopupResize,
  };
}
