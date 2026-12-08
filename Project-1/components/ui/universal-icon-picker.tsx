"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";
import {
  Activity,
  Archive,
  AreaChart,
  BarChart3,
  BookOpen,
  Box,
  Cloud,
  Code,
  Compass,
  Cpu,
  Database,
  Dices,
  Flame,
  Folder,
  FolderArchive,
  FolderTree,
  Globe,
  Heart,
  Key,
  Layers,
  Layout,
  LayoutGrid,
  LineChart,
  Lock,
  PieChart,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { Button } from "@/components/ui/button";
import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";
import { useResizablePopover } from "./use-resizable-popover";
import { PopoverResizeHandles } from "./popover-resize-handles";

export interface UniversalIconPickerProps {
  icon?: string;
  value?: string;
  color?: string;
  onChange: (iconName: string) => void;
  label?: string;
  compact?: boolean;
  contextKey?: string;
}

interface IconMeta {
  name: string;
  category: "Folders" | "Analytics" | "Dev & Tech" | "Badges" | "System";
  icon: LucideIcon;
  keywords: string[];
}

const UNIVERSAL_ICONS: IconMeta[] = [
  { name: "folder", category: "Folders", icon: Folder, keywords: ["folder", "directory", "collection"] },
  { name: "folder-tree", category: "Folders", icon: FolderTree, keywords: ["tree", "subfolders", "hierarchy"] },
  { name: "folder-archive", category: "Folders", icon: FolderArchive, keywords: ["archive", "vault", "storage"] },
  { name: "box", category: "Folders", icon: Box, keywords: ["box", "package", "container"] },
  { name: "layout", category: "Folders", icon: Layout, keywords: ["layout", "dashboard", "workspace"] },
  { name: "layout-grid", category: "Folders", icon: LayoutGrid, keywords: ["grid", "board", "cards"] },
  { name: "bar-chart-3", category: "Analytics", icon: BarChart3, keywords: ["chart", "bars", "analytics", "stats", "bar-chart"] },
  { name: "line-chart", category: "Analytics", icon: LineChart, keywords: ["line", "trend", "velocity", "momentum"] },
  { name: "pie-chart", category: "Analytics", icon: PieChart, keywords: ["pie", "donut", "distribution", "share"] },
  { name: "area-chart", category: "Analytics", icon: AreaChart, keywords: ["area", "volume", "stream"] },
  { name: "activity", category: "Analytics", icon: Activity, keywords: ["activity", "pulse", "health", "velocity"] },
  { name: "layers", category: "Analytics", icon: Layers, keywords: ["layers", "stack", "graph", "knowledge"] },
  { name: "compass", category: "Analytics", icon: Compass, keywords: ["compass", "explore", "discover", "home"] },
  { name: "code", category: "Dev & Tech", icon: Code, keywords: ["code", "developer", "html", "syntax"] },
  { name: "terminal", category: "Dev & Tech", icon: Terminal, keywords: ["terminal", "cli", "shell", "bash"] },
  { name: "cpu", category: "Dev & Tech", icon: Cpu, keywords: ["cpu", "hardware", "chip", "performance"] },
  { name: "database", category: "Dev & Tech", icon: Database, keywords: ["database", "sql", "storage", "tables"] },
  { name: "cloud", category: "Dev & Tech", icon: Cloud, keywords: ["cloud", "hosting", "aws", "network"] },
  { name: "globe", category: "Dev & Tech", icon: Globe, keywords: ["globe", "web", "internet", "domain", "sites"] },
  { name: "star", category: "Badges", icon: Star, keywords: ["star", "favorite", "priority", "bookmark"] },
  { name: "sparkles", category: "Badges", icon: Sparkles, keywords: ["sparkles", "ai", "magic", "smart", "clean"] },
  { name: "zap", category: "Badges", icon: Zap, keywords: ["zap", "fast", "lightning", "action"] },
  { name: "flame", category: "Badges", icon: Flame, keywords: ["flame", "hot", "trending", "active"] },
  { name: "heart", category: "Badges", icon: Heart, keywords: ["heart", "love", "favorite", "saved"] },
  { name: "shield", category: "Badges", icon: Shield, keywords: ["shield", "security", "admin", "verified"] },
  { name: "tag", category: "Badges", icon: Tag, keywords: ["tag", "label", "topic", "category"] },
  { name: "archive", category: "System", icon: Archive, keywords: ["archive", "old", "storage"] },
  { name: "trash-2", category: "System", icon: Trash2, keywords: ["trash", "bin", "delete", "recycle"] },
  { name: "share-2", category: "System", icon: Share2, keywords: ["share", "public", "collaborate"] },
  { name: "key", category: "System", icon: Key, keywords: ["key", "credentials", "api", "auth"] },
  { name: "lock", category: "System", icon: Lock, keywords: ["lock", "private", "confidential"] },
  { name: "book-open", category: "System", icon: BookOpen, keywords: ["book", "docs", "documentation", "learning"] },
];

const getDefaultIconWidth = () => (typeof window !== "undefined" ? Math.min(380, window.innerWidth - 32) : 380);
const getDefaultIconHeight = () => (typeof window !== "undefined" ? Math.min(500, Math.max(400, window.innerHeight - 80)) : 480);

export function UniversalIconPicker({
  icon,
  value,
  color,
  onChange,
  label = "Pick icon",
  compact = true,
  contextKey,
}: UniversalIconPickerProps) {
  const activeIcon = icon || value || "folder";
  const [search, setSearch] = React.useState("");
  const [activeCategory, setActiveCategory] = React.useState<string>("All");
  const [customEmoji, setCustomEmoji] = React.useState("");

  const storageKey = React.useMemo(() => {
    const base = contextKey || (label ? label.toLowerCase().replace(/[^a-z0-9_-]/g, "_") : "default");
    return `markly_popup_size_icon_${base}`;
  }, [contextKey, label]);

  const pop = useResizablePopover({
    storageKey,
    getDefaultWidth: getDefaultIconWidth,
    getDefaultHeight: getDefaultIconHeight,
  });

  const [recentIcons, setRecentIcons] = React.useState<string[]>(() =>
    getStorageJSON<string[]>(STORAGE_KEYS.recentIconChoices, ["folder", "star", "bar-chart-3", "globe", "sparkles", "layers"])
  );

  const selectIcon = (name: string) => {
    onChange(name);
    setRecentIcons((prev) => {
      const next = [name, ...prev.filter((i) => i !== name)].slice(0, 8);
      setStorageJSON(STORAGE_KEYS.recentIconChoices, next);
      return next;
    });
    pop.setIsOpen(false);
  };

  const handleRollRandomIcon = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const chosen = UNIVERSAL_ICONS[Math.floor(Math.random() * UNIVERSAL_ICONS.length)];
    if (chosen) selectIcon(chosen.name);
  };

  const filteredIcons = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    return UNIVERSAL_ICONS.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.keywords.some((k) => k.toLowerCase().includes(q));
    });
  }, [search, activeCategory]);

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={pop.triggerRef}
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={pop.handleToggle}
        className={`${compact ? "h-8 w-8 justify-center" : "h-8 px-2 justify-between gap-1.5"} rounded-lg border border-border bg-card hover:bg-secondary flex items-center cursor-pointer transition-colors group shadow-surface`}
        title={label}
        aria-label={label || "Select icon"}
      >
        <FolderIconRenderer icon={activeIcon} color={color || DEFAULT_FOLDER_COLOR} className="h-4 w-4 shrink-0" />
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
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="h-6 w-6 rounded-md border flex items-center justify-center shrink-0 shadow-surface"
                  style={{ backgroundColor: `${color || DEFAULT_FOLDER_COLOR}18`, borderColor: `${color || DEFAULT_FOLDER_COLOR}40` }}
                >
                  <FolderIconRenderer icon={activeIcon} color={color || DEFAULT_FOLDER_COLOR} className="h-3.5 w-3.5" />
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-foreground">Select Icon</span>
                  <span className="text-3xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded border border-border/50 truncate max-w-[110px]">
                    {activeIcon}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleRollRandomIcon}
                  title="Roll random icon (Dices)"
                  aria-label="Roll random icon"
                  className="h-6 w-6 rounded hover:bg-secondary flex items-center justify-center text-primary hover:text-foreground cursor-pointer transition-colors"
                >
                  <Dices className="h-3.5 w-3.5" />
                </button>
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

            <div className="relative mb-2 flex-shrink-0">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search icons (chart, star, code, web)..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-border bg-background text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-2 text-3xs font-medium border-b border-border/40 flex-shrink-0">
              {["All", "Folders", "Analytics", "Dev & Tech", "Badges", "System"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2 py-0.5 rounded cursor-pointer transition-colors whitespace-nowrap ${
                    activeCategory === cat ? "bg-primary text-primary-foreground font-semibold" : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid flex-1 auto-rows-min grid-cols-6 gap-1 overflow-y-auto mk-scroll rounded-md border border-border/60 bg-secondary/30 p-1">
              {filteredIcons.map((item) => {
                const IconComp = item.icon;
                const isSelected = activeIcon.toLowerCase().trim() === item.name.toLowerCase().trim();
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => selectIcon(item.name)}
                    className={`h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors hover:bg-accent ${
                      isSelected
                        ? "border-primary bg-primary/20 text-primary shadow-surface ring-2 ring-primary/60 font-semibold"
                        : "border-border/50 bg-card hover:bg-secondary text-muted-foreground hover:text-foreground"
                    }`}
                    title={item.name}
                  >
                    <IconComp className="h-4 w-4" style={{ color: isSelected ? color : undefined }} />
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-border/60 flex items-center gap-1.5 flex-shrink-0">
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value)}
                placeholder="Or enter glyph or icon key"
                maxLength={4}
                className="flex-1 h-7 px-2 text-xs rounded-md border border-border bg-background text-foreground"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!customEmoji.trim()}
                onClick={() => {
                  if (customEmoji.trim()) selectIcon(customEmoji.trim());
                }}
                className="h-7 px-2 text-xs cursor-pointer"
              >
                Use Glyph
              </Button>
            </div>

            {recentIcons.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t border-border/40 flex items-center gap-1 flex-shrink-0">
                <span className="text-3xs font-mono text-muted-foreground mr-1">Recent:</span>
                <div className="flex items-center gap-1">
                  {recentIcons.map((rec) => (
                    <button
                      key={rec}
                      type="button"
                      onClick={() => selectIcon(rec)}
                      className="h-5 w-5 rounded hover:bg-secondary flex items-center justify-center cursor-pointer text-muted-foreground hover:text-foreground"
                      title={rec}
                    >
                      <FolderIconRenderer icon={rec} color={color || DEFAULT_FOLDER_COLOR} className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <PopoverResizeHandles onStartResize={pop.startPopupResize} />
          </div>,
          document.body
        )}
    </div>
  );
}
