"use client";

import * as React from "react";
import { ResizableDialog, ModalFormatControls } from "@/components/ui/resizable-dialog";
import { DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { SlidersHorizontal, Home, Folder, BarChart3, Search, CheckCircle2, Box, Save } from "lucide-react";
import {
  saveUniversalPreset,
  type FolderPresetTab,
  type PresetCategory,
  type UniversalPresetItem,
} from "./universal-preset-defaults";
import { PresetCard } from "./preset-card";
import { SavePresetDialog } from "./save-preset-dialog";
import { usePresetHub } from "./use-preset-hub";

export { saveUniversalPreset };
export type { PresetCategory, UniversalPresetItem };

export interface UniversalPresetHubProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeCategory?: PresetCategory;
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

export function UniversalPresetHub({
  open,
  onOpenChange,
  activeCategory: initialCategory = "home",
  currentFolderId,
  folderName,
  folderTabs,
  activeTabId,
  isFolderCustomScope,
  onApplyFolderTabs,
  onRunSearch,
}: UniversalPresetHubProps) {
  const hub = usePresetHub({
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
  });

  const currentTabPresets = hub.savedPresets.filter((p) => p.category === hub.activeTab);

  return (
    <>
      <ResizableDialog
        open={open}
        onOpenChange={onOpenChange}
        modalId="universal_preset_hub"
        defaultVerticalWidth={700}
        defaultHorizontalWidth={840}
        defaultVerticalHeight={620}
        defaultHorizontalHeight={600}
        minWidth={480}
        minHeight={440}
        contentClassName="p-0 overflow-hidden flex flex-col max-w-[96vw] max-h-[94vh]"
      >
        {({ format, toggleFormat, hasCustomSize, handleRestoreDefaults }) => (
          <>
            <DialogHeader className="p-4 sm:px-6 border-b border-border bg-secondary/30 flex-shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shadow-surface">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div>
                    <DialogTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <span>Universal Presets &amp; Layout Sets</span>
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-secondary border border-border text-muted-foreground">
                        {hub.savedPresets.length} presets
                      </span>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      Save, place, and restore layouts and individual boxes across Home, Folders, Visuals, and Search.
                    </DialogDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!hub.newPresetName) {
                        const label =
                          hub.activeTab === "home"
                            ? "Homepage"
                            : hub.activeTab === "folder"
                            ? "Folder Tabs"
                            : hub.activeTab === "box"
                            ? "Visual Box"
                            : hub.activeTab === "visuals"
                            ? "Studio"
                            : "Search";
                        hub.setNewPresetName(`My ${label} Preset`);
                      }
                      hub.setSaveModalOpen(true);
                    }}
                    className="h-7 px-2.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-surface"
                    title={`Save current ${hub.activeTab} configuration as a new preset`}
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Save Preset</span>
                  </button>

                  <ModalFormatControls
                    format={format}
                    onToggleFormat={toggleFormat}
                    hasCustomSize={hasCustomSize}
                    onRestoreDefaults={handleRestoreDefaults}
                  />
                  {hub.statusMsg && (
                    <span className="text-xs text-emerald-500 font-semibold flex items-center gap-1 mk-fade-in">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{hub.statusMsg}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 mt-4 p-1 bg-secondary/60 rounded-xl border border-border/60 overflow-x-auto mk-scroll">
                {(
                  [
                    { id: "home", label: "Homepage", icon: Home, iconClass: "text-primary" },
                    { id: "folder", label: "Folder Tabs", icon: Folder, iconClass: "text-emerald-500" },
                    { id: "box", label: "Saved Visual Boxes", icon: Box, iconClass: "text-primary" },
                    { id: "visuals", label: "Visual Studio", icon: BarChart3, iconClass: "text-purple-500" },
                    { id: "search", label: "Search", icon: Search, iconClass: "text-amber-500" },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => hub.setActiveTab(tab.id)}
                      className={`flex-1 py-1 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                        hub.activeTab === tab.id
                          ? "bg-card text-foreground shadow-surface border border-border"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className={`h-3.5 w-3.5 ${tab.iconClass}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </DialogHeader>

            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
              {hub.activeTab === "folder" && (
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-2.5 bg-secondary/40 rounded-xl border border-border text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      <Folder className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Scope:</span>
                    </span>
                    <div className="flex items-center gap-1 bg-background p-0.5 rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => hub.setFolderScope("universal")}
                        className={`px-2.5 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                          hub.folderScope === "universal"
                            ? "bg-primary text-primary-foreground shadow-surface"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Universal (All Folders)
                      </button>
                      <button
                        type="button"
                        onClick={() => hub.setFolderScope("custom")}
                        className={`px-2.5 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                          hub.folderScope === "custom"
                            ? "bg-primary text-primary-foreground shadow-surface"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Specific Folder
                      </button>
                    </div>

                    {hub.folderScope === "custom" && hub.workspaceFolders.length > 0 && (
                      <Select
                        value={hub.selectedFolderIdState}
                        onChange={(e) => hub.setSelectedFolderIdState(e.target.value)}
                        className="h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs font-medium cursor-pointer"
                      >
                        {hub.workspaceFolders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-foreground">Apply To:</span>
                    <div className="flex items-center gap-1 bg-background p-0.5 rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => hub.setFolderApplyMode("all_tabs")}
                        className={`px-2.5 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                          hub.folderApplyMode === "all_tabs"
                            ? "bg-primary text-primary-foreground shadow-surface"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        All Tabs
                      </button>
                      <button
                        type="button"
                        onClick={() => hub.setFolderApplyMode("active_tab")}
                        className={`px-2.5 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                          hub.folderApplyMode === "active_tab"
                            ? "bg-primary text-primary-foreground shadow-surface"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Active Tab Only
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {hub.activeTab === "box" && (
                <div className="flex flex-col justify-between gap-2 rounded-md border border-border bg-secondary/40 p-2.5 text-xs sm:flex-row sm:items-center">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Box className="h-3.5 w-3.5 text-primary" />
                    <span>Place Box Into:</span>
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Select
                      value={hub.boxTargetPlacement}
                      onChange={(e) => hub.setBoxTargetPlacement(e.target.value)}
                      className="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs font-medium cursor-pointer"
                    >
                      <option value="home">Dashboard Home</option>
                      <option value="universal_folders">Universal (All Folders)</option>
                      <option value="current_folder">Specific Folder</option>
                      <option value="visuals">Visuals Studio Page</option>
                    </Select>

                    {hub.boxTargetPlacement === "current_folder" && hub.workspaceFolders.length > 0 && (
                      <Select
                        value={hub.selectedFolderIdState}
                        onChange={(e) => hub.setSelectedFolderIdState(e.target.value)}
                        className="h-8 px-2 rounded-lg border border-border bg-background text-foreground text-xs font-medium cursor-pointer"
                      >
                        {hub.workspaceFolders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </Select>
                    )}

                    {(hub.boxTargetPlacement === "universal_folders" ||
                      hub.boxTargetPlacement === "current_folder") && (
                      <div className="flex items-center gap-1.5 bg-background px-2 py-1 rounded-lg border border-border">
                        <span className="text-2xs text-muted-foreground font-semibold">Tab:</span>
                        <Select
                          value={hub.targetFolderTabId}
                          onChange={(e) => hub.setTargetFolderTabId(e.target.value)}
                          className="h-6 px-1.5 rounded border border-border/60 bg-secondary/50 text-foreground text-xs cursor-pointer font-medium"
                        >
                          {hub.availableTargetTabs.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label || t.id}
                            </option>
                          ))}
                          <option value="__NEW_TAB__">+ Create New Tab with Box</option>
                        </Select>
                      </div>
                    )}

                    <span className="text-2xs text-muted-foreground font-mono">Click Insert on any box below</span>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="mk-eyebrow flex items-center gap-2">
                    <span>Available {hub.activeTab.toUpperCase()} Presets</span>
                    <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground font-normal">
                      {currentTabPresets.length}
                    </span>
                  </span>
                  <span>
                    {hub.activeTab === "box" ? "Place into any page or tab" : "Click Apply to switch configuration"}
                  </span>
                </div>

                {currentTabPresets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                    No presets found for this category yet. Save your current layout above!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {currentTabPresets.map((preset) => (
                      <PresetCard
                        key={preset.id}
                        preset={preset}
                        activeTab={hub.activeTab}
                        isEditing={hub.editingPresetId === preset.id}
                        editingName={hub.editingPresetName}
                        editingDesc={hub.editingPresetDesc}
                        boxInsertLabel={hub.getBoxInsertLabel()}
                        onEditingNameChange={hub.setEditingPresetName}
                        onEditingDescChange={hub.setEditingPresetDesc}
                        onSaveEdit={hub.handleSaveEditPreset}
                        onCancelEdit={() => {
                          hub.setEditingPresetId(null);
                          hub.setEditingPresetName("");
                          hub.setEditingPresetDesc("");
                        }}
                        onStartEdit={(item) => {
                          hub.setEditingPresetId(item.id);
                          hub.setEditingPresetName(item.name);
                          hub.setEditingPresetDesc(item.description || "");
                        }}
                        onApply={hub.handleApplyPreset}
                        onInsertBox={(item) => hub.handleInsertBoxPreset(item, hub.boxTargetPlacement)}
                        onSetDefault={hub.handleSetAsDefault}
                        onDelete={hub.handleDeletePreset}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </ResizableDialog>

      <SavePresetDialog
        open={hub.saveModalOpen}
        onOpenChange={hub.setSaveModalOpen}
        activeTab={hub.activeTab}
        newPresetName={hub.newPresetName}
        newPresetDesc={hub.newPresetDesc}
        sourceContextLabel={hub.sourceContextLabel}
        folderScope={hub.folderScope}
        folderSaveMode={hub.folderSaveMode}
        folderName={folderName}
        currentFolderId={currentFolderId}
        folderTabs={folderTabs}
        availableTargetTabs={hub.availableTargetTabs}
        pendingPresetData={hub.pendingPresetData}
        boxTargetPlacement={hub.boxTargetPlacement}
        targetFolderTabId={hub.targetFolderTabId}
        searchQueryInput={hub.searchQueryInput}
        onNewPresetNameChange={hub.setNewPresetName}
        onNewPresetDescChange={hub.setNewPresetDesc}
        onFolderScopeChange={hub.setFolderScope}
        onFolderSaveModeChange={hub.setFolderSaveMode}
        onPendingPresetDataChange={hub.setPendingPresetData}
        onBoxTargetPlacementChange={hub.setBoxTargetPlacement}
        onTargetFolderTabIdChange={hub.setTargetFolderTabId}
        onSearchQueryInputChange={hub.setSearchQueryInput}
        onSave={hub.handleSaveCurrentAsPreset}
      />
    </>
  );
}
