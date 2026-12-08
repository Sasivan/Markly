import { STORAGE_KEYS, getStorageJSON, setStorageJSON } from "@/lib/storage";
import type { HomeWidgetConfig } from "@/components/home/home-layout-modal";

export interface FolderTabEntry {
  id: string;
  label: string;
  visuals?: Record<string, unknown>[];
  [key: string]: unknown;
}

export function pinStudioVisualToHome(widget: HomeWidgetConfig) {
  const list = getStorageJSON<HomeWidgetConfig[]>(STORAGE_KEYS.homeWidgets, []);
  const next = Array.isArray(list) ? list.filter((w) => w.id !== widget.id) : [];
  next.unshift(widget);
  setStorageJSON(STORAGE_KEYS.homeWidgets, next);
  window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
  window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
}

export function addStudioVisualToFolder(folderId: string, visual: Record<string, unknown>) {
  const storageKey = STORAGE_KEYS.folderVisuals(folderId);
  const existing = getStorageJSON<Record<string, unknown>[]>(storageKey, []);
  const list = Array.isArray(existing) ? [...existing, visual] : [visual];
  setStorageJSON(storageKey, list);

  const tabsKey = STORAGE_KEYS.folderTabs(folderId);
  const rawTabs = getStorageJSON<FolderTabEntry[]>(tabsKey, []);
  const tabs: FolderTabEntry[] =
    Array.isArray(rawTabs) && rawTabs.length > 0 ? rawTabs : [{ id: "tab_default", label: "Overview", visuals: [] }];
  const firstVisuals = Array.isArray(tabs[0].visuals) ? tabs[0].visuals : [];
  tabs[0] = { ...tabs[0], visuals: [...firstVisuals, visual] };
  setStorageJSON(tabsKey, tabs);

  window.dispatchEvent(new CustomEvent("markly-folder-visuals-updated", { detail: { folderId } }));
  window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: tabs }));
  window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
}
