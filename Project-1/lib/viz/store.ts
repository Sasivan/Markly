import type { HomeWidgetConfig } from "@/components/home/home-layout-modal";
import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";
import { safeParseStoredWidgets } from "./schema";

export interface WidgetStore {
  loadWidgets(): Promise<HomeWidgetConfig[]>;
  saveWidgets(widgets: HomeWidgetConfig[]): Promise<void>;
}

export class LocalStorageWidgetStore implements WidgetStore {
  async loadWidgets(): Promise<HomeWidgetConfig[]> {
    const parsed = getStorageJSON<unknown[]>(STORAGE_KEYS.homeWidgets, []);
    return safeParseStoredWidgets(parsed) as HomeWidgetConfig[];
  }

  async saveWidgets(widgets: HomeWidgetConfig[]): Promise<void> {
    const sanitized = safeParseStoredWidgets(widgets) as HomeWidgetConfig[];
    setStorageJSON(STORAGE_KEYS.homeWidgets, sanitized);
  }
}

/**
 * Remote Supabase implementation of WidgetStore with LocalStorage fallback/cache
 */
export class RemoteWidgetStore implements WidgetStore {
  private localFallback = new LocalStorageWidgetStore();

  async loadWidgets(): Promise<HomeWidgetConfig[]> {
    try {
      const res = await fetch("/api/home-widgets", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.widgets)) {
          const parsed = safeParseStoredWidgets(json.widgets) as HomeWidgetConfig[];
          if (parsed.length > 0) {
            // Update local cache
            await this.localFallback.saveWidgets(parsed);
            return parsed;
          }
        }
      }
    } catch {
      // Network or offline fallback
    }

    return this.localFallback.loadWidgets();
  }

  async saveWidgets(widgets: HomeWidgetConfig[]): Promise<void> {
    const sanitized = safeParseStoredWidgets(widgets) as HomeWidgetConfig[];

    // Save locally immediately for optimistic UI
    await this.localFallback.saveWidgets(sanitized);

    try {
      await fetch("/api/home-widgets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widgets: sanitized }),
      });
    } catch {
      // Server sync will retry on next write/refresh
    }
  }
}

