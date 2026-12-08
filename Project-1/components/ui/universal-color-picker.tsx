"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Dices, Palette, Pipette, RotateCcw, X } from "lucide-react";
import {
  DEFAULT_FOLDER_COLOR,
  DEFAULT_RECENT_COLOR_SWATCHES,
  HARMONIC_COLUMNS,
  HARMONIC_GRADIENT_PAIRS,
  OPEN_SOURCE_PALETTES,
  RAINBOW_HUE_SPECTRUM,
  type HarmonicColumn,
} from "@/lib/theme/palettes";
import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";
import { useResizablePopover } from "./use-resizable-popover";
import { PopoverResizeHandles } from "./popover-resize-handles";

export { HARMONIC_COLUMNS, OPEN_SOURCE_PALETTES, type HarmonicColumn };

export interface UniversalColorPickerProps {
  color?: string;
  value?: string;
  onChange: (color: string) => void;
  label?: string;
  showFormatSwitcher?: boolean;
  compact?: boolean;
  contextKey?: string;
}

type EyeDropperWindow = Window & {
  EyeDropper?: new () => { open: () => Promise<{ sRGBHex?: string }> };
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let clean = hex.replace("#", "").trim();
  if (clean.length === 3) clean = clean.split("").map((c) => c + c).join("");
  const num = parseInt(clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const col = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * col).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const getDefaultColorWidth = () => (typeof window !== "undefined" ? Math.min(360, window.innerWidth - 32) : 360);
const getDefaultColorHeight = () => (typeof window !== "undefined" ? Math.min(500, Math.max(400, window.innerHeight - 80)) : 480);

export function UniversalColorPicker({
  color,
  value,
  onChange,
  label = "Pick color",
  showFormatSwitcher = true,
  compact = true,
  contextKey,
}: UniversalColorPickerProps) {
  const activeColor = color || value || DEFAULT_FOLDER_COLOR;
  const [format, setFormat] = React.useState<"hex" | "rgb" | "hsl">("hex");
  const [copied, setCopied] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"swatches" | "generator" | "custom" | "gradient">("swatches");

  const storageKey = React.useMemo(() => {
    const base = contextKey || (label ? label.toLowerCase().replace(/[^a-z0-9_-]/g, "_") : "default");
    return `markly_popup_size_color_${base}`;
  }, [contextKey, label]);

  const pop = useResizablePopover({
    storageKey,
    getDefaultWidth: getDefaultColorWidth,
    getDefaultHeight: getDefaultColorHeight,
  });

  const rgb = React.useMemo(() => {
    try {
      return hexToRgb(activeColor);
    } catch {
      return { r: 59, g: 130, b: 246 };
    }
  }, [activeColor]);

  const hsl = React.useMemo(() => rgbToHsl(rgb.r, rgb.g, rgb.b), [rgb]);

  const [recentSwatches, setRecentSwatches] = React.useState<string[]>(() =>
    getStorageJSON<string[]>(STORAGE_KEYS.recentColorSwatches, DEFAULT_RECENT_COLOR_SWATCHES)
  );

  const recordColorChoice = (c: string) => {
    onChange(c);
    setRecentSwatches((prev) => {
      const next = [c, ...prev.filter((item) => item.toLowerCase() !== c.toLowerCase())].slice(0, 8);
      setStorageJSON(STORAGE_KEYS.recentColorSwatches, next);
      return next;
    });
  };

  const handleRollRandomColor = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const all = HARMONIC_COLUMNS.flatMap((col) => col.colors);
    recordColorChoice(all[Math.floor(Math.random() * all.length)]);
  };

  const handleRollColumn = (col: HarmonicColumn, e?: React.MouseEvent) => {
    e?.stopPropagation();
    recordColorChoice(col.colors[Math.floor(Math.random() * col.colors.length)]);
  };

  const copyColor = () => {
    let text = activeColor;
    if (format === "rgb") text = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    if (format === "hsl") text = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleEyeDropper = async () => {
    const win = typeof window !== "undefined" ? (window as EyeDropperWindow) : undefined;
    if (!win?.EyeDropper) return;
    try {
      const res = await new win.EyeDropper().open();
      if (res?.sRGBHex) recordColorChoice(res.sRGBHex);
    } catch {}
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={pop.triggerRef}
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={pop.handleToggle}
        className={`${compact ? "h-8 w-8 justify-center" : "h-8 px-2 justify-between gap-1.5"} flex items-center rounded-md border border-transparent text-muted-foreground hover:border-border hover:bg-secondary/70 cursor-pointer transition-colors group`}
        title={label}
        aria-label={label || "Select color"}
      >
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20 shadow-surface dark:border-white/20"
          style={{ backgroundColor: activeColor }}
        />
        {!compact && <Palette className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />}
      </button>

      {pop.isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={pop.popoverRef}
            data-universal-popover="true"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: `${pop.coords.top}px`,
              left: `${pop.coords.left}px`,
              width: `${pop.popupWidth}px`,
              height: `${pop.popupHeight}px`,
              pointerEvents: "auto",
              zIndex: "var(--z-popover)",
              animation: "none",
              transition: "none",
              transform: "none",
              transformOrigin: "top left",
            }}
            className="flex select-none flex-col justify-between rounded-lg border border-border bg-popover p-3 text-foreground shadow-overlay"
          >
            <div className="flex items-center justify-between border-b border-border/60 pb-2 mb-2 flex-shrink-0">
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 rounded-full border border-black/20 dark:border-white/20 shadow-surface shrink-0"
                  style={{ backgroundColor: activeColor }}
                  title={activeColor}
                />
                <span className="text-3xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded border border-border/50">
                  {activeColor.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-0.5 bg-secondary/80 p-0.5 rounded-lg border border-border/50 text-3xs font-medium overflow-x-auto">
                {[
                  { id: "swatches", label: "Palettes" },
                  { id: "generator", label: "Columns", dice: true },
                  { id: "custom", label: "Sliders" },
                  { id: "gradient", label: "Gradients" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as "swatches" | "generator" | "custom" | "gradient")}
                    className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors whitespace-nowrap flex items-center gap-1 ${
                      activeTab === t.id ? "bg-card text-foreground font-semibold shadow-surface" : "text-muted-foreground"
                    }`}
                  >
                    {t.dice && <Dices className="h-2.5 w-2.5 text-primary" />}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                <button
                  type="button"
                  onClick={handleRollRandomColor}
                  title="Roll random harmonious color (Dices)"
                  aria-label="Roll random harmonious color"
                  className="h-6 w-6 rounded hover:bg-secondary flex items-center justify-center text-primary hover:text-foreground cursor-pointer transition-colors"
                >
                  <Dices className="h-3.5 w-3.5" />
                </button>
                {typeof window !== "undefined" && "EyeDropper" in window && (
                  <button
                    type="button"
                    onClick={handleEyeDropper}
                    title="Pick pixel from screen (EyeDropper API)"
                    aria-label="Pick pixel color from screen"
                    className="h-6 w-6 rounded hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Pipette className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={pop.handleResetSize}
                  title={pop.hasCustomSize ? "Reset custom size" : "Default size"}
                  aria-label={pop.hasCustomSize ? "Reset custom size" : "Default size"}
                  className={`h-6 w-6 rounded hover:bg-secondary flex items-center justify-center cursor-pointer transition-colors ${
                    pop.hasCustomSize ? "text-primary hover:text-foreground font-semibold" : "text-muted-foreground/50 hover:text-foreground"
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => pop.setIsOpen(false)}
                  className="h-6 w-6 rounded hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {activeTab === "swatches" && (
              <div className="space-y-2.5 overflow-y-auto mk-scroll flex-1 pr-1">
                <div>
                  <span className="mk-eyebrow block mb-1">Tailwind System Palettes</span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {OPEN_SOURCE_PALETTES.tailwind.map((item) => (
                      <button
                        key={item.hex}
                        type="button"
                        onClick={() => recordColorChoice(item.hex)}
                        className="relative flex h-6 w-full items-center justify-center rounded-sm border border-black/15 transition-shadow hover:ring-2 hover:ring-ring/40 dark:border-white/15 cursor-pointer"
                        style={{ backgroundColor: item.hex }}
                        title={item.name}
                      >
                        {activeColor.toLowerCase() === item.hex.toLowerCase() && <Check className="h-3 w-3 text-white drop-shadow-sm" />}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mk-eyebrow block mb-1">Observable / D3 Visual Schemes</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {OPEN_SOURCE_PALETTES.d3Observable.map((item) => (
                      <button
                        key={item.hex}
                        type="button"
                        onClick={() => recordColorChoice(item.hex)}
                        className="relative flex h-5 w-full items-center justify-center rounded-sm border border-black/15 transition-shadow hover:ring-2 hover:ring-ring/40 dark:border-white/15 cursor-pointer"
                        style={{ backgroundColor: item.hex }}
                        title={item.name}
                      >
                        {activeColor.toLowerCase() === item.hex.toLowerCase() && <Check className="h-2.5 w-2.5 text-white drop-shadow-sm" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "generator" && (
              <div className="space-y-2 overflow-y-auto flex-1 pr-1">
                <div className="flex items-center justify-between">
                  <span className="mk-eyebrow">Harmonic Columns</span>
                  <button
                    type="button"
                    onClick={handleRollRandomColor}
                    className="text-3xs px-2 py-0.5 rounded-md bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Dices className="h-3 w-3" />
                    <span>Shuffle Color</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {HARMONIC_COLUMNS.map((col) => (
                    <div key={col.name} className="flex flex-col gap-1.5 rounded-lg border border-border bg-secondary/30 p-2 transition-colors hover:border-border-strong">
                      <div className="flex items-center justify-between">
                        <span className="text-2xs font-semibold text-foreground truncate">{col.name}</span>
                        <button
                          type="button"
                          onClick={(e) => handleRollColumn(col, e)}
                          title={`Roll random color from ${col.name}`}
                          className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary cursor-pointer transition-colors"
                        >
                          <Dices className="h-2.5 w-2.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {col.colors.map((hex, i) => (
                          <button
                            key={`${hex}_${i}`}
                            type="button"
                            onClick={() => recordColorChoice(hex)}
                            className="relative flex h-4 items-center justify-center rounded-sm border border-black/15 transition-shadow hover:z-10 hover:ring-2 hover:ring-ring/40 cursor-pointer dark:border-white/15"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          >
                            {activeColor.toLowerCase() === hex.toLowerCase() && <Check className="h-2 w-2 text-white drop-shadow-sm" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "custom" && (
              <div className="space-y-3 py-1 overflow-y-auto flex-1 pr-1">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-2xs text-muted-foreground">
                    <span>Hue: {hsl.h}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={hsl.h}
                    onChange={(e) => recordColorChoice(hslToHex(Number(e.target.value), hsl.s, hsl.l))}
                    className="w-full h-2 rounded-lg appearance-none cursor-pointer"
                    style={{ background: RAINBOW_HUE_SPECTRUM }}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-2xs text-muted-foreground">
                    <span>Saturation: {hsl.s}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={hsl.s}
                    onChange={(e) => recordColorChoice(hslToHex(hsl.h, Number(e.target.value), hsl.l))}
                    className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-secondary"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-2xs text-muted-foreground">
                    <span>Lightness: {hsl.l}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={hsl.l}
                    onChange={(e) => recordColorChoice(hslToHex(hsl.h, hsl.s, Number(e.target.value)))}
                    className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-secondary"
                  />
                </div>
              </div>
            )}

            {activeTab === "gradient" && (
              <div className="space-y-2 overflow-y-auto flex-1 pr-1">
                <span className="mk-eyebrow block mb-1">Harmonic Gradient Pairs</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {HARMONIC_GRADIENT_PAIRS.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      onClick={() => recordColorChoice(g.from)}
                      className="h-7 rounded-lg border border-border flex items-center px-2 cursor-pointer transition-transform hover:ring-2 hover:ring-ring/40"
                      style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                    >
                      <span className="text-3xs font-semibold text-white drop-shadow">{g.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-2 pt-2 border-t border-border/60 flex items-center justify-between gap-1.5 text-xs flex-shrink-0">
              {showFormatSwitcher && (
                <button
                  type="button"
                  onClick={() => setFormat(format === "hex" ? "rgb" : format === "rgb" ? "hsl" : "hex")}
                  className="px-1.5 py-0.5 rounded bg-secondary text-3xs font-mono text-muted-foreground hover:text-foreground cursor-pointer border border-border/50"
                  title="Switch color format"
                >
                  {format.toUpperCase()}
                </button>
              )}
              <input
                type="text"
                value={
                  format === "hex" ? activeColor : format === "rgb" ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`
                }
                onChange={(e) => {
                  const val = e.target.value.trim();
                  if (val.startsWith("#") && (val.length === 4 || val.length === 7)) recordColorChoice(val);
                }}
                className="flex-1 h-7 px-2 font-mono text-2xs rounded-md border border-border bg-background text-foreground"
              />
              <button
                type="button"
                onClick={copyColor}
                className="h-7 w-7 rounded-md border border-border hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                title="Copy color code"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>

            {recentSwatches.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t border-border/40 flex items-center gap-1 flex-shrink-0">
                <span className="text-3xs font-mono text-muted-foreground mr-1">Recent:</span>
                <div className="flex items-center gap-1">
                  {recentSwatches.map((sw, i) => (
                    <button
                      key={`${sw}_${i}`}
                      type="button"
                      onClick={() => recordColorChoice(sw)}
                      className="h-4 w-4 rounded-full border border-black/20 dark:border-white/20 cursor-pointer transition-shadow hover:ring-2 hover:ring-ring/40 hover:ring-offset-1"
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                </div>
              </div>
            )}

            <PopoverResizeHandles onStartResize={pop.startPopupResize} cornerTitle="Drag corner to freely resize color picker" />
          </div>,
          document.body
        )}
    </div>
  );
}
