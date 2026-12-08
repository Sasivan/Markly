"use client";

import * as React from "react";
import { workspaceApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import { Download, RotateCcw, SlidersHorizontal, Table as TableIcon, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { BookmarkWithDetails } from "@/server/db/schema";
import { startGraphSimulation, type GraphCamera, type GraphEdge, type GraphNode } from "./graph-canvas-engine";
import { GraphControlsPanel } from "./graph-controls-panel";

export type { GraphEdge, GraphNode };

interface KnowledgeGraphProps {
  mode: "global" | "folder" | "domain";
  folderId?: string | null;
  folderName?: string;
  domain?: string | null;
  depth?: number;
  onlyFavorites?: boolean;
  onlyAlive?: boolean;
  excludeArchived?: boolean;
  showControls?: boolean;
  className?: string;
  onSelectBookmark?: (bm: BookmarkWithDetails) => void;
  onSelectFolder?: (folderId: string) => void;
  onSelectDomain?: (domain: string) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
}

export function KnowledgeGraph({
  mode,
  folderId,
  folderName,
  domain,
  depth: initialDepth = 2,
  onlyFavorites = false,
  onlyAlive = false,
  excludeArchived = true,
  showControls = true,
  className,
  onSelectFolder,
}: KnowledgeGraphProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const [loading, setLoading] = React.useState(true);
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [showDataTable, setShowDataTable] = React.useState(false);
  const [nodes, setNodes] = React.useState<GraphNode[]>([]);
  const [edges, setEdges] = React.useState<GraphEdge[]>([]);
  const [depth, setDepth] = React.useState(initialDepth);
  const [rightPanelOpen, setRightPanelOpen] = React.useState(showControls);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [visibleTypes, setVisibleTypes] = React.useState<Record<string, boolean>>({
    domain: mode !== "folder",
    folder: true,
    bookmark: true,
    tag: mode !== "folder",
  });
  const [nodeSpacing, setNodeSpacing] = React.useState(50);
  const [linkDistance, setLinkDistance] = React.useState(80);
  const [showLabels, setShowLabels] = React.useState(true);
  const [selectedFolderFilter, setSelectedFolderFilter] = React.useState<string>("all");
  const [nodeShape, setNodeShape] = React.useState<"circle" | "square" | "diamond" | "hexagon" | "by-type">("circle");
  const [colorScheme, setColorScheme] = React.useState<"default" | "folder" | "recency" | "status">("default");
  const [showOrphans, setShowOrphans] = React.useState(true);
  const [nodeScale, setNodeScale] = React.useState(1.0);
  const [selectedNode, setSelectedNode] = React.useState<GraphNode | null>(null);
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const cameraRef = React.useRef<GraphCamera>({ x: 0, y: 0, zoom: 1 });
  const hoveredNodeRef = React.useRef<GraphNode | null>(null);
  const draggedNodeRef = React.useRef<GraphNode | null>(null);
  const isPanningRef = React.useRef(false);
  const panStartRef = React.useRef({ x: 0, y: 0 });

  const fetchGraphData = React.useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await workspaceApi.graph({ mode, depth, folderId, domain });
      if (data.success && data.graph) {
        let rawNodes = (data.graph.nodes || []) as GraphNode[];
        let rawEdges = (data.graph.edges || []) as GraphEdge[];

        if (onlyFavorites || onlyAlive || excludeArchived) {
          const allowedIds = new Set<string>();
          const removedIds = new Set<string>();
          for (const n of rawNodes) {
            if (n.type === "bookmark") {
              const bm = n.data || {};
              const passFav = !onlyFavorites || Boolean(bm.isFavorite);
              const passAlive = !onlyAlive || bm.status === "alive";
              const passArchived = !excludeArchived || !bm.isArchived;
              if (passFav && passAlive && passArchived) allowedIds.add(n.id);
              else removedIds.add(n.id);
            }
          }
          if (removedIds.size > 0) {
            rawEdges = rawEdges.filter((e) => !removedIds.has(e.source) && !removedIds.has(e.target));
            const connectedNonBm = new Set<string>();
            for (const e of rawEdges) {
              connectedNonBm.add(e.source);
              connectedNonBm.add(e.target);
            }
            rawNodes = rawNodes.filter((n) => (n.type === "bookmark" ? allowedIds.has(n.id) : connectedNonBm.has(n.id)));
          }
        }

        const count = rawNodes.length || 1;
        setNodes(
          rawNodes.map((n, i) => {
            const angle = (i / count) * 2 * Math.PI;
            const radius = 100 + Math.random() * 200;
            return {
              ...n,
              x: Math.cos(angle) * radius,
              y: Math.sin(angle) * radius,
              vx: (Math.random() - 0.5) * 0.4,
              vy: (Math.random() - 0.5) * 0.4,
            };
          })
        );
        setEdges(rawEdges);
      }
      } catch (err) {
      clientLog.error("Failed to load knowledge graph data", err);
      setFetchError(err instanceof Error ? err.message : "Unable to load graph data.");
    } finally {
      setLoading(false);
    }
  }, [mode, folderId, domain, depth, onlyFavorites, onlyAlive, excludeArchived]);

  React.useEffect(() => {
    fetchGraphData();
  }, [fetchGraphData]);

  React.useEffect(() => {
    const handleSync = () => fetchGraphData();
    window.addEventListener("markly-recycle-bin-updated", handleSync);
    window.addEventListener("markly-workspace-updated", handleSync);
    return () => {
      window.removeEventListener("markly-recycle-bin-updated", handleSync);
      window.removeEventListener("markly-workspace-updated", handleSync);
    };
  }, [fetchGraphData]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startGraphSimulation(
      canvas,
      containerRef.current,
      {
        nodes,
        edges,
        visibleTypes,
        favoritesOnly,
        nodeSpacing,
        linkDistance,
        showLabels,
        selectedNodeId: selectedNode?.id ?? null,
        searchQuery,
        selectedFolderFilter,
        nodeShape,
        colorScheme,
        showOrphans,
        nodeScale,
      },
      { cameraRef, hoveredNodeRef, draggedNodeRef }
    );
  }, [
    nodes,
    edges,
    visibleTypes,
    favoritesOnly,
    nodeSpacing,
    linkDistance,
    showLabels,
    selectedNode,
    searchQuery,
    selectedFolderFilter,
    nodeShape,
    colorScheme,
    showOrphans,
    nodeScale,
  ]);

  const getCanvasMousePos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const cam = cameraRef.current;
    return {
      x: (e.clientX - rect.left - rect.width / 2) / cam.zoom - cam.x,
      y: (e.clientY - rect.top - rect.height / 2) / cam.zoom - cam.y,
    };
  };

  const findNodeAt = (pos: { x: number; y: number }): GraphNode | null => {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      if (!visibleTypes[node.type]) continue;
      const dx = (node.x || 0) - pos.x;
      const dy = (node.y || 0) - pos.y;
      if (dx * dx + dy * dy <= (node.size + 4) * (node.size + 4)) return node;
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const clickedNode = findNodeAt(getCanvasMousePos(e));
    if (clickedNode) {
      draggedNodeRef.current = clickedNode;
      setSelectedNode(clickedNode);
    } else {
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getCanvasMousePos(e);
    if (draggedNodeRef.current) {
      draggedNodeRef.current.x = pos.x;
      draggedNodeRef.current.y = pos.y;
      draggedNodeRef.current.vx = 0;
      draggedNodeRef.current.vy = 0;
      return;
    }
    if (isPanningRef.current) {
      cameraRef.current.x += (e.clientX - panStartRef.current.x) / cameraRef.current.zoom;
      cameraRef.current.y += (e.clientY - panStartRef.current.y) / cameraRef.current.zoom;
      panStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }
    hoveredNodeRef.current = findNodeAt(pos);
  };

  const handleMouseUp = () => {
    draggedNodeRef.current = null;
    isPanningRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    cameraRef.current.zoom = Math.min(3.5, Math.max(0.2, cameraRef.current.zoom * (e.deltaY < 0 ? 1.12 : 0.88)));
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const node = findNodeAt(getCanvasMousePos(e));
    if (node && node.type === "bookmark" && node.data?.url) window.open(node.data.url, "_blank");
    else if (node && node.type === "folder") onSelectFolder?.(node.data?.id || node.id.replace("fld_", ""));
  };

  const resetCamera = () => {
    cameraRef.current = { x: 0, y: 0, zoom: 1 };
  };

  const exportImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `markly-graph-${mode}-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const countsByType = React.useMemo(
    () => ({
      folder: nodes.filter((n) => n.type === "folder").length,
      bookmark: nodes.filter((n) => n.type === "bookmark").length,
      domain: nodes.filter((n) => n.type === "domain").length,
      tag: nodes.filter((n) => n.type === "tag").length,
    }),
    [nodes]
  );

  return (
    <div className={`relative flex flex-row w-full h-full min-h-0 flex-1 rounded-lg border border-border bg-card overflow-hidden ${className || ""}`}>
      <div ref={containerRef} className="relative flex-1 h-full w-full min-h-0 overflow-hidden bg-background">
        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/85 p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-44 w-full max-w-md rounded-xl" />
            <span className="text-xs font-mono text-muted-foreground">Building knowledge graph layout...</span>
          </div>
        )}

        {!loading && fetchError && (
          <div className="flex h-full w-full items-center justify-center p-6">
            <ErrorState
              title="Unable to load knowledge graph"
              description={fetchError}
              action={
                <Button type="button" size="sm" variant="outline" onClick={fetchGraphData} className="h-8 gap-1.5 text-xs">
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </Button>
              }
            />
          </div>
        )}

        {!loading && !fetchError && nodes.length === 0 && (
          <div className="flex h-full w-full items-center justify-center p-6">
            <EmptyState
              title="No graph nodes available"
              description="Add bookmarks, folders, or tags to visualize connections in this workspace."
              action={
                <Button type="button" size="sm" variant="outline" onClick={fetchGraphData} className="h-8 text-xs">
                  Refresh graph
                </Button>
              }
            />
          </div>
        )}

        <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs shadow-surface">
            <span className="font-semibold text-foreground capitalize">
              {mode === "global" ? "Global Knowledge Graph" : mode === "folder" ? `Folder Graph: ${folderName || "Selected Folder"}` : `Website Graph: ${domain}`}
            </span>
            <span className="text-xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded-sm">
              {nodes.length} nodes · {edges.length} edges
            </span>
          </div>
        </div>

        {showControls && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-card/95 p-1 rounded-md border border-border shadow-surface">
            <button
              type="button"
              onClick={() => {
                cameraRef.current.zoom = Math.min(3.5, cameraRef.current.zoom * 1.25);
              }}
              aria-label="Zoom in graph"
              title="Zoom In"
              className="h-7 w-7 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                cameraRef.current.zoom = Math.max(0.2, cameraRef.current.zoom * 0.8);
              }}
              aria-label="Zoom out graph"
              title="Zoom Out"
              className="h-7 w-7 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetCamera}
              aria-label="Reset graph camera"
              title="Reset View"
              className="h-7 w-7 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={exportImage}
              aria-label="Export graph as PNG"
              title="Export PNG"
              className="h-7 w-7 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowDataTable((prev) => !prev)}
              aria-label={showDataTable ? "Show interactive graph canvas" : "Show accessible node table"}
              aria-pressed={showDataTable}
              title={showDataTable ? "Show Graph" : "Data Table View"}
              className={`h-7 px-2 rounded-md flex items-center gap-1 text-xs font-medium cursor-pointer transition-colors ${
                showDataTable ? "bg-primary text-primary-foreground" : "hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <div className="w-px h-4 bg-border my-auto mx-0.5" />
            <button
              type="button"
              onClick={() => setRightPanelOpen(!rightPanelOpen)}
              aria-label={rightPanelOpen ? "Collapse graph settings panel" : "Open graph settings panel"}
              title={rightPanelOpen ? "Collapse Graph Panel" : "Open Graph Settings Panel"}
              className={`h-7 px-2 rounded-md flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${rightPanelOpen ? "bg-primary text-primary-foreground" : "hover:bg-secondary text-muted-foreground hover:text-foreground"
                }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        )}

        {showDataTable && !loading && !fetchError && nodes.length > 0 ? (
          <div className="h-full w-full overflow-auto pt-14 pb-12 px-4 mk-scroll">
            <table className="w-full text-left border-collapse text-xs">
              <caption className="sr-only">Knowledge graph nodes and edge summary</caption>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 font-medium">Label</th>
                  <th scope="col" className="py-2 px-3 font-medium">Type</th>
                  <th scope="col" className="py-2 pl-3 font-medium text-right">Connections</th>
                </tr>
              </thead>
              <tbody>
                {nodes.slice(0, 120).map((n) => {
                  const deg = edges.filter((e) => e.source === n.id || e.target === n.id).length;
                  return (
                    <tr key={n.id} className="border-b border-border/50 hover:bg-secondary/30">
                      <td className="py-2 pr-3 font-medium text-foreground">{n.label}</td>
                      <td className="py-2 px-3 font-mono text-2xs uppercase text-muted-foreground">{n.type}</td>
                      <td className="py-2 pl-3 font-mono text-right tabular-nums">{deg}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Interactive knowledge graph showing ${nodes.length} nodes and ${edges.length} connections`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
            onDoubleClick={handleDoubleClick}
            className="w-full h-full block cursor-grab active:cursor-grabbing"
          />
        )}

        <div className="absolute bottom-3 left-3 z-sticky flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-1.5 font-mono text-xs shadow-raised">
          <span className="flex items-center gap-1 text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--graph-folder)" }} />
            Folder
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--graph-tag)" }} />
            Site
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--graph-domain)" }} />
            Domain
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--graph-bookmark)" }} />
            Tag
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <span className="h-2 w-2 rounded-full border bg-transparent" style={{ borderColor: "var(--graph-favorite)" }} />
            Favorite
          </span>
        </div>
      </div>

      {showControls && rightPanelOpen && (
        <GraphControlsPanel
          mode={mode}
          nodes={nodes}
          countsByType={countsByType}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          visibleTypes={visibleTypes}
          setVisibleTypes={setVisibleTypes}
          favoritesOnly={favoritesOnly}
          setFavoritesOnly={setFavoritesOnly}
          showOrphans={showOrphans}
          setShowOrphans={setShowOrphans}
          selectedFolderFilter={selectedFolderFilter}
          setSelectedFolderFilter={setSelectedFolderFilter}
          colorScheme={colorScheme}
          setColorScheme={setColorScheme}
          nodeShape={nodeShape}
          setNodeShape={setNodeShape}
          nodeScale={nodeScale}
          setNodeScale={setNodeScale}
          depth={depth}
          setDepth={setDepth}
          nodeSpacing={nodeSpacing}
          setNodeSpacing={setNodeSpacing}
          linkDistance={linkDistance}
          setLinkDistance={setLinkDistance}
          showLabels={showLabels}
          setShowLabels={setShowLabels}
          selectedNode={selectedNode}
          setSelectedNode={setSelectedNode}
          copiedUrl={copiedUrl}
          onCopyUrl={(url) => {
            navigator.clipboard.writeText(url);
            setCopiedUrl(true);
            setTimeout(() => setCopiedUrl(false), 2000);
          }}
          onSelectFolder={onSelectFolder}
          onClose={() => setRightPanelOpen(false)}
          onExportImage={exportImage}
        />
      )}
    </div>
  );
}
