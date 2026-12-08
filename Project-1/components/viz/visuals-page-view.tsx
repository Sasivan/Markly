"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2, FolderPlus, Layers, Pin, Plus, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { UniversalPresetHub } from "@/components/presets/universal-preset-hub";
import { Button } from "@/components/ui/button";
import { PageActions, PageDescription, PageHeader, PageHeaderContent, PageTitle } from "@/components/ui/page-layout";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { DashboardWidgetBox } from "@/components/home/dashboard-widget-box";
import { UniversalVisualBuilderModal } from "./universal-visual-builder-modal";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { ObservablePlotStudioBox } from "./observable-plot-studio-box";
import { ClassicChartsStudioBox } from "./classic-charts-studio-box";
import { IntelligenceSystemsStudioBox } from "./intelligence-systems-studio-box";
import { SitesMatrixStudioBox } from "./sites-matrix-studio-box";
import { FolderTreeStudioBox } from "./folder-tree-studio-box";
import { VisualsCustomSection } from "./visuals-custom-section";
import { VisualsExportModal } from "./visuals-export-modal";
import { useVisualsPage } from "./use-visuals-page";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";

export interface VisualsPageViewProps {
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  onSelectDomain?: (domain: string) => void;
  onSelectTag?: (tag: string) => void;
  onSelectFolder?: (folderId: string | null) => void;
  onNavigateHome?: () => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
}

export function VisualsPageView({
  bookmarks,
  folders,
  onSelectDomain,
  onSelectTag,
  onSelectFolder,
  onNavigateHome,
  onOpenPreview,
}: VisualsPageViewProps) {
  const s = useVisualsPage({ bookmarks, folders });

  return (
    <div className="mk-fade-in space-y-5 pb-12">
      {s.exportSuccessMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-lg bg-foreground px-4 py-2.5 text-xs font-medium text-background shadow-overlay mk-fade-in">
          <CheckCircle2 className="h-4 w-4" />
          <span>{s.exportSuccessMsg}</span>
        </div>
      )}

      <PageHeader className="pb-5 lg:flex-row lg:items-end">
        <PageHeaderContent className="space-y-2">
          <div className="mk-eyebrow flex flex-wrap items-center gap-2">
            <Sparkles className="h-3 w-3" />
            <span>Visual studio</span>
            <span className="h-1 w-1 rounded-full bg-border-strong" aria-hidden="true" />
            <span className="font-mono text-2xs normal-case tracking-normal">
              Observable Plot · Recharts · knowledge graph
            </span>
          </div>
          <PageTitle>Visuals &amp; plot intelligence</PageTitle>
          <PageDescription>
            Build layered plots, tag clouds and engagement spectrums, then place them on the home page or a folder tab. Every chart is resizable.
          </PageDescription>
        </PageHeaderContent>

        <PageActions>
          {s.hiddenStudioUnits.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={s.handleRestoreStudioUnits}
              className="text-xs h-8 cursor-pointer gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Restore units ({s.hiddenStudioUnits.length})</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => s.setPresetHubOpen(true)}
            className="text-xs h-8 cursor-pointer gap-1.5 border-border hover:bg-secondary text-foreground"
            title="Manage and switch between visual presets"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            <span>Presets &amp; Layouts</span>
          </Button>
          {onNavigateHome && (
            <Button
              variant="outline"
              size="sm"
              onClick={onNavigateHome}
              className="text-xs h-8 cursor-pointer gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <span>Dashboard Home</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => {
              s.setEditingConfig(null);
              s.setBuilderOpen(true);
            }}
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 cursor-pointer gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ Add Visual</span>
          </Button>
        </PageActions>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 w-full items-start [grid-auto-flow:dense]">
        {!s.hiddenStudioUnits.includes("studio_observable_plot") && (
          <ObservablePlotStudioBox
            id="studio_observable_plot"
            bookmarks={bookmarks}
            folders={folders}
            initialColSpan={s.studioColSpans["studio_observable_plot"] || 12}
            onColSpanChange={(span) => s.handleStudioColSpanChange("studio_observable_plot", span)}
            onDeleteWidget={() => s.handleHideStudioUnit("studio_observable_plot")}
            onPinHome={s.handlePinAnyVisual}
            onAddToFolder={(v) => s.setExportTargetVisual(v)}
          />
        )}

        {!s.hiddenStudioUnits.includes("studio_classic_charts") && (
          <ClassicChartsStudioBox
            id="studio_classic_charts"
            bookmarks={bookmarks}
            folders={folders}
            initialColSpan={s.studioColSpans["studio_classic_charts"] || 12}
            onColSpanChange={(span) => s.handleStudioColSpanChange("studio_classic_charts", span)}
            onDeleteWidget={() => s.handleHideStudioUnit("studio_classic_charts")}
            onPinHome={s.handlePinAnyVisual}
            onAddToFolder={(v) => s.setExportTargetVisual(v)}
          />
        )}

        {!s.hiddenStudioUnits.includes("studio_intel_systems") && (
          <IntelligenceSystemsStudioBox
            id="studio_intel_systems"
            bookmarks={bookmarks}
            folders={folders}
            initialColSpan={s.studioColSpans["studio_intel_systems"] || 12}
            onColSpanChange={(span) => s.handleStudioColSpanChange("studio_intel_systems", span)}
            onDeleteWidget={() => s.handleHideStudioUnit("studio_intel_systems")}
            onPinHome={s.handlePinAnyVisual}
            onAddToFolder={(v) => s.setExportTargetVisual(v)}
          />
        )}

        {!s.hiddenStudioUnits.includes("studio_sites_matrix") && (
          <SitesMatrixStudioBox
            id="studio_sites_matrix"
            bookmarks={bookmarks}
            folders={folders}
            initialColSpan={s.studioColSpans["studio_sites_matrix"] || 12}
            onColSpanChange={(span) => s.handleStudioColSpanChange("studio_sites_matrix", span)}
            onDeleteWidget={() => s.handleHideStudioUnit("studio_sites_matrix")}
            onPinHome={s.handlePinAnyVisual}
            onAddToFolder={(v) => s.setExportTargetVisual(v)}
            onOpenPreview={onOpenPreview}
          />
        )}

        {!s.hiddenStudioUnits.includes("studio_folder_tree") && (
          <FolderTreeStudioBox
            id="studio_folder_tree"
            bookmarks={bookmarks}
            folders={folders}
            initialColSpan={s.studioColSpans["studio_folder_tree"] || 12}
            onColSpanChange={(span) => s.handleStudioColSpanChange("studio_folder_tree", span)}
            onDeleteWidget={() => s.handleHideStudioUnit("studio_folder_tree")}
            onPinHome={s.handlePinAnyVisual}
            onAddToFolder={(v) => s.setExportTargetVisual(v)}
          />
        )}

        {!s.hiddenStudioUnits.includes("studio_knowledge_graph") && (
          <DashboardWidgetBox
            id="studio_knowledge_graph"
            title="Knowledge Graph Master Allocation Studio"
            tabRef="T4"
            icon={<Layers className="h-4 w-4 text-primary" />}
            initialColSpan={s.studioColSpans["studio_knowledge_graph"] || 12}
            onColSpanChange={(span) => s.handleStudioColSpanChange("studio_knowledge_graph", span)}
            minHeight={420}
            badgeText="FORCE-DIRECTED"
            onDeleteWidget={() => s.handleHideStudioUnit("studio_knowledge_graph")}
            extraHeaderAction={
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => s.handlePinAnyVisual({ id: `graph_${Date.now()}`, title: "Interactive Knowledge Graph", kind: "graph" })}
                  className="text-xs h-7 px-2 cursor-pointer gap-1"
                >
                  <Pin className="h-3 w-3" />
                  <span>Pin Home</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => s.setExportTargetVisual({ id: `graph_${Date.now()}`, title: "Interactive Knowledge Graph", kind: "graph" })}
                  className="text-xs h-7 px-2 cursor-pointer gap-1 text-primary"
                >
                  <FolderPlus className="h-3 w-3" />
                  <span>+ Folder</span>
                </Button>
              </div>
            }
          >
            <div className="p-4 space-y-4 flex flex-col flex-1 h-full min-h-96">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-secondary/30 rounded-xl border border-border shrink-0">
                <div className="space-y-1">
                  <label className="mk-eyebrow block">Graph Scope</label>
                  <div className="flex items-center gap-1">
                    {(["global", "folder"] as const).map((modeOpt) => (
                      <button
                        key={modeOpt}
                        type="button"
                        onClick={() => s.setGraphMode(modeOpt)}
                        className={`flex-1 py-1 px-2 rounded-md text-xs font-medium border text-center cursor-pointer transition-colors ${
                          s.graphMode === modeOpt
                            ? "bg-primary text-primary-foreground border-primary font-bold shadow-surface"
                            : "bg-card hover:bg-secondary text-foreground border-border"
                        }`}
                      >
                        {modeOpt === "global" ? "Global Workspace" : "Folder Filtered"}
                      </button>
                    ))}
                  </div>
                </div>

                {s.graphMode === "folder" && (
                  <div className="space-y-1">
                    <label className="mk-eyebrow block">Target Folder</label>
                    <UniversalFolderSelect
                      folders={folders}
                      value={s.selectedGraphFolder}
                      onChange={(id) => s.setSelectedGraphFolder(id || "")}
                      allowRoot={false}
                      placeholder="Select a folder..."
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="visuals-graph-depth-range" className="mk-eyebrow block">Node Exploration Depth: {s.graphDepth}</label>
                  <input
                    id="visuals-graph-depth-range"
                    type="range"
                    min={1}
                    max={4}
                    value={s.graphDepth}
                    onChange={(e) => s.setGraphDepth(Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>
              </div>

              <div className="w-full flex-1 h-full min-h-0 flex flex-col rounded-xl overflow-hidden border border-border bg-card shadow-inner">
                <KnowledgeGraph
                  mode={s.graphMode}
                  folderId={s.graphMode === "folder" && s.selectedGraphFolder ? s.selectedGraphFolder : undefined}
                  depth={s.graphDepth}
                  showControls={true}
                  onSelectDomain={onSelectDomain}
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          </DashboardWidgetBox>
        )}
      </div>

      <VisualsCustomSection
        bookmarks={bookmarks}
        folders={folders}
        hiddenStudioUnits={s.hiddenStudioUnits}
        tagData={s.tagData}
        engagementData={s.engagementData}
        customWidgets={s.customWidgets}
        coreVisualsList={s.coreVisualsList}
        onHideStudioUnit={s.handleHideStudioUnit}
        onPinAnyVisual={s.handlePinAnyVisual}
        onOpenExportTarget={s.setExportTargetVisual}
        onDeleteWidget={s.handleDeleteWidget}
        onEditCustomWidget={(cfg) => {
          s.setEditingConfig(cfg);
          s.setBuilderOpen(true);
        }}
        onDeleteCoreVisual={s.handleDeleteCoreVisual}
        onRestoreCoreVisuals={s.handleRestoreCoreVisuals}
        onSelectDomain={onSelectDomain}
        onSelectTag={onSelectTag}
        onSelectFolder={onSelectFolder}
        onOpenPreview={onOpenPreview}
      />

      <VisualsExportModal
        exportTargetVisual={s.exportTargetVisual}
        onClose={() => s.setExportTargetVisual(null)}
        exportDestination={s.exportDestination}
        setExportDestination={s.setExportDestination}
        exportFolderId={s.exportFolderId}
        setExportFolderId={s.setExportFolderId}
        exportPageKey={s.exportPageKey}
        setExportPageKey={s.setExportPageKey}
        exportTabName={s.exportTabName}
        setExportTabName={s.setExportTabName}
        isNewTab={s.isNewTab}
        setIsNewTab={s.setIsNewTab}
        newTabInput={s.newTabInput}
        setNewTabInput={s.setNewTabInput}
        folders={folders}
        onConfirm={s.handleExecuteExport}
      />

      <UniversalVisualBuilderModal
        open={s.builderOpen}
        onOpenChange={(op) => {
          s.setBuilderOpen(op);
          if (!op) s.setEditingConfig(null);
        }}
        initialConfig={s.editingConfig}
        bookmarks={bookmarks}
        folders={folders}
        onSave={s.handleSaveUniversalVisual}
        destinationName="Visuals Studio Page"
        destinationType="visuals"
      />

      <UniversalPresetHub open={s.presetHubOpen} onOpenChange={s.setPresetHubOpen} activeCategory="visuals" />
    </div>
  );
}
