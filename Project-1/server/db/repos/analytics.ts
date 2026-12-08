import { db, sqlite } from "../client";
import { folders } from "../schema";
import { eq } from "drizzle-orm";
import { getAllFolders, getDescendantFolderIds } from "./folders";
import { getBookmarks, hydrateBookmarkRows, type BookmarkSqlRow } from "./bookmarks";

export function getDashboardStats(
  userId: string,
  folderId?: string | null,
  includeSubfolders: boolean = false
) {
  let folderIds: string[] = [];
  if (folderId) {
    folderIds = includeSubfolders ? getDescendantFolderIds(folderId, userId) : [folderId];
  }

  let folderFilter = "";
  const filterParams: (string | number)[] = [userId];

  if (folderIds.length > 0) {
    const placeholders = folderIds.map(() => "?").join(",");
    folderFilter = `AND b.folder_id IN (${placeholders})`;
    filterParams.push(...folderIds);
  }

  const totalRow = sqlite
    .prepare(
      `SELECT COUNT(*) as count FROM bookmarks b WHERE b.user_id = ? AND b.is_archived = 0 AND b.id NOT IN (SELECT id FROM deleted_bookmarks) ${folderFilter}`
    )
    .get(...filterParams) as { count: number };

  const totalFolders = db.select().from(folders).where(eq(folders.userId, userId)).all().length;

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weekParams = [userId, sevenDaysAgo, ...(folderIds.length > 0 ? folderIds : [])];
  const weekRow = sqlite
    .prepare(`
      SELECT COUNT(*) as count FROM bookmarks b
      WHERE b.user_id = ? AND b.created_at >= ? AND b.is_archived = 0 AND b.id NOT IN (SELECT id FROM deleted_bookmarks) ${folderFilter}
    `)
    .get(...weekParams) as { count: number };

  const deadRow = sqlite
    .prepare(`
      SELECT COUNT(*) as count FROM bookmarks b
      WHERE b.user_id = ? AND b.status = 'dead' AND b.is_archived = 0 AND b.id NOT IN (SELECT id FROM deleted_bookmarks) ${folderFilter}
    `)
    .get(...filterParams) as { count: number };

  const topDomains = sqlite
    .prepare(`
      SELECT b.domain, COUNT(*) as count
      FROM bookmarks b
      WHERE b.user_id = ? AND b.is_archived = 0 AND b.id NOT IN (SELECT id FROM deleted_bookmarks) ${folderFilter}
      GROUP BY b.domain
      ORDER BY count DESC
      LIMIT 8
    `)
    .all(...filterParams) as { domain: string; count: number }[];

  const folderBreakdown = sqlite
    .prepare(`
      SELECT f.id, f.name, f.parent_id, COUNT(b.id) as count
      FROM folders f
      LEFT JOIN bookmarks b ON f.id = b.folder_id AND b.is_archived = 0 AND b.id NOT IN (SELECT id FROM deleted_bookmarks)
      WHERE f.user_id = ?
      GROUP BY f.id
    `)
    .all(userId) as { id: string; name: string; parent_id: string | null; count: number }[];

  const timeline = sqlite
    .prepare(`
      SELECT strftime('%Y-%m-%d', datetime(b.created_at / 1000, 'unixepoch')) as date, COUNT(*) as count
      FROM bookmarks b
      WHERE b.user_id = ? AND b.is_archived = 0 AND b.id NOT IN (SELECT id FROM deleted_bookmarks) ${folderFilter}
      GROUP BY date
      ORDER BY date ASC
    `)
    .all(...filterParams) as { date: string; count: number }[];

  const tagDistribution = sqlite
    .prepare(`
      SELECT t.name, t.color, COUNT(bt.bookmark_id) as count
      FROM tags t
      JOIN bookmark_tags bt ON t.id = bt.tag_id
      JOIN bookmarks b ON bt.bookmark_id = b.id
      WHERE t.user_id = ? AND b.is_archived = 0 ${folderFilter}
      GROUP BY t.id
      ORDER BY count DESC
      LIMIT 8
    `)
    .all(...filterParams) as { name: string; color: string; count: number }[];

  return {
    totalBookmarks: totalRow?.count || 0,
    totalFolders,
    addedThisWeek: weekRow?.count || 0,
    deadLinks: deadRow?.count || 0,
    topDomain: topDomains[0]?.domain || "N/A",
    topDomains,
    folderBreakdown,
    timeline,
    tagDistribution,
  };
}

export function getDomainStats(domain: string, userId: string) {
  const cleanDomain = domain.toLowerCase().replace(/^www\./, "");

  const summary = sqlite
    .prepare(`
      SELECT
        COUNT(*) as totalBookmarks,
        COALESCE(SUM(COALESCE(visit_count, 0)), 0) as totalVisits,
        MAX(last_visited_at) as lastVisitedAt,
        SUM(CASE WHEN status = 'alive' THEN 1 ELSE 0 END) as aliveCount,
        SUM(CASE WHEN status = 'dead' THEN 1 ELSE 0 END) as deadCount,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pendingCount,
        MAX(icon_url) as iconUrl
      FROM bookmarks
      WHERE user_id = ? AND domain = ? AND is_archived = 0 AND (status IS NULL OR status != 'trash')
    `)
    .get(userId, cleanDomain) as {
      totalBookmarks: number;
      totalVisits: number;
      lastVisitedAt: number | null;
      aliveCount: number;
      deadCount: number;
      pendingCount: number;
      iconUrl: string | null;
    };

  const folderDistribution = sqlite
    .prepare(`
      SELECT
        COALESCE(b.folder_id, 'unsorted') as id,
        COALESCE(f.name, 'Unsorted') as name,
        COUNT(*) as count
      FROM bookmarks b
      LEFT JOIN folders f ON b.folder_id = f.id
      WHERE b.user_id = ? AND b.domain = ? AND b.is_archived = 0 AND (b.status IS NULL OR b.status != 'trash')
      GROUP BY COALESCE(b.folder_id, 'unsorted'), COALESCE(f.name, 'Unsorted')
      ORDER BY count DESC
    `)
    .all(userId, cleanDomain) as Array<{ id: string; name: string; count: number }>;

  const tagDistribution = sqlite
    .prepare(`
      SELECT t.name, t.color, COUNT(bt.bookmark_id) as count
      FROM tags t
      JOIN bookmark_tags bt ON t.id = bt.tag_id
      JOIN bookmarks b ON bt.bookmark_id = b.id
      WHERE t.user_id = ? AND b.user_id = ? AND b.domain = ? AND b.is_archived = 0
      GROUP BY t.id
      ORDER BY count DESC
      LIMIT 15
    `)
    .all(userId, userId, cleanDomain) as Array<{ name: string; color: string; count: number }>;

  const timeline = sqlite
    .prepare(`
      SELECT strftime('%Y-%m-%d', datetime(b.created_at / 1000, 'unixepoch')) as date, COUNT(*) as count
      FROM bookmarks b
      WHERE b.user_id = ? AND b.domain = ? AND b.is_archived = 0 AND (b.status IS NULL OR b.status != 'trash')
      GROUP BY date
      ORDER BY date ASC
    `)
    .all(userId, cleanDomain) as Array<{ date: string; count: number }>;

  const recentRows = sqlite
    .prepare(`
      SELECT b.*, f.name as folder_name
      FROM bookmarks b
      LEFT JOIN folders f ON b.folder_id = f.id
      WHERE b.user_id = ? AND b.domain = ? AND b.is_archived = 0 AND (b.status IS NULL OR b.status != 'trash')
      ORDER BY b.created_at DESC
      LIMIT 100
    `)
    .all(userId, cleanDomain) as BookmarkSqlRow[];

  const mostRows = sqlite
    .prepare(`
      SELECT b.*, f.name as folder_name
      FROM bookmarks b
      LEFT JOIN folders f ON b.folder_id = f.id
      WHERE b.user_id = ? AND b.domain = ? AND b.is_archived = 0 AND (b.status IS NULL OR b.status != 'trash')
      ORDER BY COALESCE(b.visit_count, 0) DESC, b.created_at DESC
      LIMIT 10
    `)
    .all(userId, cleanDomain) as BookmarkSqlRow[];

  const bookmarksList = hydrateBookmarkRows(recentRows);
  const mostAccessed = hydrateBookmarkRows(mostRows);
  const recentlyAdded = bookmarksList.slice(0, 10);

  return {
    domain: cleanDomain,
    iconUrl: summary?.iconUrl || null,
    totalBookmarks: summary?.totalBookmarks || 0,
    totalVisits: summary?.totalVisits || 0,
    lastVisitedAt:
      summary?.lastVisitedAt && summary.lastVisitedAt > 0 ? summary.lastVisitedAt : null,
    foldersCount: folderDistribution.length,
    folderDistribution,
    healthCounts: {
      alive: summary?.aliveCount || 0,
      dead: summary?.deadCount || 0,
      pending: summary?.pendingCount || 0,
    },
    tagDistribution,
    mostAccessed,
    recentlyAdded,
    timeline,
    bookmarks: bookmarksList,
  };
}

interface GraphNode {
  id: string;
  label: string;
  type: "domain" | "folder" | "bookmark" | "tag";
  color: string;
  size: number;
  data?: unknown;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  color: string;
}

export function getGraphData(options: {
  mode: "global" | "folder" | "domain";
  folderId?: string | null;
  domain?: string | null;
  depth?: number;
  userId: string;
}) {
  const userId = options.userId;
  const depth = options.depth || 1;

  const flatFolders = getAllFolders(userId);
  const allBookmarks = getBookmarks({ userId });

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
      const descendantIds = getDescendantFolderIds(options.folderId, userId);
      targetBookmarks = allBookmarks.filter(
        (b) => b.folderId && descendantIds.includes(b.folderId)
      );
    }
  }

  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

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
    const descendantIds = getDescendantFolderIds(options.folderId, userId);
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

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
    summary: {
      totalNodes: nodeMap.size,
      totalEdges: edgeMap.size,
      domains: Array.from(nodeMap.values()).filter((n) => n.type === "domain").length,
      folders: Array.from(nodeMap.values()).filter((n) => n.type === "folder").length,
      bookmarks: Array.from(nodeMap.values()).filter((n) => n.type === "bookmark").length,
      tags: Array.from(nodeMap.values()).filter((n) => n.type === "tag").length,
    },
  };
}
