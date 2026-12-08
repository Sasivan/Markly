"use client";

import * as React from "react";
import {
  Activity,
  BarChart3,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe,
  Layers,
  LayoutGrid,
  MoreHorizontal,
  PanelTop,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Tag as TagIcon,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { UniversalPresetHub } from "@/components/presets/universal-preset-hub";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UniversalVisualBuilderModal } from "@/components/viz/universal-visual-builder-modal";
import { DashboardWidgetBox } from "@/components/home/dashboard-widget-box";
import { ObservablePlotStudioBox } from "@/components/viz/observable-plot-studio-box";
import { ClassicChartsStudioBox } from "@/components/viz/classic-charts-studio-box";
import { IntelligenceSystemsStudioBox } from "@/components/viz/intelligence-systems-studio-box";
import { SitesMatrixStudioBox } from "@/components/viz/sites-matrix-studio-box";
import { FolderTreeStudioBox } from "@/components/viz/folder-tree-studio-box";
import { STORAGE_KEYS, setStorageBoolean } from "@/lib/storage";
import type { HomeWidgetConfig } from "@/components/home/home-layout-defaults";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import {
  makeDefaultVisuals,
  normalizeVisual,
  persistTabs,
  type FolderFilter,
  type TabVisual,
  type VisualKind,
} from "./folder-visual-types";
import { useFolderVisuals } from "./use-folder-visuals";
import { FolderVisualCardBody } from "./folder-visual-card-body";

export { type FolderFilter, type TabVisual, type VisualKind };

interface FolderVisualAnalyticsProps {
  folderId: string;
  folderName: string;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  activeFilter: FolderFilter | null;
  onFilterChange: (filter: FolderFilter | null) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: ((bm: BookmarkWithDetails) => void) | ((id: string, title?: string) => void);
}

function getVisualIcon(kind?: VisualKind) {
  switch (kind) {
    case "tags":
      return <TagIcon className="h-4 w-4 text-pink-500" />;
    case "engagement":
      return <TrendingUp className="h-4 w-4 text-emerald-500" />;
    case "wall":
      return <LayoutGrid className="h-4 w-4 text-amber-500" />;
    case "graph":
      return <Layers className="h-4 w-4 text-primary" />;
    case "heatmap":
      return <Activity className="h-4 w-4 text-emerald-500" />;
    case "sites":
      return <Compass className="h-4 w-4 text-primary" />;
    case "plot":
      return <Activity className="h-4 w-4 text-cyan-500" />;
    default:
      return <BarChart3 className="h-4 w-4 text-primary" />;
  }
}

export function FolderVisualAnalytics({
  folderId,
  folderName,
  bookmarks,
  folders,
  activeFilter,
  onFilterChange,
  onOpenPreview,
  onEditBookmark,
  onToggleFavorite,
  onToggleArchive,
  onDeleteBookmark,
}: FolderVisualAnalyticsProps) {
  const s = useFolderVisuals({ folderId, bookmarks, folders, activeFilter, onFilterChange });

  return (
    <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden mb-4 mk-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-secondary/30 border-b border-border/60">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <BarChart3 className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold text-foreground truncate">{folderName} Visual Intelligence & Tabs</span>
          <span className="text-3xs font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-secondary border border-border/60 hidden sm:inline">
            {bookmarks.length} sites
          </span>

          <button
            type="button"
            onClick={s.toggleVisualScope}
            className={`h-6 px-2 rounded-md border flex items-center gap-1.5 cursor-pointer text-3xs font-mono transition-colors ${
              s.isCustomScope
                ? "bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20"
                : "bg-primary/10 border-primary/30 text-primary hover:bg-primary/20 font-semibold"
            }`}
            title={
              s.isCustomScope
                ? "Folder Custom: Edits only affect this folder. Click to switch to Universal Synced mode."
                : "Universal (All Folders): Edits here automatically reflect across all folders and sites. Click to switch to Folder Custom."
            }
          >
            <Globe className="h-3 w-3" />
            <span className="hidden sm:inline">{s.isCustomScope ? "Custom (This Folder)" : "Universal (All Folders)"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {activeFilter && (
            <div className="flex items-center gap-1 bg-primary/15 text-primary border border-primary/30 px-2 py-0.5 rounded-full text-2xs font-mono">
              <span className="capitalize">{activeFilter.type}:</span>
              <span className="font-semibold">{activeFilter.value}</span>
              <button
                type="button"
                onClick={() => onFilterChange(null)}
                className="hover:bg-primary/20 rounded-full p-0.5 cursor-pointer ml-0.5"
                title="Clear filter"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => s.handleOpenUniversalBuilder()}
            className="h-7 px-2.5 text-xs gap-1 cursor-pointer bg-primary/10 hover:bg-primary/20 text-primary border-primary/30"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="font-medium">Add Visual</span>
          </Button>

          <button
            type="button"
            onClick={s.handleAddTab}
            aria-label="Add a new visual tab"
            className="h-7 w-7 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors border border-border/60"
            title="Add a new visual tab"
          >
            <PanelTop className="h-3.5 w-3.5" />
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => s.setPresetHubOpen(true)}
            className="h-7 px-2 text-xs gap-1 cursor-pointer hover:bg-secondary text-foreground border-border"
            title="Manage and switch between folder tab presets"
          >
            <SlidersHorizontal className="h-3 w-3 text-primary" />
            <span className="font-medium hidden sm:inline">Presets</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild title="Folder Tab Options (Defaults, Presets, Reset)">
              <button
                type="button"
                className="h-7 w-7 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors border border-border/60"
                aria-label="Folder Tab Options"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" sideOffset={6} className="w-56">
              <DropdownMenuItem onClick={s.handleSetCustomDefaultTabs}>
                <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                <span>Set as Custom Default Tabs</span>
              </DropdownMenuItem>
              {s.hasCustomDefaultTabs && (
                <DropdownMenuItem onClick={s.handleResetToCustomDefaultTabs} className="text-primary">
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset to Custom Default</span>
                </DropdownMenuItem>
              )}
              {s.hasCustomDefaultTabs && (
                <DropdownMenuItem variant="destructive" onClick={s.handleClearCustomDefaultTabs}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Custom Default</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={s.handleResetToStandardDefaults}>
                <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Reset to Standard Defaults</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  const curr = s.tabs.find((t) => t.id === s.activeTabId) || s.tabs[0];
                  window.dispatchEvent(
                    new CustomEvent("markly-open-save-preset-dialog", {
                      detail: {
                        name: `${folderName} - ${curr?.label || "Tabs"}`,
                        category: "folder",
                        sourceLocation: `Folder '${folderName}' > Tab '${curr?.label || "Overview"}'`,
                        data: s.tabs,
                      },
                    })
                  );
                }}
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-amber-500" />
                <span>Save Tabs as Preset...</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => s.setPresetHubOpen(true)} className="text-primary">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Open Presets &amp; Layout Hub</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {s.customDefaultSavedToast && (
            <span className="text-3xs text-emerald-500 font-mono font-semibold flex items-center gap-1 mk-fade-in bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
              <Check className="h-2.5 w-2.5" />
              <span>Tabs Default Saved</span>
            </span>
          )}

          <button
            type="button"
            onClick={s.toggleExpanded}
            className="h-7 w-7 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
            title={s.isExpanded ? "Collapse Analytics" : "Expand Analytics"}
          >
            {s.isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {s.isExpanded && s.tabs.length > 0 && (
        <div className="flex items-center gap-0.5 px-3 pt-2 border-b border-border/40 overflow-x-auto bg-card">
          {s.tabs.map((tab) => (
            <div key={tab.id} className="flex items-center group/tab shrink-0">
              {s.renamingTabId === tab.id ? (
                <input
                  autoFocus
                  value={s.renameValue}
                  onChange={(e) => s.setRenameValue(e.target.value)}
                  onBlur={s.commitRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") s.commitRename();
                    if (e.key === "Escape") s.setRenamingTabId(null);
                  }}
                  className="text-xs px-2 py-1 rounded border border-primary bg-background text-foreground w-24 outline-none mb-1"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => s.setActiveTabId(tab.id)}
                  onDoubleClick={() => s.startRename(tab)}
                  className={`text-xs px-3 py-1.5 rounded-t-md font-medium cursor-pointer transition-colors border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
                    s.activeTabId === tab.id
                      ? "border-primary text-foreground bg-secondary/60"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/40"
                  }`}
                  title="Double-click to rename"
                >
                  <span>{tab.label}</span>
                  <span className="text-3xs font-mono text-muted-foreground">({tab.visuals.length})</span>
                </button>
              )}
              {s.tabs.length > 1 && (
                <button
                  type="button"
                  onClick={() => s.handleDeleteTab(tab.id)}
                  className="ml-0.5 opacity-0 group-hover/tab:opacity-100 h-4 w-4 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex items-center justify-center cursor-pointer transition-opacity mb-1"
                  title="Delete this tab"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={s.handleAddTab}
            className="ml-1 text-2xs text-muted-foreground hover:text-foreground px-2 py-1 rounded cursor-pointer hover:bg-secondary transition-colors shrink-0 mb-1"
            title="Add tab"
          >
            + Tab
          </button>
        </div>
      )}

      {s.isExpanded && s.activeTab && (
        <div className="p-3.5 bg-card">
          {s.activeTab.visuals.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground space-y-3">
              <BarChart3 className="h-8 w-8 text-muted-foreground/20 mx-auto" />
              <p>No visuals in &ldquo;{s.activeTab.label}&rdquo; yet.</p>
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => s.setTabVisuals(s.activeTab.id, makeDefaultVisuals(folderId))}
                  className="text-xs cursor-pointer"
                >
                  Restore Default Charts
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => s.handleOpenUniversalBuilder()}
                  className="text-xs cursor-pointer gap-1"
                >
                  <Plus className="h-3 w-3" />
                  Add Visual
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              {s.activeTab.visuals.map((viz) => {
                const vId = String(viz.id || "");
                const vKind = String(viz.kind || "");
                const vTitle = String(viz.title || "");

                const studioProps = {
                  id: viz.id,
                  bookmarks,
                  folders,
                  initialColSpan: viz.colSpan || 12,
                  rowSpan: viz.rowSpan || 2,
                  onColSpanChange: (span: 2 | 3 | 4 | 6 | 8 | 9 | 12) => s.handleVisualColSpanChange(viz.id, span),
                  onDeleteWidget: () => s.handleDeleteVisual(viz.id),
                  onPinHome: s.handlePinStudioToHome,
                  onAddToFolder: s.handlePinStudioToFolder,
                };

                if (vId === "studio_observable_plot" || vKind === "plot_studio" || vId.includes("observable_plot") || vTitle.includes("Observable Plot")) {
                  return <ObservablePlotStudioBox key={viz.id} {...studioProps} />;
                }
                if (vId === "studio_classic_charts" || vKind === "chart_studio" || vId.includes("classic_charts") || vTitle.includes("Classic Charts")) {
                  return <ClassicChartsStudioBox key={viz.id} {...studioProps} />;
                }
                if (vId === "studio_intel_systems" || vKind === "intel_studio" || vId.includes("intel_systems") || vId.includes("intel_suite") || vTitle.includes("Intelligence Systems")) {
                  return <IntelligenceSystemsStudioBox key={viz.id} {...studioProps} />;
                }
                if (vId === "studio_sites_matrix" || vKind === "sites_studio" || vId.includes("sites_matrix") || vTitle.includes("Sites Matrix")) {
                  return <SitesMatrixStudioBox key={viz.id} {...studioProps} />;
                }
                if (vId === "studio_folder_tree" || vKind === "tree_studio" || vKind === "tree" || vId.includes("folder_tree") || vTitle.includes("Folder Hierarchy") || vTitle.includes("Folder Tree")) {
                  return <FolderTreeStudioBox key={viz.id} {...studioProps} />;
                }

                const currentSpan = viz.colSpan || (viz.kind === "graph" || viz.kind === "wall" ? 12 : 6);
                const isSiteKind = viz.kind === "sites" || Boolean(viz.siteConfig);
                const sitesList = isSiteKind ? s.getSitesListForVisual(viz.siteConfig || viz.siteFilter) : [];
                const activeLimit = s.visualLimits[viz.id] ?? viz.siteConfig?.limit ?? "auto";
                const activeViewMode = s.visualViewModes[viz.id] ?? viz.siteConfig?.viewMode ?? "grid";

                const widgetConfig: HomeWidgetConfig = {
                  id: viz.id,
                  label: viz.title,
                  visible: true,
                  kind: "custom",
                  category: viz.kind,
                  colSpan: currentSpan,
                  rowSpan: viz.rowSpan,
                  siteConfig: viz.siteConfig,
                  plotConfig: viz.plotConfig,
                  chartConfig: viz.chartConfig,
                  intelConfig: viz.intelConfig,
                };

                return (
                  <DashboardWidgetBox
                    key={viz.id}
                    id={viz.id}
                    title={viz.title}
                    tabScope={s.isCustomScope ? "custom" : "universal"}
                    icon={getVisualIcon(viz.kind)}
                    initialColSpan={currentSpan}
                    onColSpanChange={(span) => s.handleVisualColSpanChange(viz.id, span)}
                    minHeight={viz.kind === "graph" ? 340 : 250}
                    badgeText={String(viz.kind || (isSiteKind ? "sites" : "chart")).toUpperCase()}
                    onEditWidget={() => s.handleOpenUniversalBuilder(viz)}
                    onDeleteWidget={() => s.handleDeleteVisual(viz.id)}
                    showItemLimitPicker={isSiteKind || viz.kind === "wall"}
                    itemLimit={activeLimit}
                    onItemLimitChange={(lim) => s.handleSetVisualLimit(viz.id, lim)}
                    viewMode={isSiteKind ? activeViewMode : undefined}
                    availableViews={isSiteKind ? ["cards", "grid", "list", "table", "compact"] : undefined}
                    onViewModeChange={isSiteKind ? (m) => s.handleSetVisualViewMode(viz.id, m) : undefined}
                    widgetConfig={widgetConfig}
                  >
                    <FolderVisualCardBody
                      viz={viz}
                      folderId={folderId}
                      bookmarks={bookmarks}
                      folders={folders}
                      activeFilter={activeFilter}
                      sitesList={sitesList}
                      activeLimit={activeLimit}
                      viewMode={activeViewMode}
                      tagData={s.tagData}
                      engagementData={s.engagementData}
                      selectedEngagementTier={s.selectedEngagementTier}
                      activeTierBookmarks={s.activeTierBookmarks}
                      onSetEngagementTier={s.setSelectedEngagementTier}
                      onSelectDomain={s.handleSelectDomain}
                      onSelectTag={s.handleSelectTag}
                      onFilterChange={onFilterChange}
                      onOpenPreview={onOpenPreview}
                      onEditBookmark={onEditBookmark}
                      onToggleFavorite={onToggleFavorite}
                      onToggleArchive={onToggleArchive}
                      onDeleteBookmark={onDeleteBookmark}
                    />
                  </DashboardWidgetBox>
                );
              })}
            </div>
          )}
        </div>
      )}

      <UniversalVisualBuilderModal
        open={s.universalModalOpen}
        onOpenChange={s.setUniversalModalOpen}
        initialConfig={s.editingUniversalConfig}
        bookmarks={bookmarks}
        folders={folders}
        onSave={s.handleSaveUniversalVisual}
        destinationName={folderName}
        destinationType={s.isCustomScope ? "folder" : "universal_folders"}
        currentFolderId={folderId}
      />

      <UniversalPresetHub
        open={s.presetHubOpen}
        onOpenChange={s.setPresetHubOpen}
        activeCategory="folder"
        currentFolderId={folderId}
        folderName={folderName}
        folderTabs={s.tabs}
        activeTabId={s.activeTabId}
        isFolderCustomScope={s.isCustomScope}
        onApplyFolderTabs={(newTabs, appliedScope, targetTabId) => {
          const normalizedTabs = newTabs.map((t) => ({
            id: t.id,
            label: t.label,
            visuals: (t.visuals || []).map((v) => normalizeVisual(v as unknown as Record<string, unknown>)),
          }));
          const isCustom = appliedScope ? appliedScope === "custom" : s.isCustomScope;
          if (appliedScope && isCustom !== s.isCustomScope) {
            s.setIsCustomScope(isCustom);
            setStorageBoolean(STORAGE_KEYS.folderVizIsCustom(folderId), isCustom);
          }
          s.setTabs(normalizedTabs);
          persistTabs(folderId, normalizedTabs, isCustom);
          if (targetTabId && normalizedTabs.some((t) => t.id === targetTabId)) {
            s.setActiveTabId(targetTabId);
          } else if (normalizedTabs.length > 0 && !normalizedTabs.some((t) => t.id === s.activeTabId)) {
            s.setActiveTabId(normalizedTabs[0].id);
          }
        }}
      />
    </div>
  );
}
