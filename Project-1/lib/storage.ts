import { z } from "zod";

/**
 * Central typed localStorage facade.
 * Preserves all existing `markly_*` keys while guaranteeing:
 * - SSR safety (no direct `window` / `localStorage` access during SSR)
 * - JSON parse failure immunity
 * - Optional Zod runtime schema validation and versioned migration
 */
export const STORAGE_KEYS = {
  // Theme & appearance
  accent: "markly_accent",
  accentColor: "markly_accent_color",

  // Sidebar & navigation
  sidebarCollapsed: "markly_sidebar_collapsed",
  sidebarPage: "markly_sidebar_page",
  collectionsViewMode: "markly_collections_view_mode",
  subfolderViewMode: "markly_subfolder_view_mode",

  // Table & search
  tableColumns: "markly_table_columns",
  tableSorting: "markly_table_sorting",
  tableStatusFilter: "markly_table_status_filter",
  tableViewMode: "markly_table_view_mode",
  notionColumnFilters: "markly_notion_column_filters",
  savedSearches: "markly_saved_searches",
  activeSearchPreset: "markly_active_search_preset",
  cardFallback: "markly_card_fallback",

  // User, profile, recycle bin & sessions
  userEmail: "markly_user_email",
  userAvatar: "markly_user_avatar",
  guestProfile: "markly_guest_profile",
  recycleBinRetention: "markly_recycle_bin_retention",
  recycleBinRetentionForUser: (userId: string) => `markly_recycle_bin_retention_${userId}`,
  forgottenThreshold: "markly_forgotten_threshold",
  sharedFolders: "markly_shared_folders",
  foldersFallback: "markly_folders",
  folderRoutingRules: "markly_folder_routing_rules",

  // Home widgets & layout
  homeWidgets: "markly_home_widgets",
  homeCustomDefaultLayout: "markly_home_custom_default_layout",
  homeWidgetViews: "markly_home_widget_views",
  homeScratchpad: "markly_home_scratchpad",
  scratchpadNotes: "markly_scratchpad_notes",
  widgetItemLimits: "markly_widget_item_limits",

  // Pickers & presets
  recentColorSwatches: "markly_recent_color_swatches",
  recentIconChoices: "markly_recent_icon_choices",
  iconCollectionChoice: "markly_icon_collection_choice",
  customSmartPresets: "markly_custom_smart_presets",
  universalFolderTabs: "markly_universal_folder_tabs",
  universalPresetsHub: "markly_universal_presets_hub",
  coreVisualsList: "markly_core_visuals_list",
  hiddenVisualStudioUnits: "markly_hidden_visual_studio_units",

  // Legacy AI key cleanup
  legacyGeminiApiKey: "markly_gemini_api_key",

  // Resizable modals (must preserve exact key strings for user persisted sizes)
  modalFormat: (modalId: string) => `markly_modal_format_${modalId}`,
  modalWidth: (modalId: string) => `markly_modal_w_${modalId}`,
  modalHeight: (modalId: string) => `markly_modal_h_${modalId}`,

  // Dynamic widget / folder / tree box keys
  boxColSpan: (id: string) => `markly_box_colspan_${id}`,
  boxRowSpan: (id: string) => `markly_box_rowspan_${id}`,
  boxWidth: (id: string) => `markly_box_w_${id}`,
  boxHeight: (id: string) => `markly_box_h_${id}`,
  boxCollapsed: (id: string) => `markly_box_collapsed_${id}`,
  boxCustom: (id: string) => `markly_box_custom_${id}`,
  boxCustomDefault: (id: string) => `markly_box_custom_default_${id}`,
  boxPinned: (id: string) => `markly_box_pinned_${id}`,
  boxItemLimit: (id: string) => `markly_box_item_limit_${id}`,
  cardCoverStyle: (id: string) => `markly_card_cover_style_${id}`,
  coverPref: (bookmarkId: string) => `markly_cover_pref_${bookmarkId}`,
  widgetView: (vizId: string) => `markly_widget_view_${vizId}`,
  viewMode: (viewContextKey: string) => `markly_vmode_${viewContextKey}`,
  isCustomView: (viewContextKey: string) => `markly_is_custom_view_${viewContextKey}`,
  folderTabs: (folderId: string) => `markly_folder_tabs_${folderId}`,
  folderVisuals: (folderId: string) => `markly_folder_visuals_${folderId}`,
  folderCustomDefaultTabs: (folderId: string) => `markly_folder_custom_default_tabs_${folderId}`,
  folderVizExpanded: (folderId: string) => `markly_folder_viz_expanded_${folderId}`,
  folderVizIsCustom: (folderId: string) => `markly_folder_viz_is_custom_${folderId}`,
  treeBoxColor: (id: string) => `markly_tree_box_color_${id}`,
  treeBoxIcon: (id: string) => `markly_tree_box_icon_${id}`,
} as const;

function getSafeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function getStorageString(key: string): string | null {
  const store = getSafeStorage();
  if (!store) return null;
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

export function setStorageString(key: string, value: string): boolean {
  const store = getSafeStorage();
  if (!store) return false;
  try {
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeStorageKey(key: string): boolean {
  const store = getSafeStorage();
  if (!store) return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function hasStorageKey(key: string): boolean {
  return getStorageString(key) !== null;
}

export function getStorageNumber(
  key: string,
  options?: { min?: number; max?: number; integer?: boolean }
): number | null {
  const raw = getStorageString(key);
  if (raw === null || raw.trim() === "") return null;
  const parsed = options?.integer ? parseInt(raw, 10) : Number(raw);
  if (!Number.isFinite(parsed)) return null;
  if (options?.min !== undefined && parsed < options.min) return null;
  if (options?.max !== undefined && parsed > options.max) return null;
  return parsed;
}

export function setStorageNumber(key: string, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  return setStorageString(key, String(value));
}

export function getStorageBoolean(key: string, fallback: boolean): boolean {
  const raw = getStorageString(key);
  if (raw === "true") return true;
  if (raw === "false") return false;
  return fallback;
}

export function setStorageBoolean(key: string, value: boolean): boolean {
  return setStorageString(key, String(value));
}

export function getStorageJSON<T>(
  key: string,
  fallback: T,
  schema?: z.ZodType<T>
): T {
  const raw = getStorageString(key);
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (schema) {
      const checked = schema.safeParse(parsed);
      return checked.success ? checked.data : fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function setStorageJSON<T>(key: string, value: T): boolean {
  try {
    return setStorageString(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

interface VersionedEnvelope<T> {
  v: number;
  data: T;
}

/**
 * Reads a versioned payload while remaining backwards-compatible with legacy
 * un-enveloped JSON or migrating older key names cleanly in place.
 */
export function getVersionedStorageJSON<T>(opts: {
  key: string;
  version: number;
  fallback: T;
  schema: z.ZodType<T>;
  legacyKeys?: string[];
  migrate?: (legacyRaw: unknown, fromVersion: number) => T | null;
}): T {
  const raw = getStorageString(opts.key);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === "object" &&
        "v" in parsed &&
        "data" in parsed &&
        typeof (parsed as VersionedEnvelope<unknown>).v === "number"
      ) {
        const env = parsed as VersionedEnvelope<unknown>;
        if (env.v === opts.version) {
          const valid = opts.schema.safeParse(env.data);
          return valid.success ? valid.data : opts.fallback;
        }
        if (opts.migrate) {
          const migrated = opts.migrate(env.data, env.v);
          if (migrated !== null) {
            setVersionedStorageJSON(opts.key, opts.version, migrated);
            return migrated;
          }
        }
      } else {
        // Legacy un-enveloped value stored under the same key
        const direct = opts.schema.safeParse(parsed);
        if (direct.success) {
          return direct.data;
        }
        if (opts.migrate) {
          const migrated = opts.migrate(parsed, 0);
          if (migrated !== null) {
            setVersionedStorageJSON(opts.key, opts.version, migrated);
            return migrated;
          }
        }
      }
    } catch {
      return opts.fallback;
    }
  }

  if (opts.legacyKeys) {
    for (const legacyKey of opts.legacyKeys) {
      const legacyRaw = getStorageString(legacyKey);
      if (legacyRaw === null) continue;
      try {
        const legacyParsed: unknown = JSON.parse(legacyRaw);
        const migrated = opts.migrate
          ? opts.migrate(legacyParsed, 0)
          : opts.schema.safeParse(legacyParsed).success
          ? (legacyParsed as T)
          : null;
        if (migrated !== null) {
          setVersionedStorageJSON(opts.key, opts.version, migrated);
          return migrated;
        }
      } catch {
        // Ignore malformed legacy entry
      }
    }
  }

  return opts.fallback;
}

export function setVersionedStorageJSON<T>(
  key: string,
  version: number,
  data: T
): boolean {
  return setStorageJSON<VersionedEnvelope<T>>(key, { v: version, data });
}
