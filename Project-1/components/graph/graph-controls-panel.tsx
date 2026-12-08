"use client";

import * as React from "react";
import { Check, Copy, Download, ExternalLink, Eye, EyeOff, Layers, Search, SlidersHorizontal, Sparkles, Star, X } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { GraphNode } from "./graph-canvas-engine";

export function GraphControlsPanel({
  mode,
  nodes,
  countsByType,
  searchQuery,
  setSearchQuery,
  visibleTypes,
  setVisibleTypes,
  favoritesOnly,
  setFavoritesOnly,
  showOrphans,
  setShowOrphans,
  selectedFolderFilter,
  setSelectedFolderFilter,
  colorScheme,
  setColorScheme,
  nodeShape,
  setNodeShape,
  nodeScale,
  setNodeScale,
  depth,
  setDepth,
  nodeSpacing,
  setNodeSpacing,
  linkDistance,
  setLinkDistance,
  showLabels,
  setShowLabels,
  selectedNode,
  setSelectedNode,
  copiedUrl,
  onCopyUrl,
  onSelectFolder,
  onClose,
  onExportImage,
}: {
  mode: "global" | "folder" | "domain";
  nodes: GraphNode[];
  countsByType: { folder: number; bookmark: number; domain: number; tag: number };
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  visibleTypes: Record<string, boolean>;
  setVisibleTypes: (v: Record<string, boolean>) => void;
  favoritesOnly: boolean;
  setFavoritesOnly: (v: boolean) => void;
  showOrphans: boolean;
  setShowOrphans: (v: boolean) => void;
  selectedFolderFilter: string;
  setSelectedFolderFilter: (v: string) => void;
  colorScheme: "default" | "folder" | "recency" | "status";
  setColorScheme: (v: "default" | "folder" | "recency" | "status") => void;
  nodeShape: "circle" | "square" | "diamond" | "hexagon" | "by-type";
  setNodeShape: (v: "circle" | "square" | "diamond" | "hexagon" | "by-type") => void;
  nodeScale: number;
  setNodeScale: (v: number) => void;
  depth: number;
  setDepth: (v: number) => void;
  nodeSpacing: number;
  setNodeSpacing: (v: number) => void;
  linkDistance: number;
  setLinkDistance: (v: number) => void;
  showLabels: boolean;
  setShowLabels: (v: boolean) => void;
  selectedNode: GraphNode | null;
  setSelectedNode: (n: GraphNode | null) => void;
  copiedUrl: boolean;
  onCopyUrl: (url: string) => void;
  onSelectFolder?: (folderId: string) => void;
  onClose: () => void;
  onExportImage: () => void;
}) {
  return (
    <div className="w-72 sm:w-80 h-full border-l border-border bg-card flex flex-col justify-between overflow-y-auto shrink-0 z-sticky text-xs">
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between border-b border-border/80 pb-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <span>Graph Settings &amp; Tools</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Collapse graph panel" className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors" title="Collapse Panel">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-mono text-muted-foreground">Find &amp; Highlight Nodes</div>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <input
              type="text"
              aria-label="Find and highlight graph nodes"
              placeholder="Type to search in graph..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-7 rounded-md border border-border bg-secondary text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            {searchQuery && (
              <button type="button" aria-label="Clear graph search" onClick={() => setSearchQuery("")} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-mono text-muted-foreground">Visible Node Filters</div>
          <div className="space-y-1.5">
            {[
              { key: "folder", label: "Folders", color: "var(--graph-folder)", count: countsByType.folder },
              { key: "bookmark", label: "Bookmarks & Sites", color: "var(--graph-tag)", count: countsByType.bookmark },
              { key: "domain", label: "Web Domains", color: "var(--graph-domain)", count: countsByType.domain },
              { key: "tag", label: "Tags", color: "var(--graph-bookmark)", count: countsByType.tag },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between p-1.5 rounded-md hover:bg-secondary cursor-pointer transition-colors">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(visibleTypes[item.key])}
                    onChange={(e) => setVisibleTypes({ ...visibleTypes, [item.key]: e.target.checked })}
                    className="rounded h-3.5 w-3.5"
                  />
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="font-medium text-foreground">{item.label}</span>
                </div>
                <span className="font-mono text-xs text-muted-foreground">{item.count}</span>
              </label>
            ))}

            <label className="flex items-center justify-between p-1.5 rounded-md hover:bg-secondary cursor-pointer transition-colors">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={favoritesOnly} onChange={(e) => setFavoritesOnly(e.target.checked)} className="rounded h-3.5 w-3.5" />
                <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                <span className="font-medium text-foreground">Favorites Only</span>
              </div>
            </label>

            <label className="flex items-center justify-between p-1.5 rounded-md hover:bg-secondary cursor-pointer transition-colors">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={showOrphans} onChange={(e) => setShowOrphans(e.target.checked)} className="rounded h-3.5 w-3.5" />
                <Sparkles className="h-3 w-3 text-primary" />
                <span className="font-medium text-foreground">Show Orphan Nodes</span>
              </div>
            </label>
          </div>

          <div className="space-y-1 pt-1">
            <label className="text-2xs font-medium text-muted-foreground">Filter to Folder:</label>
            <Select
              value={selectedFolderFilter}
              items={[
                { value: "all", label: "All Folders (Full Graph)" },
                ...nodes.filter((n) => n.type === "folder").map((f) => ({ value: f.id, label: f.label })),
              ]}
              onValueChange={(v) => v && setSelectedFolderFilter(v)}
            >
              <SelectTrigger size="sm" aria-label="Filter to folder" className="w-full h-7 text-xs bg-background cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  <SelectItem value="all">All Folders (Full Graph)</SelectItem>
                  {nodes
                    .filter((n) => n.type === "folder")
                    .map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.label}
                      </SelectItem>
                    ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-border/80">
          <div className="text-xs font-mono text-muted-foreground">Obsidian Node Styling</div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-muted-foreground text-2xs">
              <span>Color Scheme:</span>
              <span className="font-mono text-primary capitalize">{colorScheme}</span>
            </div>
            <Select
              value={colorScheme}
              items={[
                { value: "default", label: "Default Type Colors" },
                { value: "folder", label: "Inherit Folder Colors" },
                { value: "recency", label: "Activity / Recency Tiers" },
                { value: "status", label: "Link Health (Reachable vs Dead)" },
              ]}
              onValueChange={(v) => v && setColorScheme(v as "default" | "folder" | "recency" | "status")}
            >
              <SelectTrigger size="sm" aria-label="Color scheme" className="w-full h-7 text-xs bg-background cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  <SelectItem value="default">Default Type Colors</SelectItem>
                  <SelectItem value="folder">Inherit Folder Colors</SelectItem>
                  <SelectItem value="recency">Activity / Recency Tiers</SelectItem>
                  <SelectItem value="status">Link Health (Reachable vs Dead)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-muted-foreground text-2xs">
              <span>Node Shapes / Dots:</span>
              <span className="font-mono text-primary capitalize">{nodeShape}</span>
            </div>
            <Select
              value={nodeShape}
              items={[
                { value: "circle", label: "Circles (Classic Dots)" },
                { value: "square", label: "Rounded Squares" },
                { value: "diamond", label: "Obsidian Diamonds" },
                { value: "hexagon", label: "Tech Hexagons" },
                { value: "by-type", label: "Shape by Entity Type" },
              ]}
              onValueChange={(v) => v && setNodeShape(v as "circle" | "square" | "diamond" | "hexagon" | "by-type")}
            >
              <SelectTrigger size="sm" aria-label="Node shapes" className="w-full h-7 text-xs bg-background cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  <SelectItem value="circle">Circles (Classic Dots)</SelectItem>
                  <SelectItem value="square">Rounded Squares</SelectItem>
                  <SelectItem value="diamond">Obsidian Diamonds</SelectItem>
                  <SelectItem value="hexagon">Tech Hexagons</SelectItem>
                  <SelectItem value="by-type">Shape by Entity Type</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-muted-foreground text-2xs">
              <span>Dot Size Scale:</span>
              <span className="font-mono text-xs">{nodeScale.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              aria-label="Dot size scale"
              min="0.6"
              max="2.0"
              step="0.1"
              value={nodeScale}
              onChange={(e) => setNodeScale(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-muted rounded-md appearance-none cursor-pointer"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-border/80">
          <div className="text-xs font-mono text-muted-foreground">Graph Forces &amp; Display</div>
          {mode !== "global" && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground font-medium">Nesting Depth:</span>
              <div className="flex items-center gap-1 bg-muted p-0.5 rounded-md border border-border text-xs">
                {[1, 2, 3].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDepth(d)}
                    className={`px-2 py-0.5 rounded-sm cursor-pointer font-mono font-medium transition-colors ${
                      depth === d ? "bg-primary text-primary-foreground shadow-surface" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Node Spacing (Force):</span>
              <span className="font-mono text-xs">{nodeSpacing}</span>
            </div>
            <input
              type="range"
              aria-label="Node spacing force"
              min="20"
              max="100"
              value={nodeSpacing}
              onChange={(e) => setNodeSpacing(parseInt(e.target.value, 10))}
              className="w-full h-1.5 bg-muted rounded-md appearance-none cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Link Distance:</span>
              <span className="font-mono text-xs">{linkDistance}px</span>
            </div>
            <input
              type="range"
              aria-label="Link distance"
              min="40"
              max="160"
              value={linkDistance}
              onChange={(e) => setLinkDistance(parseInt(e.target.value, 10))}
              className="w-full h-1.5 bg-muted rounded-md appearance-none cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-muted-foreground font-medium">Always Show Labels:</span>
            <button
              type="button"
              onClick={() => setShowLabels(!showLabels)}
              className={`h-6 px-2.5 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                showLabels ? "bg-primary/10 text-primary border border-primary/20" : "bg-muted text-muted-foreground"
              }`}
            >
              {showLabels ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>{showLabels ? "On" : "Off"}</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-border/80 space-y-2">
          <div className="text-xs font-mono text-muted-foreground">
            {selectedNode ? "Selected Node Inspector" : "Graph Intelligence"}
          </div>

          {selectedNode ? (
            <div className="rounded-md border border-border bg-card p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 truncate">
                  <span className="text-xs font-mono text-primary">{selectedNode.type}</span>
                  <h4 className="font-semibold text-foreground line-clamp-2">{selectedNode.label}</h4>
                </div>
                <button type="button" onClick={() => setSelectedNode(null)} className="text-muted-foreground hover:text-foreground p-0.5">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {selectedNode.data?.url && (
                <a
                  href={selectedNode.data.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1 truncate"
                >
                  <span className="truncate">{selectedNode.data.url}</span>
                  <ExternalLink className="h-3 w-3 flex-shrink-0" />
                </a>
              )}

              {selectedNode.data?.visitCount !== undefined && (
                <div className="text-xs text-muted-foreground font-mono">Visits: {selectedNode.data.visitCount}</div>
              )}

              <div className="flex items-center gap-1.5 pt-2 border-t border-border">
                {selectedNode.data?.url && (
                  <>
                    <a
                      href={selectedNode.data.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground font-medium text-xs hover:bg-primary/90 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Open</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => selectedNode.data?.url && onCopyUrl(selectedNode.data.url)}
                      className="px-2.5 py-1 rounded-md border border-border text-foreground text-xs flex items-center gap-1 hover:bg-secondary cursor-pointer transition-colors"
                    >
                      {copiedUrl ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedUrl ? "Copied" : "Copy"}</span>
                    </button>
                  </>
                )}
                {selectedNode.type === "folder" && (
                  <button
                    type="button"
                    onClick={() => onSelectFolder?.(selectedNode.data?.id || selectedNode.id.replace("fld_", ""))}
                    className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground font-medium text-xs hover:bg-primary/90 cursor-pointer transition-colors"
                  >
                    Open Folder
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-border bg-card p-3 space-y-1.5 text-muted-foreground">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Layers className="h-3.5 w-3.5" />
                <span>Interactive Force Network</span>
              </div>
              <p className="text-xs">
                Click any node to inspect details, or drag nodes to reposition. Double-click any bookmark node to launch its website directly.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="p-3 border-t border-border/60 bg-card flex items-center justify-between text-xs font-mono text-muted-foreground">
        <span>Obsidian Canvas Engine</span>
        <button type="button" onClick={onExportImage} className="hover:text-foreground flex items-center gap-1 font-medium cursor-pointer transition-colors">
          <Download className="h-3 w-3" />
          <span>Snapshot</span>
        </button>
      </div>
    </div>
  );
}
