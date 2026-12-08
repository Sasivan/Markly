/**
 * Markly Unified Preset System — Visuals Studio Page Adapter
 * Captures and applies complete page configuration: Core Visuals,
 * Hidden Studio Units, Studio Column Spans, and Studio Layout.
 */

import type { VisualsPageSnapshot, ApplyResult } from "../types";
import type { VizConfig } from "@/lib/viz/schema";
import { STORAGE_KEYS, getStorageJSON, getStorageString, setStorageJSON, setStorageString } from "@/lib/storage";

export class VisualsPagePresetAdapter {
  /**
   * Captures the complete Visuals Studio page configuration.
   */
  public static capture(): VisualsPageSnapshot {
    let coreVisuals: VizConfig[] = [];
    let hiddenStudioUnitIds: string[] = [];
    const studioLayout: Record<string, { colSpan: number }> = {};

    if (typeof window !== "undefined") {
      const storedCore = getStorageJSON<VizConfig[]>(STORAGE_KEYS.coreVisualsList, []);
      if (Array.isArray(storedCore)) coreVisuals = storedCore;

      const storedHidden = getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []);
      if (Array.isArray(storedHidden)) hiddenStudioUnitIds = storedHidden;

      const studioKeys = [
        "studio_observable_plot",
        "studio_classic_charts",
        "studio_intel_systems",
        "studio_sites_matrix",
      ];
      for (const key of studioKeys) {
        const span = getStorageString(STORAGE_KEYS.boxColSpan(key));
        if (span) studioLayout[key] = { colSpan: parseInt(span, 10) };
      }
    }

    return {
      version: 2,
      kind: "visuals-page-layout",
      coreVisuals,
      hiddenStudioUnitIds,
      studioLayout,
    };
  }

  /**
   * Restores complete Visuals Studio page configuration.
   */
  public static apply(snapshot: VisualsPageSnapshot): ApplyResult {
    if (typeof window === "undefined") {
      return { success: false, error: "Cannot apply preset outside browser" };
    }

    try {
      if (Array.isArray(snapshot.coreVisuals)) {
        setStorageJSON(STORAGE_KEYS.coreVisualsList, snapshot.coreVisuals);
      }

      if (Array.isArray(snapshot.hiddenStudioUnitIds)) {
        setStorageJSON(STORAGE_KEYS.hiddenVisualStudioUnits, snapshot.hiddenStudioUnitIds);
      }

      if (snapshot.studioLayout) {
        for (const [key, layout] of Object.entries(snapshot.studioLayout)) {
          if (layout.colSpan) {
            setStorageString(STORAGE_KEYS.boxColSpan(key), String(layout.colSpan));
          }
        }
      }

      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));

      return {
        success: true,
        affectedCount: (snapshot.coreVisuals?.length || 0) + (snapshot.hiddenStudioUnitIds?.length || 0),
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "Failed to restore visuals page layout",
      };
    }
  }
}
