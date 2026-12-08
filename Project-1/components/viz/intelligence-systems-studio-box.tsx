"use client";

import * as React from "react";
import { BookmarkPlus, Check, FolderPlus, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { DashboardWidgetBox } from "@/components/home/dashboard-widget-box";
import { UniversalColorPicker } from "@/components/ui/universal-color-picker";
import { UniversalIconPicker } from "@/components/ui/universal-icon-picker";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STUDIO_ACCENTS } from "@/lib/theme/palettes";
import { IntelStudioPreview } from "./intel-studio-preview";
import { addStudioVisualToFolder, pinStudioVisualToHome } from "./studio-destination-helpers";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { WidgetColSpan } from "@/components/home/home-layout-modal";
import type { UniversalVisualConfig } from "./builder-types";

export type IntelVariationType = "graph" | "tree" | "tags" | "heatmap" | "wall" | "domains" | "health";

export const INTEL_VARIATIONS: Array<{
  type: IntelVariationType;
  label: string;
  category: "Graphs" | "Tags" | "Activity" | "Walls" | "Health";
  desc: string;
}> = [
  { type: "graph", label: "Knowledge Graph", category: "Graphs", desc: "Force-directed physics link graph" },
  { type: "tree", label: "2D Tree Hierarchy", category: "Graphs", desc: "Dendritic node hierarchy structure" },
  { type: "tags", label: "Tag Frequency Cloud", category: "Tags", desc: "Interactive weighted tag matrix" },
  { type: "heatmap", label: "365-Day Activity Heatmap", category: "Activity", desc: "GitHub-style year activity grid" },
  { type: "wall", label: "Visual Bento Wall", category: "Walls", desc: "High-density bookmark matrix wall" },
  { type: "domains", label: "Domain Ecosystems", category: "Graphs", desc: "Host clustering and domain network" },
  { type: "health", label: "Link Health Auditor", category: "Health", desc: "Active vs dead link health status" },
];

export interface IntelligenceSystemsStudioBoxProps {
  id?: string;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  initialColSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  onColSpanChange?: (span: WidgetColSpan) => void;
  onRowSpanChange?: (span: 1 | 2) => void;
  onDeleteWidget?: () => void;
  onPinHome?: (visual: {
    id: string;
    title: string;
    kind: IntelVariationType;
    intelConfig?: UniversalVisualConfig["intelConfig"];
  }) => void;
  onAddToFolder?: (visual: {
    id: string;
    title: string;
    kind: IntelVariationType;
    intelConfig?: UniversalVisualConfig["intelConfig"];
  }) => void;
}

export function IntelligenceSystemsStudioBox({
  id = "studio_intel_systems",
  bookmarks,
  folders,
  initialColSpan = 12,
  rowSpan = 2,
  onColSpanChange,
  onRowSpanChange,
  onDeleteWidget,
  onPinHome,
}: IntelligenceSystemsStudioBoxProps) {
  const [activeCategory, setActiveCategory] = React.useState<"All" | "Graphs" | "Tags" | "Activity" | "Walls" | "Health">("All");
  const [intelType, setIntelType] = React.useState<IntelVariationType>("graph");
  const [scope, setScope] = React.useState<"all" | "favorites" | "recent">("all");
  const [graphDepth, setGraphDepth] = React.useState<number>(2);
  const [tagSort, setTagSort] = React.useState<"count" | "alpha">("count");
  const [wallDensity, setWallDensity] = React.useState<"compact" | "standard" | "cozy">("standard");
  const [selectedFolderFilter, setSelectedFolderFilter] = React.useState<string>("all");
  const [onlyAlive, setOnlyAlive] = React.useState<boolean>(false);
  const [accentColor, setAccentColor] = React.useState<string>(STUDIO_ACCENTS.intelSystems);
  const [icon, setIcon] = React.useState<string>("layers");
  const [savedPresetMsg, setSavedPresetMsg] = React.useState<string | null>(null);
  const [folderModalOpen, setFolderModalOpen] = React.useState(false);
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(null);

  const filteredVariations = React.useMemo(() => {
    if (activeCategory === "All") return INTEL_VARIATIONS;
    return INTEL_VARIATIONS.filter((v) => v.category === activeCategory);
  }, [activeCategory]);

  const activeMeta = React.useMemo(
    () => INTEL_VARIATIONS.find((v) => v.type === intelType) || INTEL_VARIATIONS[0],
    [intelType]
  );

  const filteredBookmarks = React.useMemo(() => {
    let list = bookmarks;
    if (scope === "favorites") list = list.filter((b) => b.isFavorite);
    if (scope === "recent") list = [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 50);
    if (selectedFolderFilter !== "all") list = list.filter((b) => b.folderId === selectedFolderFilter);
    if (onlyAlive) list = list.filter((b) => (b.status || "alive") === "alive");
    return list;
  }, [bookmarks, scope, selectedFolderFilter, onlyAlive]);

  const computedTags = React.useMemo(() => {
    const counts = new Map<string, number>();
    filteredBookmarks.forEach((b) => {
      (b.tags || []).forEach((t) => {
        const name = typeof t === "string" ? t : t.name;
        counts.set(name, (counts.get(name) || 0) + 1);
      });
    });
    const list = Array.from(counts.entries())
      .filter(([, cnt]) => cnt >= 1)
      .map(([name, count]) => ({ name, count }));
    if (tagSort === "count") list.sort((a, b) => b.count - a.count);
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [filteredBookmarks, tagSort]);

  const computedDomains = React.useMemo(() => {
    const map = new Map<
      string,
      { domain: string; count: number; visits: number; iconUrl?: string | null; sampleSites: BookmarkWithDetails[] }
    >();
    filteredBookmarks.forEach((b) => {
      const d = b.domain || "unknown";
      const existing = map.get(d) || { domain: d, count: 0, visits: 0, iconUrl: b.iconUrl, sampleSites: [] };
      existing.count += 1;
      existing.visits += b.visitCount || 0;
      if (existing.sampleSites.length < 3) existing.sampleSites.push(b);
      map.set(d, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [filteredBookmarks]);

  const computedHealth = React.useMemo(() => {
    let alive = 0;
    let broken = 0;
    let unchecked = 0;
    filteredBookmarks.forEach((b) => {
      const s: string = b.status || "alive";
      if (s === "alive") alive++;
      else if (s === "dead" || s === "broken" || s === "error") broken++;
      else unchecked++;
    });
    const total = filteredBookmarks.length || 1;
    return {
      alive,
      broken,
      unchecked,
      total: filteredBookmarks.length,
      alivePct: Math.round((alive / total) * 100),
      brokenPct: Math.round((broken / total) * 100),
      uncheckedPct: Math.round((unchecked / total) * 100),
    };
  }, [filteredBookmarks]);

  const intelConfigPayload = React.useMemo(
    () => ({ type: intelType, scope, graphDepth }),
    [intelType, scope, graphDepth]
  );

  const handleSaveAsPreset = () => {
    window.dispatchEvent(
      new CustomEvent("markly-open-save-preset-dialog", {
        detail: {
          name: activeMeta.label,
          description: `T4 Intelligence Suite (${activeMeta.type}) - ${activeMeta.desc}`,
          category: "box",
          sourceLocation: "Intelligence Systems Studio (T4)",
          data: {
            id: `intel_${Date.now()}`,
            title: activeMeta.label,
            kind: intelType,
            category: "intel",
            intelConfig: intelConfigPayload,
            colSpan: 12,
            rowSpan: 2,
          },
        },
      })
    );
  };

  const handleExecutePinHome = () => {
    if (onPinHome) {
      onPinHome({
        id: `home_intel_${Date.now()}`,
        title: activeMeta.label,
        kind: intelType,
        intelConfig: intelConfigPayload,
      });
    } else {
      pinStudioVisualToHome({
        id: `custom:intel_${Date.now()}`,
        label: activeMeta.label,
        visible: true,
        kind: "custom",
        category: "intel",
        colSpan: 12,
        span: "2",
        rowSpan: 2,
        intelConfig: intelConfigPayload,
      });
    }
    setSavedPresetMsg("Pinned to dashboard home.");
    setTimeout(() => setSavedPresetMsg(null), 3000);
  };

  const handleConfirmAddToFolder = () => {
    if (!selectedFolderId) return;
    addStudioVisualToFolder(selectedFolderId, {
      id: `folder_intel_${Date.now()}`,
      title: activeMeta.label,
      kind: intelType,
      colSpan: 12,
      rowSpan: 2,
      intelConfig: intelConfigPayload,
    });
    setFolderModalOpen(false);
    setSavedPresetMsg(`Added to ${folders.find((f) => f.id === selectedFolderId)?.name || "Folder"}!`);
    setTimeout(() => setSavedPresetMsg(null), 3000);
  };

  return (
    <DashboardWidgetBox
      id={id}
      tabRef="T4"
      title="Intelligence Systems Studio (7 Variations)"
      icon={<FolderIconRenderer icon={icon} color={accentColor} className="h-4 w-4" />}
      initialColSpan={initialColSpan}
      rowSpan={rowSpan}
      onColSpanChange={onColSpanChange}
      onRowSpanChange={onRowSpanChange}
      onDeleteWidget={onDeleteWidget}
      minHeight={620}
      badgeText="7 SYSTEMS"
      extraHeaderAction={
        <div className="flex items-center gap-1.5">
          {savedPresetMsg && (
            <span className="text-2xs text-emerald-500 font-semibold flex items-center gap-1 mk-fade-in">
              <Check className="h-3 w-3" />
              <span>{savedPresetMsg}</span>
            </span>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={handleSaveAsPreset}
            className="text-xs h-7 px-2 cursor-pointer gap-1 text-muted-foreground hover:text-foreground"
            title="Save current intelligence view as a preset"
          >
            <BookmarkPlus className="h-3 w-3 text-amber-500" />
            <span className="hidden sm:inline">Save Preset</span>
          </Button>
          {onPinHome && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleExecutePinHome}
              className="text-xs h-7 px-2 cursor-pointer gap-1 text-muted-foreground hover:text-foreground"
              title="Pin this intelligence system to Dashboard Home"
            >
              <Pin className="h-3 w-3 text-muted-foreground" />
              <span>Pin Home</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setFolderModalOpen(true)}
            className="text-xs h-7 px-2 cursor-pointer gap-1 text-muted-foreground hover:text-foreground"
            title="Put this system into any folder"
          >
            <FolderPlus className="h-3 w-3 text-muted-foreground" />
            <span>+ Folder</span>
          </Button>
        </div>
      }
    >
      <div className="p-3.5 space-y-3.5 select-none text-foreground min-w-0">
        <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2">
          <div className="flex items-center gap-1 overflow-x-auto mk-scroll">
            {(["All", "Graphs", "Tags", "Activity", "Walls", "Health"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  activeCategory === cat
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-3xs font-mono text-muted-foreground hidden sm:inline">
            {filteredVariations.length} types shown
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
          {filteredVariations.map((v) => {
            const isSel = intelType === v.type;
            return (
              <button
                key={v.type}
                type="button"
                onClick={() => setIntelType(v.type)}
                style={isSel ? { borderColor: accentColor, backgroundColor: `${accentColor}15` } : undefined}
                className={`p-2 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-1 ${
                  isSel ? "shadow-surface ring-1 ring-primary/40 font-semibold" : "border-border/60 bg-secondary/30 hover:bg-secondary hover:border-border"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-xs font-semibold truncate ${isSel ? "text-primary" : "text-foreground"}`}>{v.label}</span>
                  <span className="text-3xs font-mono text-muted-foreground/60">{v.category}</span>
                </div>
                <p className="text-3xs text-muted-foreground truncate leading-tight">{v.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 p-2.5 bg-secondary/30 rounded-xl border border-border text-xs">
          <div>
            <label className="mk-eyebrow block mb-1">Scope</label>
            <Select
              value={scope}
              aria-label="Intelligence system scope"
              onChange={(e) => setScope(e.target.value as "all" | "favorites" | "recent")}
              className="w-full h-7 px-2 rounded-lg border border-border bg-background text-xs cursor-pointer font-medium"
            >
              <option value="all">All Bookmarks</option>
              <option value="favorites">Starred Favorites</option>
              <option value="recent">Recently Added</option>
            </Select>
          </div>

          <div>
            <label className="mk-eyebrow block mb-1">Folder Scope</label>
            <UniversalFolderSelect
              folders={folders}
              value={selectedFolderFilter === "all" ? null : selectedFolderFilter}
              onChange={(fid) => setSelectedFolderFilter(fid || "all")}
              allowRoot={true}
              rootLabel="All Folders"
            />
          </div>

          {intelType === "graph" && (
            <div>
              <label className="mk-eyebrow block mb-1">Graph Depth</label>
              <Select
                value={graphDepth}
                aria-label="Graph depth"
                onChange={(e) => setGraphDepth(Number(e.target.value))}
                className="w-full h-7 px-2 rounded-lg border border-border bg-background text-xs cursor-pointer font-medium"
              >
                <option value={1}>1 - Direct Links Only</option>
                <option value={2}>2 - Standard Neighbors</option>
                <option value={3}>3 - Deep Exploration</option>
                <option value={4}>4 - Entire Ecosystem</option>
              </Select>
            </div>
          )}

          {intelType === "tags" && (
            <div>
              <label className="mk-eyebrow block mb-1">Tag Sort</label>
              <Select
                value={tagSort}
                aria-label="Tag sort order"
                onChange={(e) => setTagSort(e.target.value as "count" | "alpha")}
                className="w-full h-7 px-2 rounded-lg border border-border bg-background text-xs cursor-pointer font-medium"
              >
                <option value="count">Highest Count First</option>
                <option value="alpha">Alphabetical (A - Z)</option>
              </Select>
            </div>
          )}

          {intelType === "wall" && (
            <div>
              <label className="mk-eyebrow block mb-1">Wall Density</label>
              <Select
                value={wallDensity}
                aria-label="Wall density"
                onChange={(e) => setWallDensity(e.target.value as "compact" | "standard" | "cozy")}
                className="w-full h-7 px-2 rounded-lg border border-border bg-background text-xs cursor-pointer font-medium"
              >
                <option value="compact">Compact (Dense)</option>
                <option value="standard">Standard (Bento)</option>
                <option value="cozy">Cozy (Spacious)</option>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-3 pt-3 text-2xs">
            <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground">
              <input
                type="checkbox"
                checked={onlyAlive}
                onChange={(e) => setOnlyAlive(e.target.checked)}
                className="rounded border-border text-primary accent-primary h-3.5 w-3.5"
              />
              <span>Alive Only</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-1.5 col-span-2 sm:col-span-1 pt-1">
            <UniversalColorPicker color={accentColor} onChange={setAccentColor} compact={true} contextKey="studio_intel_color" />
            <UniversalIconPicker icon={icon} color={accentColor} onChange={setIcon} compact={true} contextKey="studio_intel_icon" />
          </div>
        </div>

        <div className="pt-2 border-t border-border/60">
          <div className="flex items-center justify-between pb-1.5 text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accentColor }} />
              Live Interactive System: {activeMeta.label}
            </span>
            <span className="text-3xs font-mono text-muted-foreground">{filteredBookmarks.length} sites evaluated</span>
          </div>

          <div
            className="w-full h-full min-h-96 flex-1 rounded-xl border border-border/80 bg-background/50 p-2 overflow-hidden flex flex-col items-center justify-center transition-colors"
            style={{ borderColor: `${accentColor}30` }}
          >
            <IntelStudioPreview
              intelType={intelType}
              selectedFolderFilter={selectedFolderFilter}
              graphDepth={graphDepth}
              wallDensity={wallDensity}
              accentColor={accentColor}
              filteredBookmarks={filteredBookmarks}
              folders={folders}
              computedTags={computedTags}
              computedDomains={computedDomains}
              computedHealth={computedHealth}
            />
          </div>
        </div>
      </div>

      <Dialog open={folderModalOpen} onOpenChange={setFolderModalOpen}>
        <DialogContent className="max-w-md p-5 bg-card border border-border shadow-overlay rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-foreground">Put Intelligence System Into Folder</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Select which folder page should display this {activeMeta.label} unit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="text-xs font-semibold text-foreground block">Target Folder</label>
            <UniversalFolderSelect
              folders={folders}
              value={selectedFolderId}
              onChange={setSelectedFolderId}
              allowRoot={false}
              placeholder="Choose destination folder..."
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button size="sm" variant="outline" onClick={() => setFolderModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={!selectedFolderId} onClick={handleConfirmAddToFolder} className="font-semibold">
              Add to Folder
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardWidgetBox>
  );
}
