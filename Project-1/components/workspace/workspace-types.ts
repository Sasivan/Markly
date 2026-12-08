import type { Folder as FolderType, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import type { SearchQuerySnapshot } from "@/lib/presets/types";

export type WorkspaceView =
  | "home"
  | "all"
  | "collections"
  | "visuals"
  | "favorites"
  | "recent"
  | "unsorted"
  | "archive"
  | "trash"
  | "graph"
  | "insights"
  | "database"
  | "profile"
  | "feedback"
  | "shared"
  | "smart-collections"
  | "sessions"
  | "search";

export interface WorkspaceStats {
  totalBookmarks: number;
  totalFolders: number;
  addedThisWeek: number;
  deadLinks: number;
  topDomain: string;
  topDomains: { domain: string; count: number }[];
  tagDistribution: { name: string; color: string; count: number }[];
  timeline: { date: string; count: number }[];
}

export type FolderViewMode = "table" | "board" | "cards" | "list" | "compact";

export type SearchSnapshotPayload = SearchQuerySnapshot;

export type FolderWithLegacyParent = FolderType & { parent_id?: string | null };

export function getFolderParentId(folder: FolderType): string | null {
  return folder.parentId ?? (folder as FolderWithLegacyParent).parent_id ?? null;
}

/**
 * Fast in-memory tree builder for 0ms optimistic folder updates.
 */
export function buildTreeFromFolders(
  allFolders: FolderType[],
  bookmarksList: BookmarkWithDetails[]
): FolderTreeNode[] {
  const countsMap = new Map<string, number>();
  for (const b of bookmarksList) {
    if (b.folderId && !b.isArchived) {
      countsMap.set(b.folderId, (countsMap.get(b.folderId) || 0) + 1);
    }
  }

  const nodeMap = new Map<string, FolderTreeNode>();
  for (const f of allFolders) {
    if (f.id === "__UNSORTED__" || f.id.startsWith("fld_unsorted_")) {
      continue;
    }
    const parentId = getFolderParentId(f);
    nodeMap.set(f.id, {
      ...f,
      parentId,
      children: [],
      bookmarkCount: countsMap.get(f.id) || 0,
      totalDescendantBookmarkCount: countsMap.get(f.id) || 0,
    });
  }

  const roots: FolderTreeNode[] = [];
  for (const node of nodeMap.values()) {
    const pid = getFolderParentId(node);
    if (pid && nodeMap.has(pid)) {
      nodeMap.get(pid)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  function computeDescendants(n: FolderTreeNode): number {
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

export const RESTORABLE_VIEWS: ReadonlyArray<WorkspaceView> = [
  "home",
  "all",
  "collections",
  "visuals",
  "favorites",
  "recent",
  "unsorted",
  "archive",
  "trash",
  "graph",
  "insights",
  "database",
  "profile",
  "feedback",
  "shared",
  "smart-collections",
  "sessions",
  "search",
];

export function isRestorableView(v: string | null): v is WorkspaceView {
  return Boolean(v && (RESTORABLE_VIEWS as ReadonlyArray<string>).includes(v));
}

export function isFolderViewMode(v: string | null): v is FolderViewMode {
  return Boolean(v && ["table", "board", "cards", "list", "compact"].includes(v));
}
