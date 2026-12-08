export interface SwatchItem {
  name: string;
  hex: string;
}

export interface HarmonicColumn {
  name: string;
  colors: string[];
}

export const DEFAULT_FOLDER_COLOR = "#3b82f6";
export const DEFAULT_UNSORTED_COLOR = "#8b5cf6";
export const DEFAULT_TAG_COLOR = "#64748b";
export const DEFAULT_ACCENT_COLOR = "#2563eb";
export const DEFAULT_ICON_STROKE_WIDTH = 1.85;

export const DEFAULT_RECENT_COLOR_SWATCHES = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
];

export const RAINBOW_HUE_SPECTRUM =
  "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";

export const HARMONIC_GRADIENT_PAIRS = [
  { name: "Oceanic", from: "#0ea5e9", to: "#3b82f6" },
  { name: "Emerald", from: "#10b981", to: "#059669" },
  { name: "Sunset", from: "#f59e0b", to: "#ef4444" },
  { name: "Neon Violet", from: "#8b5cf6", to: "#ec4899" },
  { name: "Cyberpunk", from: "#06b6d4", to: "#8b5cf6" },
  { name: "Amber Gold", from: "#fbbf24", to: "#d97706" },
] as const;

export const BRAND_COLORS = {
  blue: "#3b82f6",
  blueDark: "#2563eb",
  indigo: "#6366f1",
  violet: "#8b5cf6",
  purple: "#a855f7",
  emerald: "#10b981",
  teal: "#14b8a6",
  cyan: "#06b6d4",
  amber: "#f59e0b",
  gold: "#E8B75B",
  orange: "#f97316",
  rose: "#f43f5e",
  pink: "#ec4899",
  red: "#ef4444",
  slate: "#64748b",
  neutralDark: "#0e0e0d",
  paperLight: "#f7f6f2",
} as const;

export const GRAPH_PALETTE = {
  folder: { light: "#6d58dc", dark: "#7963E9" },
  tag: { light: "#8b5cf6", dark: "#A78BFA" },
  domain: { light: "#2b8cc9", dark: "#4AA8E8" },
  bookmark: { light: "#0f9f6e", dark: "#42C99A" },
  favoriteRing: { light: "#d97706", dark: "#E8B75B" },
  dead: { light: "#dc2626", dark: "#ef4444" },
  recent7d: { light: "#10b981", dark: "#34d399" },
  recent30d: { light: "#2563eb", dark: "#3b82f6" },
  stale: { light: "#64748b", dark: "#94a3b8" },
} as const;

export const CHART_SERIES_PALETTE = [
  "#2f5fb3",
  "#4c7a63",
  "#9a7b3f",
  "#8d5a68",
  "#5c6270",
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
] as const;

export const SMART_COLLECTION_COLOR_PALETTE: Array<{ name: string; value: string }> = [
  { name: "Indigo", value: "#6366f1" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Emerald", value: "#10b981" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Rose", value: "#f43f5e" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Cyan", value: "#06b6d4" },
  { name: "Slate", value: "#64748b" },
];

export const OPEN_SOURCE_PALETTES = {
  tailwind: [
    { name: "Blue", hex: "#3b82f6" },
    { name: "Indigo", hex: "#6366f1" },
    { name: "Violet", hex: "#8b5cf6" },
    { name: "Purple", hex: "#a855f7" },
    { name: "Fuchsia", hex: "#d946ef" },
    { name: "Pink", hex: "#ec4899" },
    { name: "Rose", hex: "#f43f5e" },
    { name: "Red", hex: "#ef4444" },
    { name: "Orange", hex: "#f97316" },
    { name: "Amber", hex: "#f59e0b" },
    { name: "Yellow", hex: "#eab308" },
    { name: "Lime", hex: "#84cc16" },
    { name: "Green", hex: "#22c55e" },
    { name: "Emerald", hex: "#10b981" },
    { name: "Teal", hex: "#14b8a6" },
    { name: "Cyan", hex: "#06b6d4" },
    { name: "Sky", hex: "#0ea5e9" },
    { name: "Slate", hex: "#64748b" },
  ] satisfies SwatchItem[],
  d3Observable: [
    { name: "Tableau Blue", hex: "#4e79a7" },
    { name: "Tableau Orange", hex: "#f28e2c" },
    { name: "Tableau Red", hex: "#e15759" },
    { name: "Tableau Teal", hex: "#76b7b2" },
    { name: "Tableau Green", hex: "#59a14f" },
    { name: "Tableau Yellow", hex: "#edc949" },
    { name: "Tableau Purple", hex: "#af7aa1" },
    { name: "Tableau Pink", hex: "#ff9da7" },
    { name: "Tableau Brown", hex: "#9c755f" },
    { name: "Tableau Gray", hex: "#bab0ab" },
  ] satisfies SwatchItem[],
  materialVibrant: [
    { name: "Deep Purple", hex: "#673ab7" },
    { name: "Light Blue", hex: "#03a9f4" },
    { name: "Deep Orange", hex: "#ff5722" },
    { name: "Light Green", hex: "#8bc34a" },
    { name: "Blue Grey", hex: "#607d8b" },
    { name: "Neon Cyan", hex: "#00e5ff" },
    { name: "Neon Lime", hex: "#aeea00" },
    { name: "Crimson", hex: "#d50000" },
  ] satisfies SwatchItem[],
};

export const HARMONIC_COLUMNS: HarmonicColumn[] = [
  {
    name: "Cyberpunk",
    colors: ["#ec4899", "#8b5cf6", "#06b6d4", "#f43f5e", "#a855f7", "#3b82f6"],
  },
  {
    name: "Nordic Forest",
    colors: ["#059669", "#10b981", "#14b8a6", "#047857", "#0d9488", "#065f46"],
  },
  {
    name: "Sunset Haze",
    colors: ["#f97316", "#ef4444", "#f59e0b", "#fb923c", "#f87171", "#d97706"],
  },
  {
    name: "Oceanic",
    colors: ["#0284c7", "#0ea5e9", "#2563eb", "#38bdf8", "#0369a1", "#1d4ed8"],
  },
  {
    name: "Solar Gold",
    colors: ["#eab308", "#facc15", "#ca8a04", "#d97706", "#f59e0b", "#b45309"],
  },
  {
    name: "Monolith Slate",
    colors: ["#64748b", "#475569", "#334155", "#94a3b8", "#1e293b", "#0f172a"],
  },
  {
    name: "Tokyo Neon",
    colors: ["#f43f5e", "#8b5cf6", "#10b981", "#06b6d4", "#e11d48", "#6366f1"],
  },
  {
    name: "Terracotta",
    colors: ["#ea580c", "#c2410c", "#9a3412", "#b45309", "#78350f", "#dc2626"],
  },
  {
    name: "Electric Indigo",
    colors: ["#4f46e5", "#6366f1", "#818cf8", "#a5b4fc", "#3730a3", "#312e81"],
  },
  {
    name: "Pastel Bloom",
    colors: ["#f472b6", "#818cf8", "#34d399", "#fb923c", "#fbbf24", "#c084fc"],
  },
];

export const COLLECTION_COLOR_SWATCHES: Array<{ name: string; value: string }> = [
  { name: "Blue", value: "#3b82f6" },
  { name: "Indigo", value: "#6366f1" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Purple", value: "#a855f7" },
  { name: "Pink", value: "#ec4899" },
  { name: "Rose", value: "#f43f5e" },
  { name: "Red", value: "#ef4444" },
  { name: "Orange", value: "#f97316" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Yellow", value: "#eab308" },
  { name: "Lime", value: "#84cc16" },
  { name: "Emerald", value: "#10b981" },
  { name: "Teal", value: "#14b8a6" },
  { name: "Cyan", value: "#06b6d4" },
  { name: "Slate", value: "#64748b" },
  { name: "Zinc", value: "#71717a" },
];

export const DOMAIN_HEALTH_COLORS = {
  alive: "#10b981",
  dead: "#ef4444",
  pending: "#f59e0b",
} as const;

export const ACTIVITY_TIER_COLORS = {
  frequent: "#2563eb",
  active: "#0d9488",
  occasional: "#d97706",
  dormant: "#64748b",
  dormantMuted: "#5c6270",
} as const;

export const WORKSPACE_TAG_PALETTE = [
  "#2563eb",
  "#475569",
  "#0d9488",
  "#6366f1",
  "#64748b",
  "#d97706",
  "#0284c7",
  "#4f46e5",
  "#059669",
  "#78716c",
] as const;

export const WORKSPACE_RECENCY_COLORS = {
  recent24h: "#10b981",
  recent7d: "#3b82f6",
  recent14d: "#6366f1",
  recent30d: "#f59e0b",
  dormant: "#64748b",
} as const;

export const STUDIO_ACCENTS = {
  classicCharts: "#2f5fb3",
  folderTree: "#4c7a63",
  sitesMatrix: "#4c7a63",
  intelSystems: "#7a5f8d",
  observableDefault: "#2f5fb3",
  observableSlate: "#4f7d8c",
  axisMuted: "#94a3b8",
  neutralMuted: "#5c6270",
  tagAreaAccent: "#ec4899",
} as const;

export const CONFETTI_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"] as string[];

export const APP_SHELL_META = {
  themeLight: "#f7f6f2",
  themeDark: "#0e0e0d",
  manifestBackground: "#ffffff",
  manifestTheme: "#2563eb",
  iconGradientStart: "#3b82f6",
  iconGradientEnd: "#1d4ed8",
  iconForeground: "#ffffff",
} as const;

export const GOOGLE_LOGO_COLORS = {
  blue: "#4285F4",
  green: "#34A853",
  yellow: "#FBBC05",
  red: "#EA4335",
} as const;

/**
 * Legacy emoji-to-Lucide icon mapping (kept via code-point lookup so stored user
 * folder icons migrate smoothly without embedding raw emoji characters in JSX/TSX).
 */
export const LEGACY_EMOJI_ICON_MAP: Record<string, string> = {
  "\u{1F4C1}": "folder",
  "\u{1F4C2}": "folder",
  "\u{1F4E5}": "archive",
  "\u{1F680}": "rocket",
  "\u{2B50}": "star",
  "\u{1F525}": "flame",
  "\u{2764}\u{FE0F}": "heart",
  "\u{2764}": "heart",
  "\u{1F310}": "globe",
  "\u{1F4DA}": "book-open",
  "\u{1F4CC}": "bookmark",
  "\u{1F512}": "lock",
  "\u{1F511}": "key",
  "\u{26A1}": "zap",
  "\u{2728}": "sparkles",
  "\u{1F3A8}": "palette",
};

export function normalizeIconKey(icon?: string | null): string {
  if (!icon) return "folder";
  const trimmed = icon.trim();
  if (!trimmed) return "folder";
  return LEGACY_EMOJI_ICON_MAP[trimmed] || trimmed;
}
