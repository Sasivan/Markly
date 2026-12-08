"use client";

import * as React from "react";
import {
  Activity,
  Archive,
  AreaChart,
  BarChart2,
  BarChart3,
  Bookmark,
  BookOpen,
  Box,
  Check,
  Cloud,
  Code,
  Compass,
  Cpu,
  Database,
  Dices,
  FileCode,
  FileText,
  Flame,
  Folder,
  FolderArchive,
  FolderTree,
  Globe,
  Grid,
  Heart,
  History,
  Inbox,
  Key,
  Layers,
  Layout,
  LayoutGrid,
  LineChart,
  Lock,
  Palette,
  PieChart,
  Rocket,
  Server,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Trash2,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  DEFAULT_ICON_STROKE_WIDTH,
  normalizeIconKey,
} from "@/lib/theme/palettes";

interface FolderIconRendererProps {
  icon?: string | null;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

const LUCIDE_ICON_MAP: Record<string, LucideIcon> = {
  // Charts & Analytics
  "bar-chart": BarChart3,
  "bar-chart-3": BarChart3,
  "bar-chart-2": BarChart2,
  barchart: BarChart3,
  barchart3: BarChart3,
  "stats-report": BarChart3,
  "stats-up-square": TrendingUp,
  "line-chart": LineChart,
  linechart: LineChart,
  "pie-chart": PieChart,
  piechart: PieChart,
  "area-chart": AreaChart,
  areachart: AreaChart,
  activity: Activity,
  "trending-up": TrendingUp,

  // Folders & Collections
  folder: Folder,
  "folder-tree": FolderTree,
  foldertree: FolderTree,
  "folder-archive": FolderArchive,
  folderarchive: FolderArchive,
  box: Box,
  layout: Layout,
  "layout-grid": LayoutGrid,
  layoutgrid: LayoutGrid,
  "view-grid": LayoutGrid,
  "kanban-board": Layout,
  grid: Grid,
  inbox: Inbox,
  archive: Archive,
  layers: Layers,

  // Tech & Dev
  code: Code,
  terminal: Terminal,
  cpu: Cpu,
  database: Database,
  server: Server,
  settings: Settings,
  cloud: Cloud,
  globe: Globe,
  compass: Compass,
  history: History,
  rocket: Rocket,

  // Badges & Symbols
  star: Star,
  sparkles: Sparkles,
  zap: Zap,
  flash: Zap,
  flame: Flame,
  heart: Heart,
  shield: Shield,
  "shield-check": ShieldCheck,
  tag: Tag,
  bookmark: Bookmark,
  smile: Smile,
  palette: Palette,
  dices: Dices,
  check: Check,

  // Files & Security
  "file-text": FileText,
  "file-code": FileCode,
  "book-open": BookOpen,
  bookopen: BookOpen,
  book: BookOpen,
  key: Key,
  lock: Lock,
  trash: Trash2,
  "trash-2": Trash2,
  trash2: Trash2,
  share: Share2,
  "share-2": Share2,
  share2: Share2,
};

function toKebabCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[_\s]+/g, "-")
    .toLowerCase();
}

export function FolderIconRenderer({
  icon,
  className = "h-4 w-4",
  color,
  strokeWidth = DEFAULT_ICON_STROKE_WIDTH,
}: FolderIconRendererProps) {
  const effectiveColor =
    color && color !== "gray" && color !== "inherit" ? color : undefined;

  const resolvedKey = normalizeIconKey(icon);
  const cleaned = resolvedKey
    .replace(/^iconoir:/i, "")
    .replace(/^lucide:/i, "")
    .trim();

  const normalizedKey = cleaned.toLowerCase();
  const kebabKey = toKebabCase(cleaned);

  const LucideComponent =
    LUCIDE_ICON_MAP[normalizedKey] ||
    LUCIDE_ICON_MAP[kebabKey] ||
    (normalizedKey === "inbox" ? Archive : undefined);

  if (LucideComponent) {
    return (
      <span
        className="inline-flex items-center justify-center flex-shrink-0"
        style={{ color: effectiveColor }}
      >
        <LucideComponent className={className} strokeWidth={strokeWidth} />
      </span>
    );
  }

  // Fallback for unknown or arbitrary single glyphs stored in older workspaces
  const hasRawEmoji = /^\p{Extended_Pictographic}+$/u.test(cleaned);
  if (hasRawEmoji) {
    return (
      <span
        className="inline-flex items-center justify-center flex-shrink-0"
        style={{ color: effectiveColor }}
      >
        <Folder className={className} strokeWidth={strokeWidth} />
      </span>
    );
  }

  const FallbackIcon =
    normalizedKey.includes("chart") || normalizedKey.includes("bar")
      ? BarChart3
      : Folder;
  return (
    <span
      className="inline-flex items-center justify-center flex-shrink-0"
      style={{ color: effectiveColor }}
    >
      <FallbackIcon className={className} strokeWidth={strokeWidth} />
    </span>
  );
}
