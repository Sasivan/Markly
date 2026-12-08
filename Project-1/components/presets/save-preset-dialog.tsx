"use client";

import * as React from "react";
import { ResizableDialog, ModalFormatControls } from "@/components/ui/resizable-dialog";
import { DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { BarChart3, Box, Folder, Home, Search, Sparkles } from "lucide-react";
import type { FolderPresetTab, PresetCategory } from "./universal-preset-defaults";

interface SavePresetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeTab: PresetCategory;
  newPresetName: string;
  newPresetDesc: string;
  sourceContextLabel: string | null;
  folderScope: "universal" | "custom";
  folderSaveMode: "all_tabs" | "active_tab";
  folderName?: string;
  currentFolderId?: string | null;
  folderTabs?: FolderPresetTab[];
  availableTargetTabs: FolderPresetTab[];
  pendingPresetData: Record<string, unknown> | FolderPresetTab[] | null;
  boxTargetPlacement: string;
  targetFolderTabId: string;
  searchQueryInput: string;
  onNewPresetNameChange: (val: string) => void;
  onNewPresetDescChange: (val: string) => void;
  onFolderScopeChange: (scope: "universal" | "custom") => void;
  onFolderSaveModeChange: (mode: "all_tabs" | "active_tab") => void;
  onPendingPresetDataChange: React.Dispatch<
    React.SetStateAction<Record<string, unknown> | FolderPresetTab[] | null>
  >;
  onBoxTargetPlacementChange: (val: string) => void;
  onTargetFolderTabIdChange: (val: string) => void;
  onSearchQueryInputChange: (val: string) => void;
  onSave: () => void;
}

export function SavePresetDialog({
  open,
  onOpenChange,
  activeTab,
  newPresetName,
  newPresetDesc,
  sourceContextLabel,
  folderScope,
  folderSaveMode,
  folderName,
  currentFolderId,
  folderTabs,
  availableTargetTabs,
  pendingPresetData,
  boxTargetPlacement,
  targetFolderTabId,
  searchQueryInput,
  onNewPresetNameChange,
  onNewPresetDescChange,
  onFolderScopeChange,
  onFolderSaveModeChange,
  onPendingPresetDataChange,
  onBoxTargetPlacementChange,
  onTargetFolderTabIdChange,
  onSearchQueryInputChange,
  onSave,
}: SavePresetDialogProps) {
  const pendingObj =
    pendingPresetData && !Array.isArray(pendingPresetData) ? pendingPresetData : undefined;

  return (
    <ResizableDialog
      open={open}
      onOpenChange={onOpenChange}
      modalId={`markly_save_preset_modal_${activeTab}`}
      defaultVerticalWidth={560}
      defaultHorizontalWidth={680}
      defaultVerticalHeight={460}
      defaultHorizontalHeight={440}
      minWidth={400}
      minHeight={340}
      contentClassName="p-0 overflow-hidden flex flex-col max-h-[92vh] z-60"
    >
      {({ format, toggleFormat, hasCustomSize, handleRestoreDefaults }) => (
        <>
          <DialogHeader className="p-4 sm:px-6 border-b border-border bg-secondary/30 flex-shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shadow-surface">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <DialogTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <span>
                      Save{" "}
                      {activeTab === "home"
                        ? "Homepage"
                        : activeTab === "folder"
                        ? "Folder Tabs"
                        : activeTab === "box"
                        ? "Visual Box"
                        : activeTab === "visuals"
                        ? "Visual Studio"
                        : "Search"}{" "}
                      Preset
                    </span>
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Configure contextual parameters and required fields for this {activeTab} preset.
                  </DialogDescription>
                </div>
              </div>

              <ModalFormatControls
                format={format}
                onToggleFormat={toggleFormat}
                hasCustomSize={hasCustomSize}
                onRestoreDefaults={handleRestoreDefaults}
              />
            </div>
          </DialogHeader>

          <div
            className={`p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 ${
              format === "horizontal" ? "grid grid-cols-2 gap-4 space-y-0" : ""
            }`}
          >
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Preset Name *</label>
                <Input
                  value={newPresetName}
                  onChange={(e) => onNewPresetNameChange(e.target.value)}
                  placeholder={`e.g. My ${activeTab} Setup`}
                  className="h-8 text-xs bg-background"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Description / Note (Optional)
                </label>
                <Input
                  value={newPresetDesc}
                  onChange={(e) => onNewPresetDescChange(e.target.value)}
                  placeholder="e.g. Optimized 6-box bento overview"
                  className="h-8 text-xs bg-background"
                />
              </div>

              {sourceContextLabel && (
                <div className="p-2 rounded-lg bg-primary/10 border border-primary/20 text-2xs font-mono text-primary flex items-center gap-1.5">
                  <span className="text-muted-foreground">Source:</span>
                  <span className="font-semibold truncate">{sourceContextLabel}</span>
                </div>
              )}
            </div>

            <div className="space-y-3.5">
              {activeTab === "home" && (
                <div className="p-3 rounded-xl border border-border bg-secondary/30 space-y-2 text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Home className="h-3.5 w-3.5 text-primary" />
                    <span>Homepage Layout Snapshot</span>
                  </span>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    Captures all active widgets on your dashboard home, including order, column spans (1/4, 1/3, 1/2, Full), row heights, and site limit filters.
                  </p>
                </div>
              )}

              {activeTab === "folder" && (
                <div className="p-3 rounded-xl border border-border bg-secondary/30 space-y-3 text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Folder className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Folder Tab Scope &amp; Target</span>
                  </span>

                  <div className="space-y-1.5">
                    <label className="text-2xs font-medium text-muted-foreground">Scope:</label>
                    <div className="flex items-center gap-1.5 bg-background p-1 rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => onFolderScopeChange("universal")}
                        className={`flex-1 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                          folderScope === "universal"
                            ? "bg-primary text-primary-foreground shadow-surface"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Universal (All Folders)
                      </button>
                      {currentFolderId && (
                        <button
                          type="button"
                          onClick={() => onFolderScopeChange("custom")}
                          className={`flex-1 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                            folderScope === "custom"
                              ? "bg-amber-500 text-white shadow-surface"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Custom: {folderName || "Current"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-2xs font-medium text-muted-foreground">Capture Mode:</label>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 cursor-pointer text-2xs text-foreground">
                        <input
                          type="radio"
                          name="modalFolderSaveMode"
                          checked={folderSaveMode === "all_tabs"}
                          onChange={() => onFolderSaveModeChange("all_tabs")}
                          className="h-3.5 w-3.5 text-primary accent-primary cursor-pointer"
                        />
                        <span>
                          All Tabs ({folderTabs?.length || (Array.isArray(pendingPresetData) ? pendingPresetData.length : 1)})
                        </span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-2xs text-foreground">
                        <input
                          type="radio"
                          name="modalFolderSaveMode"
                          checked={folderSaveMode === "active_tab"}
                          onChange={() => onFolderSaveModeChange("active_tab")}
                          className="h-3.5 w-3.5 text-primary accent-primary cursor-pointer"
                        />
                        <span>Active Tab Only</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "box" && (
                <div className="p-3 rounded-xl border border-border bg-secondary/30 space-y-3 text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Box className="h-3.5 w-3.5 text-primary" />
                    <span>Visual Studio Box Configuration &amp; Tab Placement</span>
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-2xs text-muted-foreground block mb-1">Target Studio:</label>
                      <Select
                        value={(pendingObj?.tabRef as string) || "T3"}
                        onChange={(e) => {
                          const nextTab = e.target.value as "T1" | "T2" | "T3" | "T4";
                          onPendingPresetDataChange((prev) => ({
                            ...(!Array.isArray(prev) && prev ? prev : {}),
                            tabRef: nextTab,
                            category:
                              nextTab === "T1"
                                ? "sites_studio"
                                : nextTab === "T2"
                                ? "plot_studio"
                                : nextTab === "T3"
                                ? "chart_studio"
                                : "intel_studio",
                          }));
                        }}
                        className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs"
                      >
                        <option value="T1">T1: Sites Reference Matrix</option>
                        <option value="T2">T2: ObservableHQ Plot</option>
                        <option value="T3">T3: Classic Charts Studio</option>
                        <option value="T4">T4: Intelligence Systems</option>
                      </Select>
                    </div>

                    <div>
                      <label className="text-2xs text-muted-foreground block mb-1">Default Width:</label>
                      <Select
                        value={Number(pendingObj?.colSpan) || 12}
                        onChange={(e) => {
                          const span = Number(e.target.value);
                          onPendingPresetDataChange((prev) => ({
                            ...(!Array.isArray(prev) && prev ? prev : {}),
                            colSpan: span,
                          }));
                        }}
                        className="w-full h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs"
                      >
                        <option value={12}>12 cols - Full width</option>
                        <option value={6}>6 cols - Half (50%)</option>
                        <option value={4}>4 cols - 1/3 width</option>
                        <option value={3}>3 cols - 1/4 width</option>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1 border-t border-border/50">
                    <label className="text-2xs text-muted-foreground block">Destination / Tab Placement:</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onBoxTargetPlacementChange("home")}
                        className={`py-1.5 px-2 rounded-md text-2xs font-medium border text-center cursor-pointer transition-colors ${
                          boxTargetPlacement === "home"
                            ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                            : "bg-background text-foreground border-border hover:bg-secondary"
                        }`}
                      >
                        Home
                      </button>
                      <button
                        type="button"
                        onClick={() => onBoxTargetPlacementChange("universal_folders")}
                        className={`py-1.5 px-2 rounded-md text-2xs font-medium border text-center cursor-pointer transition-colors ${
                          boxTargetPlacement === "universal_folders"
                            ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                            : "bg-background text-foreground border-border hover:bg-secondary"
                        }`}
                      >
                        Universal Tab
                      </button>
                      {currentFolderId && (
                        <button
                          type="button"
                          onClick={() => onBoxTargetPlacementChange("current_folder")}
                          className={`py-1.5 px-2 rounded-md text-2xs font-medium border text-center cursor-pointer transition-colors ${
                            boxTargetPlacement === "current_folder"
                              ? "bg-amber-500 text-white border-amber-500 font-semibold shadow-surface"
                              : "bg-background text-foreground border-border hover:bg-secondary"
                          }`}
                        >
                          Custom Tab
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onBoxTargetPlacementChange("visuals")}
                        className={`py-1.5 px-2 rounded-md text-2xs font-medium border text-center cursor-pointer transition-colors ${
                          boxTargetPlacement === "visuals"
                            ? "bg-primary text-primary-foreground border-primary font-semibold shadow-surface"
                            : "bg-background text-foreground border-border hover:bg-secondary"
                        }`}
                      >
                        Visuals
                      </button>
                    </div>

                    {(boxTargetPlacement === "universal_folders" ||
                      boxTargetPlacement === "current_folder") && (
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-2xs text-muted-foreground font-semibold">Target Tab:</span>
                        <Select
                          value={targetFolderTabId}
                          onChange={(e) => onTargetFolderTabIdChange(e.target.value)}
                          className="flex-1 h-7 px-2 rounded-md border border-border bg-background text-foreground text-xs cursor-pointer"
                        >
                          {availableTargetTabs.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label || t.id}
                            </option>
                          ))}
                          <option value="__NEW_TAB__">+ Create New Custom Tab</option>
                        </Select>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "visuals" && (
                <div className="p-3 rounded-xl border border-border bg-secondary/30 space-y-2 text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-purple-500" />
                    <span>Visual Studio Setup Capture</span>
                  </span>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    Captures your complete Visual Studio workspace, including hidden/visible studio units and custom column spans.
                  </p>
                </div>
              )}

              {activeTab === "search" && (
                <div className="p-3 rounded-xl border border-border bg-secondary/30 space-y-2 text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Search className="h-3.5 w-3.5 text-amber-500" />
                    <span>Search Query &amp; Parameters</span>
                  </span>
                  <div className="space-y-1">
                    <label className="text-2xs font-semibold text-foreground">Query String *</label>
                    <Input
                      type="text"
                      value={searchQueryInput}
                      onChange={(e) => onSearchQueryInputChange(e.target.value)}
                      placeholder="e.g. tag:reference is:favorite or github"
                      className="h-8 text-xs bg-background"
                    />
                    <span className="text-3xs text-muted-foreground font-mono">
                      Applying this search preset will execute search and open Results immediately.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 sm:px-6 border-t border-border bg-secondary/20 flex items-center justify-end gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-8 px-3 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={onSave}
              disabled={!newPresetName.trim() || (activeTab === "search" && !searchQueryInput.trim())}
              className="h-8 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-surface cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Save Preset</span>
            </Button>
          </div>
        </>
      )}
    </ResizableDialog>
  );
}
