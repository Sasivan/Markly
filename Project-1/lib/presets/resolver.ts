/**
 * Markly Unified Preset System — Destination & Scope Resolver
 * Resolves destination tabs dynamically per scope/folder so pickers
 * never display stale or invalid tabs from another context.
 */

import { STORAGE_KEYS, getStorageJSON } from "@/lib/storage";

export interface AvailableFolderTab {
  id: string;
  label: string;
  visualsCount: number;
}

interface StoredTabEntry {
  id: string;
  label?: string;
  visuals?: unknown[];
}

export class DestinationResolver {
  /**
   * Retrieves the live tabs configured for the specified destination scope.
   */
  public static getDestinationTabs(
    scope: "universal" | "custom",
    folderId?: string | null
  ): AvailableFolderTab[] {
    if (typeof window === "undefined") return [];

    const storageKey =
      scope === "custom" && folderId
        ? STORAGE_KEYS.folderTabs(folderId)
        : STORAGE_KEYS.universalFolderTabs;

    const parsed = getStorageJSON<StoredTabEntry[]>(storageKey, []);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [{ id: "tab_default", label: "Overview", visualsCount: 0 }];
    }
    return parsed.map((t) => ({
      id: t.id,
      label: t.label || "Tab",
      visualsCount: Array.isArray(t.visuals) ? t.visuals.length : 0,
    }));
  }

  /**
   * Validates whether a requested target tab exists in the destination scope.
   */
  public static validateTargetTab(
    scope: "universal" | "custom",
    folderId: string | null | undefined,
    targetTabId: string
  ): { valid: boolean; error?: string } {
    const tabs = this.getDestinationTabs(scope, folderId);
    const exists = tabs.some((t) => t.id === targetTabId);

    if (!exists) {
      return {
        valid: false,
        error: `Target tab '${targetTabId}' does not exist in destination ${scope} tabs. Silent fallback is prohibited.`,
      };
    }
    return { valid: true };
  }
}
