"use client";

import * as React from "react";
import { ResizableDialog, ModalFormatControls } from "@/components/ui/resizable-dialog";
import { DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SlidersHorizontal, RotateCcw, Check, Plus, BookmarkCheck, Trash2 } from "lucide-react";
import { UniversalPresetHub } from "@/components/presets/universal-preset-hub";
import { STORAGE_KEYS, getStorageJSON, hasStorageKey, removeStorageKey, setStorageJSON } from "@/lib/storage";
import {
  DEFAULT_HOME_WIDGETS,
  type HomeSiteConfig,
  type HomeVizConfig,
  type HomeWidgetConfig,
  type HomeWidgetKey,
  type HomeWidgetKind,
  type WidgetColSpan,
} from "./home-layout-defaults";
import { HomeLayoutWidgetCard, type BoxResizeDirection } from "./home-layout-widget-card";

export {
  DEFAULT_HOME_WIDGETS,
  type HomeSiteConfig,
  type HomeVizConfig,
  type HomeWidgetConfig,
  type HomeWidgetKey,
  type HomeWidgetKind,
  type WidgetColSpan,
};

interface HomeLayoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  widgets: HomeWidgetConfig[];
  onSaveWidgets: (widgets: HomeWidgetConfig[]) => void;
  onResetDefaults: () => void;
}

const VALID_COL_SPANS: WidgetColSpan[] = [2, 3, 4, 6, 8, 9, 12];

function snapColSpan(fraction: number): WidgetColSpan {
  const rawCols = Math.round(fraction * 12);
  let closest = VALID_COL_SPANS[0];
  let minDiff = Math.abs(closest - rawCols);
  for (const s of VALID_COL_SPANS) {
    const diff = Math.abs(s - rawCols);
    if (diff < minDiff) {
      minDiff = diff;
      closest = s;
    }
  }
  return closest;
}

export function HomeLayoutModal({
  open,
  onOpenChange,
  widgets,
  onSaveWidgets,
  onResetDefaults,
}: HomeLayoutModalProps) {
  const [localWidgets, setLocalWidgets] = React.useState<HomeWidgetConfig[]>(widgets);
  const [draggedIndex, setDraggedIndex] = React.useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);
  const [resizingBoxId, setResizingBoxId] = React.useState<string | null>(null);
  const [presetHubOpen, setPresetHubOpen] = React.useState(false);
  const [hasCustomDefaultLayout, setHasCustomDefaultLayout] = React.useState<boolean>(() =>
    hasStorageKey(STORAGE_KEYS.homeCustomDefaultLayout)
  );
  const [customDefaultSavedToast, setCustomDefaultSavedToast] = React.useState(false);

  React.useEffect(() => {
    setLocalWidgets(widgets);
  }, [widgets, open]);

  const handleSetCustomDefaultLayout = () => {
    setStorageJSON(STORAGE_KEYS.homeCustomDefaultLayout, localWidgets);
    setHasCustomDefaultLayout(true);
    setCustomDefaultSavedToast(true);
    setTimeout(() => setCustomDefaultSavedToast(false), 2500);
  };

  const handleClearCustomDefaultLayout = () => {
    removeStorageKey(STORAGE_KEYS.homeCustomDefaultLayout);
    setHasCustomDefaultLayout(false);
  };

  const handleResetToCustomOrDefault = () => {
    const parsed = getStorageJSON<HomeWidgetConfig[] | null>(STORAGE_KEYS.homeCustomDefaultLayout, null);
    if (Array.isArray(parsed) && parsed.length > 0) {
      setLocalWidgets(parsed);
      return;
    }
    onResetDefaults();
  };

  const toggleVisibility = (id: HomeWidgetKey) => {
    setLocalWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const cycleColSpan = (id: string) => {
    setLocalWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        const current = w.colSpan ?? (w.span === "2" ? 12 : 6);
        const order: WidgetColSpan[] = [12, 6, 4, 3];
        const idx = order.indexOf(current);
        const next = idx !== -1 && idx < order.length - 1 ? order[idx + 1] : order[0];
        return { ...w, colSpan: next, span: next === 12 ? "2" : "1" };
      })
    );
  };

  const toggleRowSpan = (id: string) => {
    setLocalWidgets((prev) =>
      prev.map((w) => (w.id === id ? { ...w, rowSpan: (w.rowSpan || 1) === 1 ? 2 : 1 } : w))
    );
  };

  const startBoxResize = (widgetId: string, direction: BoxResizeDirection, startEvent: React.MouseEvent) => {
    startEvent.preventDefault();
    startEvent.stopPropagation();
    setResizingBoxId(widgetId);

    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const targetCard = startEvent.currentTarget.closest(".layout-widget-card") as HTMLElement | null;
    const gridWidth = targetCard?.parentElement ? targetCard.parentElement.getBoundingClientRect().width : 800;
    const initialWidth = targetCard ? targetCard.getBoundingClientRect().width : 200;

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

    const onMouseMove = (moveEvent: MouseEvent) => {
      const horizSign = direction === "w" || direction === "sw" || direction === "nw" ? -1 : 1;
      const hasHoriz = direction !== "height" && direction !== "s" && direction !== "n";
      if (hasHoriz) {
        const deltaX = (moveEvent.clientX - startX) * horizSign;
        const closest = snapColSpan(Math.max(60, initialWidth + deltaX) / gridWidth);
        setLocalWidgets((prev) =>
          prev.map((w) => (w.id === widgetId ? { ...w, colSpan: closest, span: closest === 12 ? "2" : "1" } : w))
        );
      }

      const vertSign = direction === "n" || direction === "ne" || direction === "nw" ? -1 : 1;
      const hasVert = direction !== "width" && direction !== "e" && direction !== "w";
      if (hasVert) {
        const deltaY = (moveEvent.clientY - startY) * vertSign;
        const newRowSpan: 1 | 2 = deltaY > 30 ? 2 : 1;
        setLocalWidgets((prev) => prev.map((w) => (w.id === widgetId ? { ...w, rowSpan: newRowSpan } : w)));
      }
    };

    const onMouseUp = () => {
      setResizingBoxId(null);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== index) setDragOverIndex(index);
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    setDragOverIndex(null);
    if (draggedIndex === null || draggedIndex === targetIndex) return;
    setLocalWidgets((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(draggedIndex, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
    setDraggedIndex(null);
  };

  const handleSave = () => {
    onSaveWidgets(localWidgets);
    onOpenChange(false);
  };

  return (
    <>
      <ResizableDialog
        open={open}
        onOpenChange={onOpenChange}
        modalId="home_layout"
        defaultVerticalWidth={640}
        defaultHorizontalWidth={980}
        defaultVerticalHeight={700}
        defaultHorizontalHeight={660}
        contentClassName="flex flex-col p-5 text-foreground overflow-hidden max-w-[95vw] max-h-[92vh]"
      >
        {({ format, toggleFormat, hasCustomSize, handleRestoreDefaults }) => (
          <>
            <DialogHeader className="space-y-1 pb-2.5 border-b border-border/60">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-semibold text-foreground">
                      Homepage Box Layout &amp; Reordering
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      Multi-column board mirroring your homepage. Drag any box to any slot (1 box right, 2 boxes right, or across N positions).
                    </DialogDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <ModalFormatControls
                    format={format}
                    onToggleFormat={toggleFormat}
                    hasCustomSize={hasCustomSize}
                    onRestoreDefaults={handleRestoreDefaults}
                  />
                  <span className="text-2xs font-mono text-muted-foreground px-2 py-0.5 rounded bg-secondary border border-border hidden sm:inline-block">
                    {localWidgets.filter((w) => w.visible).length} / {localWidgets.length} visible
                  </span>
                </div>
              </div>
            </DialogHeader>

            <div className="overflow-y-auto flex-1 pr-1.5 py-3">
              <div className="grid grid-cols-12 gap-2.5 w-full">
                {localWidgets.map((widget, index) => (
                  <HomeLayoutWidgetCard
                    key={widget.id}
                    widget={widget}
                    index={index}
                    isDragging={draggedIndex === index}
                    isOver={dragOverIndex === index && draggedIndex !== index}
                    isResizing={resizingBoxId === widget.id}
                    onDragStart={handleDragStart}
                    onDragOver={handleDragOver}
                    onDragLeave={() => setDragOverIndex(null)}
                    onDrop={handleDrop}
                    onDragEnd={() => {
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                    }}
                    onToggleVisibility={toggleVisibility}
                    onCycleColSpan={cycleColSpan}
                    onToggleRowSpan={toggleRowSpan}
                    onStartBoxResize={startBoxResize}
                  />
                ))}
              </div>
            </div>

            {DEFAULT_HOME_WIDGETS.some((def) => !localWidgets.some((w) => w.id === def.id)) && (
              <div className="pt-2 pb-1 border-t border-border/60">
                <div className="mk-eyebrow mb-1.5 flex items-center justify-between">
                  <span>Add / Restore Deleted Presets</span>
                  <span className="text-3xs font-normal lowercase">click to add back to board</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {DEFAULT_HOME_WIDGETS.filter((def) => !localWidgets.some((w) => w.id === def.id)).map((def) => (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => setLocalWidgets((prev) => [...prev, def])}
                      className="px-2 py-1 rounded-md text-xs font-medium border border-border bg-secondary/50 hover:bg-secondary text-foreground flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="h-3 w-3 text-primary" />
                      <span>{def.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-border mt-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetToCustomOrDefault}
                  className="text-xs text-muted-foreground hover:text-foreground h-8 cursor-pointer gap-1.5"
                  title={hasCustomDefaultLayout ? "Reset to your saved custom default layout" : "Reset to system defaults"}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{hasCustomDefaultLayout ? "Reset to Custom Default" : "Reset Defaults"}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSetCustomDefaultLayout}
                  className="text-xs h-8 cursor-pointer gap-1.5 text-foreground hover:bg-secondary"
                  title="Save this layout as your personal default"
                >
                  <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                  <span>Set as Default</span>
                </Button>

                {hasCustomDefaultLayout && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearCustomDefaultLayout}
                    className="text-xs h-8 cursor-pointer gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    title="Remove custom default and revert to system standard default"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Default</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPresetHubOpen(true)}
                  className="text-xs h-8 cursor-pointer gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
                  title="Open Presets Hub to manage, switch, or export saved layout sets"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Presets Hub</span>
                </Button>

                {customDefaultSavedToast && (
                  <span className="text-2xs text-emerald-500 font-semibold flex items-center gap-1 mk-fade-in bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                    <Check className="h-3 w-3" />
                    <span>Custom Default Saved!</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end">
                <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs h-8 cursor-pointer">
                  Cancel
                </Button>
                <Button type="button" variant="default" size="sm" onClick={handleSave} className="text-xs h-8 cursor-pointer gap-1.5">
                  <Check className="h-3.5 w-3.5" />
                  <span>Apply Layout</span>
                </Button>
              </div>
            </div>
          </>
        )}
      </ResizableDialog>

      <UniversalPresetHub open={presetHubOpen} onOpenChange={setPresetHubOpen} activeCategory="home" />
    </>
  );
}
