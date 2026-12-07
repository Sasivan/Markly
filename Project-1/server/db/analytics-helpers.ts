import type { BookmarkWithDetails, Folder, FolderTreeNode } from "./schema";
import type {
  DomainStatsResult,
  GraphDataResult,
  GraphEdgeDTO,
  GraphNodeDTO,
} from "./types";

export interface BookmarkCursor {
  c: number;
  id: string;
}

export function encodeBookmarkCursor(c: number, id: string): string {
  return Buffer.from(JSON.stringify({ c, id }), "utf8").toString("base64url");
}

export function decodeBookmarkCursor(cursor?: string | null): BookmarkCursor | null {
  if (!cursor) return null;
  try {
    const raw = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (
      typeof raw?.c === "number" &&
      Number.isFinite(raw.c) &&
      typeof raw?.id === "string" &&
      raw.id.length > 0
    ) {
      return { c: raw.c, id: raw.id };
    }
  } catch {}
  return null;
}

export function collectDescendantFolderIds(
  rootFolderId: string,
  allFolders: Array<{ id: string; parentId: string | null }>
): string[] {
  const result = new Set<string>([rootFolderId]);
  const childrenMap = new Map<string, string[]>();

  for (const folder of allFolders) {
    if (folder.parentId) {
      const list = childrenMap.get(folder.parentId) || [];
      list.push(folder.id);
      childrenMap.set(folder.parentId, list);
    }
  }

  const stack = [rootFolderId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    const children = childrenMap.get(current) || [];
    for (const childId of children) {
      if (!result.has(childId)) {
        result.add(childId);
        stack.push(childId);
      }
    }
  }

  return Array.from(result);
}

export function computeFolderPathFromList(
  folderId: string | null,
  allFolders: Array<{ id: string; name: string; parentId: string | null }>
): string {
  if (!folderId) return "Unsorted";
  const byId = new Map(allFolders.map((f) => [f.id, f]));
  const parts: string[] = [];
  let currentId: string | null = folderId;
  const visited = new Set<string>();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const f = byId.get(currentId);
    if (!f) break;
    parts.unshift(f.name);
    currentId = f.parentId;
  }

  return parts.length > 0 ? parts.join(" / ") : "Unsorted";
}

export function buildFolderTreeFromFlat(
  allFolders: Folder[],
  countRows: Array<{ folderId: string | null; count: number }>
): FolderTreeNode[] {
  const countsMap = new Map<string, number>();
  for (const r of countRows) {
    if (r.folderId) {
      countsMap.set(r.folderId, Number(r.count) || 0);
    }
  }

  const nodeMap = new Map<string, FolderTreeNode>();
  for (const f of allFolders) {
    nodeMap.set(f.id, {
      ...f,
      parentId: f.parentId ?? null,
      children: [],
      bookmarkCount: countsMap.get(f.id) || 0,
      totalDescendantBookmarkCount: countsMap.get(f.id) || 0,
    });
  }

  const roots: FolderTreeNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const visited = new Set<string>();
  function computeDescendants(n: FolderTreeNode): number {
    if (visited.has(n.id)) return n.bookmarkCount;
    visited.add(n.id);
    let total = n.bookmarkCount;
    for (const child of n.children) {
      total += computeDescendants(child);
    }
    n.totalDescendantBookmarkCount = total;
    return total;
  }

  for (const r of roots) {
    computeDescendants(r);
  }

  return roots;
}

export function buildDomainStats(
  cleanDomain: string,
  allBookmarks: BookmarkWithDetails[],
  timeline: Array<{ date: string; count: number }>
): DomainStatsResult {
  const totalBookmarks = allBookmarks.length;
  const totalVisits = allBookmarks.reduce((sum, b) => sum + (b.visitCount || 0), 0);
  const lastVisitedAt = allBookmarks.reduce(
    (latest, b) => Math.max(latest, b.lastVisitedAt || 0),
    0
  );

  const folderCountMap = new Map<string, { id: string; name: string; count: number }>();
  for (const b of allBookmarks) {
    const fId = b.folderId || "unsorted";
    const fName = b.folderName || "Unsorted";
    if (!folderCountMap.has(fId)) {
      folderCountMap.set(fId, { id: fId, name: fName, count: 0 });
    }
    folderCountMap.get(fId)!.count++;
  }
  const folderDistribution = Array.from(folderCountMap.values());

  const healthCounts = {
    alive: allBookmarks.filter((b) => b.status === "alive").length,
    dead: allBookmarks.filter((b) => b.status === "dead").length,
    pending: allBookmarks.filter((b) => b.status === "pending").length,
  };

  const tagCountMap = new Map<string, { name: string; color: string; count: number }>();
  for (const b of allBookmarks) {
    for (const t of b.tags) {
      if (!tagCountMap.has(t.name)) {
        tagCountMap.set(t.name, { name: t.name, color: t.color, count: 0 });
      }
      tagCountMap.get(t.name)!.count++;
    }
  }
  const tagDistribution = Array.from(tagCountMap.values()).sort((a, b) => b.count - a.count);

  const mostAccessed = [...allBookmarks]
    .sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0))
    .slice(0, 10);
  const recentlyAdded = [...allBookmarks].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);

  return {
    domain: cleanDomain,
    iconUrl: allBookmarks[0]?.iconUrl || null,
    totalBookmarks,
    totalVisits,
    lastVisitedAt: lastVisitedAt > 0 ? lastVisitedAt : null,
    foldersCount: folderDistribution.length,
    folderDistribution,
    healthCounts,
    tagDistribution,
    mostAccessed,
    recentlyAdded,
    timeline,
    bookmarks: allBookmarks,
  };
}

export function buildGraphData(
  options: {
    mode: "global" | "folder" | "domain";
    folderId?: string | null;
    domain?: string | null;
    depth?: number;
  },
  flatFolders: Folder[],
  allBookmarks: BookmarkWithDetails[]
): GraphDataResult {
  const depth = options.depth || 1;
  let targetBookmarks = allBookmarks;

  if (options.mode === "domain" && options.domain) {
    const cleanDom = options.domain.toLowerCase().replace(/^www\./, "");
    targetBookmarks = allBookmarks.filter(
      (b) => b.domain.toLowerCase().replace(/^www\./, "") === cleanDom
    );
  } else if (options.mode === "folder" && options.folderId) {
    if (depth === 1) {
      targetBookmarks = allBookmarks.filter((b) => b.folderId === options.folderId);
    } else {
      const descendantIds = collectDescendantFolderIds(options.folderId, flatFolders);
      targetBookmarks = allBookmarks.filter(
        (b) => b.folderId && descendantIds.includes(b.folderId)
      );
    }
  }

  const nodeMap = new Map<string, GraphNodeDTO>();
  const edgeMap = new Map<string, GraphEdgeDTO>();

  const addEdge = (
    source: string,
    target: string,
    type: string,
    color: string = "rgba(100, 116, 139, 0.35)"
  ) => {
    const edgeId = `${source}->${target}`;
    if (!edgeMap.has(edgeId) && source !== target) {
      edgeMap.set(edgeId, { id: edgeId, source, target, type, color });
    }
  };

  if (options.mode === "folder" && options.folderId) {
    const descendantIds = collectDescendantFolderIds(options.folderId, flatFolders);
    for (const dId of descendantIds) {
      const subFolder = flatFolders.find((x) => x.id === dId);
      if (subFolder) {
        const subId = `fld_${subFolder.id}`;
        if (!nodeMap.has(subId)) {
          nodeMap.set(subId, {
            id: subId,
            label: subFolder.name,
            type: "folder",
            color: "#7963E9",
            size: subFolder.id === options.folderId ? 18 : 13,
            data: {
              ...subFolder,
              bookmarkCount: targetBookmarks.filter((b) => b.folderId === subFolder.id).length,
            },
          });
        }
        if (
          subFolder.parentId &&
          (subFolder.parentId === options.folderId || descendantIds.includes(subFolder.parentId))
        ) {
          addEdge(`fld_${subFolder.parentId}`, subId, "folder-child-folder", "rgba(121, 99, 233, 0.65)");
        }
      }
    }
  }

  if (options.mode === "domain" && options.domain) {
    const dom = options.domain.toLowerCase().replace(/^www\./, "");
    nodeMap.set(`dom_${dom}`, {
      id: `dom_${dom}`,
      label: dom,
      type: "domain",
      color: "#4AA8E8",
      size: 20,
      data: { domain: dom, bookmarkCount: targetBookmarks.length },
    });
  }

  for (const bm of targetBookmarks) {
    const bmNodeId = `bm_${bm.id}`;
    const bmSize = Math.min(14, Math.max(6, 6 + Math.log2((bm.visitCount || 0) + 1) * 2));
    nodeMap.set(bmNodeId, {
      id: bmNodeId,
      label: bm.title,
      type: "bookmark",
      color: bm.isFavorite ? "#E8B75B" : "#A78BFA",
      size: bmSize,
      data: bm,
    });

    const domId = `dom_${bm.domain.toLowerCase().replace(/^www\./, "")}`;
    if (!nodeMap.has(domId)) {
      nodeMap.set(domId, {
        id: domId,
        label: bm.domain,
        type: "domain",
        color: "#4AA8E8",
        size: 10,
        data: { domain: bm.domain },
      });
    }
    addEdge(domId, bmNodeId, "domain-has-bookmark", "rgba(74, 168, 232, 0.45)");

    if (bm.folderId) {
      const fldId = `fld_${bm.folderId}`;
      if (!nodeMap.has(fldId)) {
        const f = flatFolders.find((x) => x.id === bm.folderId);
        nodeMap.set(fldId, {
          id: fldId,
          label: f ? f.name : bm.folderName || "Folder",
          type: "folder",
          color: "#7963E9",
          size: 12,
          data: f,
        });
      }
      addEdge(fldId, bmNodeId, "folder-contains-bookmark", "rgba(121, 99, 233, 0.45)");
    }

    for (const t of bm.tags) {
      const tagId = `tag_${t.name.toLowerCase()}`;
      if (!nodeMap.has(tagId)) {
        nodeMap.set(tagId, {
          id: tagId,
          label: `#${t.name}`,
          type: "tag",
          color: "#42C99A",
          size: 8,
          data: t,
        });
      }
      addEdge(bmNodeId, tagId, "bookmark-has-tag", "rgba(66, 201, 154, 0.35)");
    }
  }

  for (const f of flatFolders) {
    if (f.parentId && nodeMap.has(`fld_${f.parentId}`) && nodeMap.has(`fld_${f.id}`)) {
      addEdge(`fld_${f.parentId}`, `fld_${f.id}`, "parent-child-folder", "rgba(121, 99, 233, 0.6)");
    }
  }

  if (depth >= 2 && options.mode === "domain") {
    const currentTags = new Set(
      targetBookmarks.flatMap((b) => b.tags.map((t) => t.name.toLowerCase()))
    );
    const otherBookmarks = allBookmarks.filter(
      (b) => b.domain.toLowerCase().replace(/^www\./, "") !== options.domain
    );
    for (const ob of otherBookmarks) {
      const shared = ob.tags.filter((t) => currentTags.has(t.name.toLowerCase()));
      if (shared.length > 0) {
        const relDomId = `dom_${ob.domain.toLowerCase().replace(/^www\./, "")}`;
        if (!nodeMap.has(relDomId)) {
          nodeMap.set(relDomId, {
            id: relDomId,
            label: ob.domain,
            type: "domain",
            color: "#38bdf8",
            size: 8,
            data: { domain: ob.domain, related: true },
          });
        }
        for (const s of shared) {
          addEdge(relDomId, `tag_${s.name.toLowerCase()}`, "related-tag", "rgba(56, 189, 248, 0.25)");
        }
      }
    }
  }

  const nodes = Array.from(nodeMap.values());
  const edges = Array.from(edgeMap.values());

  return {
    nodes,
    edges,
    summary: {
      totalNodes: nodes.length,
      totalEdges: edges.length,
      domains: nodes.filter((n) => n.type === "domain").length,
      folders: nodes.filter((n) => n.type === "folder").length,
      bookmarks: nodes.filter((n) => n.type === "bookmark").length,
      tags: nodes.filter((n) => n.type === "tag").length,
    },
  };
}
