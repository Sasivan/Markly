import { BRAND_COLORS, GRAPH_PALETTE } from "@/lib/theme/palettes";

export interface GraphNodeData {
  id?: string;
  url?: string;
  title?: string;
  color?: string;
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  status?: string;
  visitCount?: number;
  lastClickedAt?: number;
  lastVisitedAt?: number;
}

export interface GraphNode {
  id: string;
  label: string;
  type: "domain" | "folder" | "bookmark" | "tag";
  color: string;
  size: number;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  data?: GraphNodeData;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  color: string;
}

export interface GraphCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface GraphRenderSettings {
  nodes: GraphNode[];
  edges: GraphEdge[];
  visibleTypes: Record<string, boolean>;
  favoritesOnly: boolean;
  nodeSpacing: number;
  linkDistance: number;
  showLabels: boolean;
  selectedNodeId: string | null;
  searchQuery: string;
  selectedFolderFilter: string;
  nodeShape: "circle" | "square" | "diamond" | "hexagon" | "by-type";
  colorScheme: "default" | "folder" | "recency" | "status";
  showOrphans: boolean;
  nodeScale: number;
}

function drawShape(c: CanvasRenderingContext2D, shape: string, x: number, y: number, r: number) {
  c.beginPath();
  if (shape === "square") {
    c.rect(x - r, y - r, r * 2, r * 2);
  } else if (shape === "diamond") {
    c.moveTo(x, y - r * 1.25);
    c.lineTo(x + r * 1.25, y);
    c.lineTo(x, y + r * 1.25);
    c.lineTo(x - r * 1.25, y);
    c.closePath();
  } else if (shape === "hexagon") {
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      const hx = x + r * 1.15 * Math.cos(angle);
      const hy = y + r * 1.15 * Math.sin(angle);
      if (i === 0) c.moveTo(hx, hy);
      else c.lineTo(hx, hy);
    }
    c.closePath();
  } else {
    c.arc(x, y, r, 0, Math.PI * 2);
  }
}

export function startGraphSimulation(
  canvas: HTMLCanvasElement,
  container: HTMLDivElement | null,
  settings: GraphRenderSettings,
  refs: {
    cameraRef: React.MutableRefObject<GraphCamera>;
    hoveredNodeRef: React.MutableRefObject<GraphNode | null>;
    draggedNodeRef: React.MutableRefObject<GraphNode | null>;
  }
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let animId = 0;
  let isRunning = true;

  const resizeCanvas = () => {
    if (container && canvas) {
      const rect = container.getBoundingClientRect();
      if (rect.width > 20 && rect.height > 20) {
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
      }
    }
  };
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined" && container) {
    resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);
  }

  let activeNodes = settings.nodes.filter((n) => {
    if (!settings.visibleTypes[n.type]) return false;
    if (settings.favoritesOnly && n.type === "bookmark" && !n.data?.isFavorite) return false;
    if (settings.selectedFolderFilter !== "all") {
      if (n.type === "folder" && n.id !== settings.selectedFolderFilter) return false;
      if (n.type === "bookmark" && n.data?.folderId !== settings.selectedFolderFilter) return false;
    }
    return true;
  });

  const activeNodeIdSet = new Set(activeNodes.map((n) => n.id));
  let activeEdges = settings.edges.filter((e) => activeNodeIdSet.has(e.source) && activeNodeIdSet.has(e.target));

  if (!settings.showOrphans) {
    const degreeMap = new Map<string, number>();
    for (const e of activeEdges) {
      degreeMap.set(e.source, (degreeMap.get(e.source) || 0) + 1);
      degreeMap.set(e.target, (degreeMap.get(e.target) || 0) + 1);
    }
    activeNodes = activeNodes.filter((n) => (degreeMap.get(n.id) || 0) > 0);
    const remainingIds = new Set(activeNodes.map((n) => n.id));
    activeEdges = activeEdges.filter((e) => remainingIds.has(e.source) && remainingIds.has(e.target));
  }

  const nodeById = new Map<string, GraphNode>();
  for (const n of activeNodes) nodeById.set(n.id, n);

  const neighborMap = new Map<string, Set<string>>();
  for (const e of activeEdges) {
    if (!neighborMap.has(e.source)) neighborMap.set(e.source, new Set());
    if (!neighborMap.has(e.target)) neighborMap.set(e.target, new Set());
    neighborMap.get(e.source)!.add(e.target);
    neighborMap.get(e.target)!.add(e.source);
  }

  const render = () => {
    if (!isRunning) return;

    const repulsion = settings.nodeSpacing * 10;
    const springLength = settings.linkDistance;
    const springK = 0.04;
    const damping = 0.85;

    for (let i = 0; i < activeNodes.length; i++) {
      const n1 = activeNodes[i];
      if (n1 === refs.draggedNodeRef.current) continue;
      for (let j = i + 1; j < activeNodes.length; j++) {
        const n2 = activeNodes[j];
        const dx = (n2.x || 0) - (n1.x || 0);
        const dy = (n2.y || 0) - (n1.y || 0);
        const distSq = dx * dx + dy * dy || 1;
        const dist = Math.sqrt(distSq);
        if (dist < 360) {
          const force = repulsion / distSq;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          n1.vx = (n1.vx || 0) - fx;
          n1.vy = (n1.vy || 0) - fy;
          n2.vx = (n2.vx || 0) + fx;
          n2.vy = (n2.vy || 0) + fy;
        }
      }
      n1.vx = ((n1.vx || 0) - (n1.x || 0) * 0.003) * damping;
      n1.vy = ((n1.vy || 0) - (n1.y || 0) * 0.003) * damping;
      n1.x = (n1.x || 0) + (n1.vx || 0);
      n1.y = (n1.y || 0) + (n1.vy || 0);
    }

    for (const edge of activeEdges) {
      const n1 = nodeById.get(edge.source);
      const n2 = nodeById.get(edge.target);
      if (!n1 || !n2) continue;
      const dx = (n2.x || 0) - (n1.x || 0);
      const dy = (n2.y || 0) - (n1.y || 0);
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const force = (dist - springLength) * springK;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      if (n1 !== refs.draggedNodeRef.current) {
        n1.vx = (n1.vx || 0) + fx;
        n1.vy = (n1.vy || 0) + fy;
      }
      if (n2 !== refs.draggedNodeRef.current) {
        n2.vx = (n2.vx || 0) - fx;
        n2.vy = (n2.vy || 0) - fy;
      }
    }

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width;
    const h = canvas.height;
    ctx.save();
    ctx.clearRect(0, 0, w, h);

    const cam = refs.cameraRef.current;
    ctx.translate(w / 2 + cam.x * dpr, h / 2 + cam.y * dpr);
    ctx.scale(cam.zoom * dpr, cam.zoom * dpr);

    const hoveredNode = refs.hoveredNodeRef.current;
    const hoveredNeighbors = hoveredNode ? neighborMap.get(hoveredNode.id) || new Set<string>() : null;
    const searchTerms = settings.searchQuery.toLowerCase().trim();
    const isSearching = searchTerms.length > 0;

    for (const edge of activeEdges) {
      const n1 = nodeById.get(edge.source);
      const n2 = nodeById.get(edge.target);
      if (!n1 || !n2) continue;
      const isHoverConnected = hoveredNode && (hoveredNode.id === edge.source || hoveredNode.id === edge.target);
      ctx.beginPath();
      ctx.moveTo(n1.x || 0, n1.y || 0);
      ctx.lineTo(n2.x || 0, n2.y || 0);
      if (isHoverConnected) {
        ctx.strokeStyle = "rgba(147, 51, 234, 0.85)";
        ctx.lineWidth = 2.2;
      } else if (hoveredNode) {
        ctx.strokeStyle = "rgba(100, 116, 139, 0.08)";
        ctx.lineWidth = 0.8;
      } else {
        ctx.strokeStyle = edge.color || "rgba(100, 116, 139, 0.35)";
        ctx.lineWidth = 1.1;
      }
      ctx.stroke();
    }

    const rootStyle = getComputedStyle(document.documentElement);
    const primaryToken = rootStyle.getPropertyValue("--primary").trim() || BRAND_COLORS.blue;
    const warningToken = rootStyle.getPropertyValue("--warning").trim() || BRAND_COLORS.amber;
    const favoriteToken = rootStyle.getPropertyValue("--graph-favorite").trim() || BRAND_COLORS.gold;
    const mutedFgToken = rootStyle.getPropertyValue("--muted-foreground").trim() || BRAND_COLORS.slate;
    const isDark = document.documentElement.classList.contains("dark");

    for (const node of activeNodes) {
      const nx = node.x || 0;
      const ny = node.y || 0;
      const r = (node.size || 10) * settings.nodeScale;
      const isHovered = hoveredNode?.id === node.id;
      const isNeighbor = hoveredNeighbors?.has(node.id);
      const isSelected = settings.selectedNodeId === node.id;
      const matchesSearch = isSearching && node.label.toLowerCase().includes(searchTerms);

      let alpha = 1;
      if (hoveredNode && !isHovered && !isNeighbor) alpha = 0.2;
      else if (isSearching && !matchesSearch) alpha = 0.25;

      ctx.save();
      ctx.globalAlpha = alpha;

      const effectiveShape =
        settings.nodeShape === "by-type"
          ? node.type === "folder"
            ? "square"
            : node.type === "tag"
            ? "diamond"
            : node.type === "domain"
            ? "hexagon"
            : "circle"
          : settings.nodeShape;

      let nodeColor = node.color;
      if (settings.colorScheme === "folder") {
        if (node.type === "folder") nodeColor = node.data?.color || node.color;
        else if (node.type === "bookmark" && node.data?.folderId) {
          const parentFolder = settings.nodes.find((f) => f.id === node.data?.folderId);
          if (parentFolder) nodeColor = parentFolder.color || parentFolder.data?.color || node.color;
        }
      } else if (settings.colorScheme === "recency" && node.type === "bookmark") {
        const last = node.data?.lastClickedAt || node.data?.lastVisitedAt;
        const diffDays = last ? (Date.now() - last) / 86400000 : 999;
        nodeColor =
          diffDays <= 7
            ? isDark
              ? GRAPH_PALETTE.recent7d.dark
              : GRAPH_PALETTE.recent7d.light
            : diffDays <= 30
            ? isDark
              ? GRAPH_PALETTE.recent30d.dark
              : GRAPH_PALETTE.recent30d.light
            : isDark
            ? GRAPH_PALETTE.stale.dark
            : GRAPH_PALETTE.stale.light;
      } else if (settings.colorScheme === "status" && node.type === "bookmark") {
        nodeColor =
          node.data?.status === "dead"
            ? isDark
              ? GRAPH_PALETTE.dead.dark
              : GRAPH_PALETTE.dead.light
            : isDark
            ? GRAPH_PALETTE.recent7d.dark
            : GRAPH_PALETTE.recent7d.light;
      }

      if (isSelected || matchesSearch) {
        drawShape(ctx, effectiveShape, nx, ny, r + 4);
        ctx.strokeStyle = isSelected ? primaryToken : warningToken;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      drawShape(ctx, effectiveShape, nx, ny, r);
      ctx.fillStyle = nodeColor;
      ctx.fill();

      if (node.type === "bookmark" && node.data?.isFavorite) {
        drawShape(ctx, effectiveShape, nx, ny, r + 2);
        ctx.strokeStyle = favoriteToken;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      if (settings.showLabels || isHovered || isSelected || matchesSearch) {
        ctx.font = isHovered || isSelected ? "bold 11px system-ui" : "10px system-ui";
        ctx.fillStyle = isHovered || isSelected ? primaryToken : mutedFgToken;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const labelText = node.label.length > 20 && !isHovered ? `${node.label.slice(0, 18)}…` : node.label;
        ctx.fillText(labelText, nx, ny + r + 12);
      }
      ctx.restore();
    }

    ctx.restore();
    animId = requestAnimationFrame(render);
  };

  animId = requestAnimationFrame(render);

  return () => {
    isRunning = false;
    cancelAnimationFrame(animId);
    window.removeEventListener("resize", resizeCanvas);
    resizeObserver?.disconnect();
  };
}
