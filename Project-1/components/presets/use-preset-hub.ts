"use client";

import * as React from "react";
import {
  ALL_BUILTIN_PRESETS,
  DEFAULT_FOLDER_TABS_FALLBACK,
  type FolderPresetTab,
  type FolderTabVisualItem,
  type PresetCategory,
  type UniversalPresetItem,
} from "./universal-preset-defaults";
import {
  STORAGE_KEYS,
  getStorageJSON,
  getStorageString,
  removeStorageKey,
  setStorageJSON,
  setStorageString,
} from "@/lib/storage";
import { clientLog } from "@/lib/logger";

export interface SavePresetEventDetail {
  category?: PresetCategory;
  name?: string;
  description?: string;
  sourceLocation?: string;
  data?: Record<string, unknown> | FolderPresetTab[] | null;
  folderScope?: "universal" | "custom";
  folderSaveMode?: "all_tabs" | "active_tab";
  activeTabId?: string;
}

export interface UsePresetHubArgs {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialCategory: PresetCategory;
  currentFolderId?: string | null;
  folderName?: string;
  folderTabs?: FolderPresetTab[];
  activeTabId?: string;
  isFolderCustomScope?: boolean;
  onApplyFolderTabs?: (
    tabs: FolderPresetTab[],
    appliedScope?: "universal" | "custom",
    targetTabId?: string
  ) => void;
  onRunSearch?: (query: string, snapshot?: unknown) => void;
}

export function usePresetHub({
  open,
  onOpenChange,
  initialCategory,
  currentFolderId,
  folderName,
  folderTabs,
  activeTabId,
  isFolderCustomScope,
  onApplyFolderTabs,
  onRunSearch,
}: UsePresetHubArgs) {
  const [activeTab, setActiveTab] = React.useState<PresetCategory>(initialCategory);
  const [newPresetName, setNewPresetName] = React.useState("");
  const [newPresetDesc, setNewPresetDesc] = React.useState("");
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [editingPresetId, setEditingPresetId] = React.useState<string | null>(null);
  const [editingPresetName, setEditingPresetName] = React.useState("");
  const [editingPresetDesc, setEditingPresetDesc] = React.useState("");

  const [folderScope, setFolderScope] = React.useState<"universal" | "custom">(
    isFolderCustomScope ? "custom" : "universal"
  );
  const [folderSaveMode, setFolderSaveMode] = React.useState<"all_tabs" | "active_tab">("all_tabs");
  const [folderApplyMode, setFolderApplyMode] = React.useState<"all_tabs" | "active_tab">("all_tabs");
  const [targetFolderTabId, setTargetFolderTabId] = React.useState<string>(activeTabId || "tab_default");
  const [searchQueryInput, setSearchQueryInput] = React.useState("");
  const [sourceContextLabel, setSourceContextLabel] = React.useState<string | null>(null);
  const [pendingPresetData, setPendingPresetData] = React.useState<
    Record<string, unknown> | FolderPresetTab[] | null
  >(null);

  const [workspaceFolders, setWorkspaceFolders] = React.useState<{ id: string; name: string }[]>([]);
  const [selectedFolderIdState, setSelectedFolderIdState] = React.useState<string>(currentFolderId || "");
  const [boxTargetPlacement, setBoxTargetPlacement] = React.useState<string>("home");
  const [saveModalOpen, setSaveModalOpen] = React.useState(false);
  const [savedPresets, setSavedPresets] = React.useState<UniversalPresetItem[]>([]);

  React.useEffect(() => {
    if (!open) return;
    setActiveTab(initialCategory);
    if (currentFolderId) setSelectedFolderIdState(currentFolderId);

    const parsedFolders = getStorageJSON<{ id: string; name: string }[]>(
      STORAGE_KEYS.foldersFallback,
      []
    );
    if (Array.isArray(parsedFolders) && parsedFolders.length > 0) {
      setWorkspaceFolders(parsedFolders);
      if (!currentFolderId) setSelectedFolderIdState(parsedFolders[0].id);
    }

    if (initialCategory === "folder") {
      setFolderScope(isFolderCustomScope ? "custom" : "universal");
      setBoxTargetPlacement(currentFolderId ? "current_folder" : "universal_folders");
    } else if (initialCategory === "visuals") {
      setBoxTargetPlacement("visuals");
    } else {
      setBoxTargetPlacement("home");
    }
  }, [open, initialCategory, currentFolderId, isFolderCustomScope]);

  const availableTargetTabs = React.useMemo<FolderPresetTab[]>(() => {
    if (
      folderTabs &&
      folderTabs.length > 0 &&
      (!selectedFolderIdState || selectedFolderIdState === currentFolderId)
    ) {
      return folderTabs;
    }
    const effectiveId = selectedFolderIdState || currentFolderId;
    const key =
      (folderScope === "custom" || boxTargetPlacement === "current_folder") && effectiveId
        ? STORAGE_KEYS.folderTabs(effectiveId)
        : STORAGE_KEYS.universalFolderTabs;
    const parsed = getStorageJSON<FolderPresetTab[]>(key, []);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return [{ id: "tab_default", label: "Overview", visuals: [] }];
  }, [folderTabs, folderScope, boxTargetPlacement, currentFolderId, selectedFolderIdState]);

  const getBoxInsertLabel = () => {
    if (boxTargetPlacement === "home") return "Insert to Home";
    if (boxTargetPlacement === "visuals") return "Insert to Visuals";
    if (targetFolderTabId === "__NEW_TAB__") return "+ Insert to New Tab";
    const found = availableTargetTabs.find((t) => t.id === targetFolderTabId);
    return `Insert to Tab: ${found?.label || "Overview"}`;
  };

  const loadPresets = React.useCallback(() => {
    if (typeof window === "undefined") return;
    const parsed = getStorageJSON<UniversalPresetItem[]>(STORAGE_KEYS.universalPresetsHub, []);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const existingIds = new Set(parsed.map((p) => p.id));
      const missing = ALL_BUILTIN_PRESETS.filter((b) => !existingIds.has(b.id));
      if (missing.length > 0) {
        const merged = [...parsed, ...missing];
        setSavedPresets(merged);
        setStorageJSON(STORAGE_KEYS.universalPresetsHub, merged);
        return;
      }
      setSavedPresets(parsed);
      return;
    }
    setSavedPresets(ALL_BUILTIN_PRESETS);
    setStorageJSON(STORAGE_KEYS.universalPresetsHub, ALL_BUILTIN_PRESETS);
  }, []);

  React.useEffect(() => {
    if (open) loadPresets();
  }, [open, loadPresets]);

  React.useEffect(() => {
    const handleUpdate = () => loadPresets();
    window.addEventListener("markly-preset-hub-updated", handleUpdate);
    return () => window.removeEventListener("markly-preset-hub-updated", handleUpdate);
  }, [loadPresets]);

  React.useEffect(() => {
    if (open) {
      if (initialCategory) setActiveTab(initialCategory);
      setFolderScope(isFolderCustomScope ? "custom" : "universal");
      if (activeTabId) setTargetFolderTabId(activeTabId);
    }
  }, [open, initialCategory, activeTabId, isFolderCustomScope]);

  React.useEffect(() => {
    const handleOpenSaveDialog = (e: Event) => {
      const detail = (e as CustomEvent<SavePresetEventDetail>).detail;
      if (!detail) return;
      onOpenChange(true);
      if (detail.category) setActiveTab(detail.category);
      if (detail.name) setNewPresetName(detail.name);
      if (detail.description) setNewPresetDesc(detail.description);
      if (detail.sourceLocation) setSourceContextLabel(detail.sourceLocation);
      if (detail.data !== undefined) setPendingPresetData(detail.data);
      if (detail.folderScope) setFolderScope(detail.folderScope);
      if (detail.folderSaveMode) setFolderSaveMode(detail.folderSaveMode);
      if (detail.activeTabId) setTargetFolderTabId(detail.activeTabId);
      setSaveModalOpen(true);
    };
    window.addEventListener("markly-open-save-preset-dialog", handleOpenSaveDialog);
    return () => window.removeEventListener("markly-open-save-preset-dialog", handleOpenSaveDialog);
  }, [onOpenChange]);

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleSaveEditPreset = () => {
    if (!editingPresetId || !editingPresetName.trim()) return;
    const updated = savedPresets.map((p) =>
      p.id === editingPresetId
        ? {
            ...p,
            name: editingPresetName.trim(),
            description: editingPresetDesc.trim() || undefined,
            updatedAt: Date.now(),
          }
        : p
    );
    setSavedPresets(updated);
    setStorageJSON(STORAGE_KEYS.universalPresetsHub, updated);
    window.dispatchEvent(new CustomEvent("markly-preset-hub-updated"));
    showStatus(`Updated preset "${editingPresetName.trim()}"!`);
    setEditingPresetId(null);
  };

  const handleSaveCurrentAsPreset = () => {
    if (!newPresetName.trim()) return;

    let payload: unknown = pendingPresetData;
    let assignedTabRef: "T1" | "T2" | "T3" | "T4" | undefined;

    if (activeTab === "folder") {
      let baseTabs = Array.isArray(pendingPresetData) ? pendingPresetData : null;
      if (!baseTabs) {
        if (folderTabs && folderTabs.length > 0) {
          baseTabs = folderTabs;
        } else {
          const key =
            folderScope === "custom" && currentFolderId
              ? STORAGE_KEYS.folderTabs(currentFolderId)
              : STORAGE_KEYS.universalFolderTabs;
          baseTabs = getStorageJSON<FolderPresetTab[] | null>(key, null);
        }
      }
      if (folderSaveMode === "active_tab") {
        const active = (baseTabs || []).find((t) => t.id === activeTabId) || (baseTabs || [])[0];
        payload = active ? [active] : baseTabs;
      } else {
        payload = baseTabs;
      }
    } else if (!payload) {
      if (activeTab === "home") {
        payload = getStorageJSON(STORAGE_KEYS.homeWidgets, null);
      } else if (activeTab === "visuals") {
        const hidden = getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []);
        const keys = [
          "studio_observable_plot",
          "studio_classic_charts",
          "studio_intel_systems",
          "studio_sites_matrix",
          "studio_folder_tree",
          "studio_knowledge_graph",
        ];
        const colSpans: Record<string, number> = {};
        for (const k of keys) {
          const val = getStorageString(STORAGE_KEYS.boxColSpan(k));
          if (val) colSpans[k] = Number(val);
        }
        payload = { hiddenStudioUnits: hidden, studioColSpans: colSpans };
      } else if (activeTab === "search") {
        const input = (document.getElementById("markly-home-search-input") ||
          document.querySelector("input[placeholder*='Search']")) as HTMLInputElement | null;
        payload = { query: searchQueryInput.trim() || input?.value || newPresetName.trim() };
      } else if (activeTab === "box") {
        payload = {
          id: `box_${Date.now()}`,
          title: newPresetName.trim(),
          category: "chart_studio",
          colSpan: 12,
          rowSpan: 2,
        };
        assignedTabRef = "T3";
      }
    }

    const newPreset: UniversalPresetItem = {
      id: `preset_${activeTab}_${Date.now()}`,
      name: newPresetName.trim(),
      description:
        newPresetDesc.trim() ||
        (sourceContextLabel ? `Captured from: ${sourceContextLabel}` : undefined),
      category: activeTab,
      tabRef: assignedTabRef || (activeTab === "box" ? "T3" : undefined),
      isDefault: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sourceContext: {
        surface: activeTab,
        folderName,
        tabName: folderTabs?.find((t) => t.id === activeTabId)?.label,
        folderScope: activeTab === "folder" ? folderScope : undefined,
        captureMode: activeTab === "folder" ? folderSaveMode : undefined,
      },
      data: payload,
    };

    const updated = [newPreset, ...savedPresets];
    setSavedPresets(updated);
    setStorageJSON(STORAGE_KEYS.universalPresetsHub, updated);
    window.dispatchEvent(new CustomEvent("markly-preset-hub-updated"));

    setNewPresetName("");
    setNewPresetDesc("");
    setPendingPresetData(null);
    setSourceContextLabel(null);
    setSearchQueryInput("");
    setSaveModalOpen(false);
    showStatus(`Saved "${newPreset.name}" to your preset library!`);
  };

  const handleInsertBoxPreset = (preset: UniversalPresetItem, target: string) => {
    const boxData = (preset.data || {}) as Record<string, unknown>;
    const boxId = (typeof boxData.id === "string" && boxData.id) || `box_${Date.now()}`;
    const boxTitle = preset.name;
    const category = (typeof boxData.category === "string" && boxData.category) || "chart_studio";
    const kind = (typeof boxData.kind === "string" && boxData.kind) || category;
    const colSpan = typeof boxData.colSpan === "number" ? boxData.colSpan : 12;
    const rowSpan = typeof boxData.rowSpan === "number" ? boxData.rowSpan : 2;

    if (target === "home") {
      try {
        const list = getStorageJSON<Record<string, unknown>[]>(STORAGE_KEYS.homeWidgets, []).filter(
          (w) => w.id !== boxId
        );
        list.unshift({
          id: boxId,
          label: boxTitle,
          visible: true,
          kind: boxId.startsWith("studio_") ? "studio" : "custom",
          category,
          colSpan,
          rowSpan,
          siteConfig: boxData.siteConfig,
          plotConfig: boxData.plotConfig,
          chartConfig: boxData.chartConfig,
          intelConfig: boxData.intelConfig,
        });
        setStorageJSON(STORAGE_KEYS.homeWidgets, list);
        window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
        showStatus(`Placed "${boxTitle}" onto Dashboard Home!`);
      } catch (e) {
        clientLog.error("Failed inserting box into Home", e);
      }
      return;
    }

    if (
      target === "universal_folders" ||
      (target === "current_folder" && (currentFolderId || selectedFolderIdState))
    ) {
      const effectiveFolderId = target === "current_folder" ? selectedFolderIdState || currentFolderId : null;
      const key = effectiveFolderId
        ? STORAGE_KEYS.folderTabs(effectiveFolderId)
        : STORAGE_KEYS.universalFolderTabs;
      let tabs = getStorageJSON<FolderPresetTab[]>(
        key,
        folderTabs && folderTabs.length > 0 ? folderTabs : availableTargetTabs
      );
      if (!Array.isArray(tabs) || tabs.length === 0) {
        tabs = [{ id: "tab_default", label: "Overview", visuals: [] }];
      }
      let targetTab: FolderPresetTab;
      if (targetFolderTabId === "__NEW_TAB__") {
        targetTab = { id: `tab_${Date.now()}`, label: boxTitle.slice(0, 20), visuals: [] };
        tabs = [...tabs, targetTab];
      } else {
        targetTab = tabs.find((t) => t.id === targetFolderTabId) || tabs[0];
      }
      targetTab.visuals = [
        {
          id: boxId,
          title: boxTitle,
          kind,
          category,
          colSpan,
          rowSpan,
          siteConfig: boxData.siteConfig,
          plotConfig: boxData.plotConfig,
          chartConfig: boxData.chartConfig,
          intelConfig: boxData.intelConfig,
        },
        ...(targetTab.visuals || []).filter((v) => v.id !== boxId),
      ] as FolderTabVisualItem[];
      setStorageJSON(key, tabs);

      if (effectiveFolderId) {
        if (effectiveFolderId === currentFolderId) onApplyFolderTabs?.(tabs, "custom", targetTab.id);
        window.dispatchEvent(
          new CustomEvent("markly-folder-tabs-updated", {
            detail: { folderId: effectiveFolderId, tabs, scope: "custom" },
          })
        );
        const targetFolderName =
          workspaceFolders.find((f) => f.id === effectiveFolderId)?.name || folderName || "Folder";
        showStatus(`Placed "${boxTitle}" into ${targetFolderName} > "${targetTab.label}" tab!`);
      } else {
        onApplyFolderTabs?.(tabs, "universal", targetTab.id);
        showStatus(`Placed "${boxTitle}" into Universal Folder > "${targetTab.label}" tab!`);
      }
      window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: targetTab.id } }));
      window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: tabs }));
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      return;
    }

    if (target === "visuals") {
      const hidden = getStorageJSON<string[]>(STORAGE_KEYS.hiddenVisualStudioUnits, []);
      if (hidden.length > 0) {
        setStorageJSON(STORAGE_KEYS.hiddenVisualStudioUnits, hidden.filter((i) => i !== boxId));
      }
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      showStatus(`Placed "${boxTitle}" onto Visuals Studio page!`);
    }
  };

  const handleApplyPreset = (preset: UniversalPresetItem) => {
    if (preset.category === "home") {
      if (preset.data) setStorageJSON(STORAGE_KEYS.homeWidgets, preset.data);
      else removeStorageKey(STORAGE_KEYS.homeWidgets);
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      window.dispatchEvent(new CustomEvent("markly-home-widgets-updated"));
      showStatus(`Applied Homepage layout: "${preset.name}"!`);
    } else if (preset.category === "folder") {
      if (preset.data) {
        const baseTabs = folderTabs && folderTabs.length > 0 ? folderTabs : availableTargetTabs;
        const safeBaseTabs =
          Array.isArray(baseTabs) && baseTabs.length > 0
            ? baseTabs
            : [{ id: "tab_default", label: "Overview", visuals: [] }];

        let nextTabs: FolderPresetTab[];
        let activeTargetId: string;

        if (folderApplyMode === "active_tab") {
          activeTargetId = activeTabId || safeBaseTabs[0]?.id || "tab_default";
          const presetVisuals = Array.isArray(preset.data)
            ? ((preset.data[0] as FolderPresetTab | undefined)?.visuals || [])
            : ((preset.data as { visuals?: FolderTabVisualItem[] }).visuals || []);
          nextTabs = safeBaseTabs.map((t) =>
            t.id === activeTargetId ? { ...t, visuals: presetVisuals } : t
          );
        } else {
          nextTabs = Array.isArray(preset.data)
            ? (preset.data as FolderPresetTab[])
            : [
                {
                  id: "tab_default",
                  label: "Overview",
                  visuals: (preset.data as { visuals?: FolderTabVisualItem[] }).visuals || [],
                },
              ];
          activeTargetId = nextTabs[0]?.id || "tab_default";
        }

        const effectiveId =
          (folderScope === "custom" && (selectedFolderIdState || currentFolderId)) || null;
        const targetFolderName =
          workspaceFolders.find((f) => f.id === effectiveId)?.name || folderName || "Folder";

        if (folderScope === "custom" && effectiveId) {
          setStorageJSON(STORAGE_KEYS.folderTabs(effectiveId), nextTabs);
          if (effectiveId === currentFolderId) onApplyFolderTabs?.(nextTabs, "custom", activeTargetId);
          showStatus(
            `Applied "${preset.name}" to ${
              folderApplyMode === "active_tab" ? "active tab" : "all tabs"
            } (${targetFolderName})!`
          );
        } else {
          setStorageJSON(STORAGE_KEYS.universalFolderTabs, nextTabs);
          onApplyFolderTabs?.(nextTabs, "universal", activeTargetId);
          showStatus(
            `Applied "${preset.name}" to Universal ${
              folderApplyMode === "active_tab" ? "active tab" : "all tabs"
            }!`
          );
        }
        window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: activeTargetId } }));
        window.dispatchEvent(new CustomEvent("markly-universal-tabs-updated", { detail: nextTabs }));
        window.dispatchEvent(
          new CustomEvent("markly-folder-tabs-updated", {
            detail: { folderId: effectiveId || currentFolderId, tabs: nextTabs, scope: folderScope },
          })
        );
        window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      } else {
        if (folderScope === "custom" && currentFolderId) removeStorageKey(STORAGE_KEYS.folderTabs(currentFolderId));
        else removeStorageKey(STORAGE_KEYS.universalFolderTabs);
        onApplyFolderTabs?.(DEFAULT_FOLDER_TABS_FALLBACK, folderScope, "tab_default");
        window.dispatchEvent(new CustomEvent("markly-folder-tab-switched", { detail: { tabId: "tab_default" } }));
        window.dispatchEvent(
          new CustomEvent("markly-universal-tabs-updated", { detail: DEFAULT_FOLDER_TABS_FALLBACK })
        );
        window.dispatchEvent(
          new CustomEvent("markly-folder-tabs-updated", {
            detail: { folderId: currentFolderId, tabs: DEFAULT_FOLDER_TABS_FALLBACK, scope: folderScope },
          })
        );
        window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        showStatus("Restored standard folder defaults!");
      }
    } else if (preset.category === "visuals") {
      const visualsData = (preset.data || {}) as {
        hiddenStudioUnits?: string[];
        studioColSpans?: Record<string, number>;
      };
      const hidden = visualsData.hiddenStudioUnits || [];
      setStorageJSON(STORAGE_KEYS.hiddenVisualStudioUnits, hidden);
      if (visualsData.studioColSpans) {
        Object.entries(visualsData.studioColSpans).forEach(([k, v]) => {
          setStorageString(STORAGE_KEYS.boxColSpan(k), String(v));
        });
      }
      window.dispatchEvent(
        new CustomEvent("markly-visuals-preset-applied", { detail: preset.data || { hiddenStudioUnits: hidden } })
      );
      window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      showStatus(`Applied Visuals studio setup: "${preset.name}"!`);
    } else if (preset.category === "search") {
      const searchData = (preset.data || {}) as { query?: string; snapshot?: unknown };
      const query = searchData.query || "";
      const snapshot = searchData.snapshot || preset.data;
      onRunSearch?.(query, snapshot);
      window.dispatchEvent(new CustomEvent("markly-execute-search", { detail: { query, snapshot, ...searchData } }));
      onOpenChange(false);
      showStatus(`Applied search preset: "${preset.name}"!`);
    } else if (preset.category === "box") {
      handleInsertBoxPreset(preset, boxTargetPlacement);
    }
  };

  const handleSetAsDefault = (preset: UniversalPresetItem) => {
    const updated = savedPresets.map((p) =>
      p.category === preset.category ? { ...p, isDefault: p.id === preset.id } : p
    );
    setSavedPresets(updated);
    setStorageJSON(STORAGE_KEYS.universalPresetsHub, updated);
    if (preset.category === "home" && preset.data) {
      setStorageJSON("markly_homepage_custom_default_layout", preset.data);
    } else if (preset.category === "folder" && preset.data) {
      setStorageJSON("markly_folder_custom_default_tabs", preset.data);
    }
    showStatus(`"${preset.name}" is now your default ${preset.category} layout!`);
  };

  const handleDeletePreset = (id: string, name: string) => {
    const updated = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(updated);
    setStorageJSON(STORAGE_KEYS.universalPresetsHub, updated);
    showStatus(`Deleted preset: "${name}".`);
  };

  return {
    activeTab,
    setActiveTab,
    newPresetName,
    setNewPresetName,
    newPresetDesc,
    setNewPresetDesc,
    statusMsg,
    editingPresetId,
    setEditingPresetId,
    editingPresetName,
    setEditingPresetName,
    editingPresetDesc,
    setEditingPresetDesc,
    folderScope,
    setFolderScope,
    folderSaveMode,
    setFolderSaveMode,
    folderApplyMode,
    setFolderApplyMode,
    targetFolderTabId,
    setTargetFolderTabId,
    searchQueryInput,
    setSearchQueryInput,
    sourceContextLabel,
    pendingPresetData,
    setPendingPresetData,
    workspaceFolders,
    selectedFolderIdState,
    setSelectedFolderIdState,
    boxTargetPlacement,
    setBoxTargetPlacement,
    saveModalOpen,
    setSaveModalOpen,
    savedPresets,
    availableTargetTabs,
    getBoxInsertLabel,
    handleSaveEditPreset,
    handleSaveCurrentAsPreset,
    handleInsertBoxPreset,
    handleApplyPreset,
    handleSetAsDefault,
    handleDeletePreset,
  };
}
