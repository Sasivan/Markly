import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { FolderFilter } from "@/components/folder/folder-visual-analytics";
import { DEFAULT_FOLDER_COLOR, DEFAULT_TAG_COLOR } from "@/lib/theme/palettes";

export type BookmarkTableViewMode = "table" | "board" | "cards" | "list" | "compact";
export type CardFallbackMode = "thumbnail" | "icon" | "monogram";

export interface BookmarkTableProps {
  data: BookmarkWithDetails[];
  folders: FolderType[];
  onRefreshData: () => void;
  onOpenAddModal?: () => void;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
  externalSearchQuery?: string;
  onSearchChange?: (val: string) => void;
  onDeleteBookmark?: (id: string, title?: string) => void;
  onBulkDeleteBookmarks?: (ids: string[]) => void;
  onBulkMoveBookmarks?: (ids: string[], folderId: string | null) => void;
  onBulkCopyBookmarks?: (ids: string[], targetFolderId: string | null) => void;
  onBulkFavoriteBookmarks?: (ids: string[], isFavorite: boolean) => void;
  onBulkArchiveBookmarks?: (ids: string[], isArchived: boolean) => void;
  onToggleFavorite?: (bookmark: BookmarkWithDetails) => void;
  onToggleArchive?: (bookmark: BookmarkWithDetails) => void;
  onMoveBookmark?: (bookmarkId: string, folderId: string | null) => void;
  onCopyBookmark?: (bookmark: BookmarkWithDetails) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  allBookmarks?: BookmarkWithDetails[];
  controlledViewMode?: BookmarkTableViewMode;
  onControlledViewModeChange?: (mode: BookmarkTableViewMode) => void;
  activeFolderId?: string | null;
  activeView?: string;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  totalCount?: number;
  onLoadMore?: () => void;
}

export type ColumnFilterField =
  | "title"
  | "url"
  | "domain"
  | "folder"
  | "tags"
  | "status"
  | "favorite"
  | "visitCount"
  | "notes"
  | "recency"
  | "lastClicked";

export type ColumnFilterOperator =
  | "contains"
  | "does_not_contain"
  | "starts_with"
  | "equals"
  | "not_equals"
  | "greater_than"
  | "is_empty"
  | "is_not_empty"
  | "is_starred"
  | "is_not_starred";

export interface ColumnFilterRule {
  id: string;
  field: ColumnFilterField;
  operator: ColumnFilterOperator;
  value: string;
}

export const TABLE_COLUMN_WIDTHS: Record<string, string> = {
  select: "3%",
  favorite: "3%",
  title: "18%",
  domain: "9%",
  folder: "11%",
  tags: "11%",
  status: "9%",
  lastClicked: "9%",
  visitCount: "6%",
  createdAt: "9%",
  actions: "12%",
};

export const TABLE_COLUMN_OPTIONS = [
  { id: "title", label: "Title & URL" },
  { id: "domain", label: "Domain" },
  { id: "folder", label: "Folder Group" },
  { id: "tags", label: "Tags" },
  { id: "status", label: "Health Status" },
  { id: "lastClicked", label: "Last Clicked" },
  { id: "visitCount", label: "Visits" },
  { id: "createdAt", label: "Date Added" },
] as const;

export function fuzzyMatch(text: string, query: string): boolean {
  if (!query) return true;
  text = text.toLowerCase();
  query = query.toLowerCase();
  if (text.includes(query)) return true;

  let ti = 0;
  let qi = 0;
  while (ti < text.length && qi < query.length) {
    if (text[ti] === query[qi]) qi++;
    ti++;
  }
  if (qi === query.length) return true;

  const words = text.split(/\s+/);
  for (const w of words) {
    if (Math.abs(w.length - query.length) <= 2) {
      let dist = 0;
      const minLen = Math.min(w.length, query.length);
      for (let i = 0; i < minLen; i++) {
        if (w[i] !== query[i]) dist++;
      }
      dist += Math.abs(w.length - query.length);
      if (dist <= 1 || (query.length > 5 && dist <= 2)) return true;
    }
  }
  return false;
}

export function getDomainGradient(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 45) % 360;
  return `linear-gradient(135deg, hsl(${h1}, 42%, 20%) 0%, hsl(${h2}, 52%, 11%) 100%)`;
}

export function getParentFolderInfoForBookmark(
  bm: BookmarkWithDetails,
  folders: FolderType[]
): { name: string; icon: string; color: string } {
  if (!bm.folderId) return { name: "Unsorted", icon: "folder", color: DEFAULT_TAG_COLOR };
  const currentFolder = folders.find((f) => f.id === bm.folderId);
  if (!currentFolder) {
    return { name: bm.folderName || "Unsorted", icon: "folder", color: DEFAULT_TAG_COLOR };
  }

  const pid =
    currentFolder.parentId ??
    (currentFolder as FolderType & { parent_id?: string | null }).parent_id;
  if (pid) {
    const parentFolder = folders.find((f) => f.id === pid);
    if (parentFolder) {
      return {
        name: parentFolder.name,
        icon: parentFolder.icon || "folder",
        color: parentFolder.color || DEFAULT_FOLDER_COLOR,
      };
    }
  }

  return {
    name: currentFolder.name,
    icon: currentFolder.icon || "folder",
    color: currentFolder.color || DEFAULT_FOLDER_COLOR,
  };
}

export function applyBookmarkTableFilters({
  data,
  allBookmarks,
  folders,
  statusFilter,
  activeChartFilter,
  columnFilters,
  globalFilter,
}: {
  data: BookmarkWithDetails[];
  allBookmarks?: BookmarkWithDetails[];
  folders: FolderType[];
  statusFilter: string;
  activeChartFilter: FolderFilter | null;
  columnFilters: ColumnFilterRule[];
  globalFilter: string;
}): BookmarkWithDetails[] {
  const isSearching = Boolean(globalFilter && globalFilter.trim().length > 0);
  let result =
    isSearching && allBookmarks && allBookmarks.length > 0 ? allBookmarks : data;

  if (statusFilter !== "all") {
    result = result.filter((item) => item.status === statusFilter);
  }

  if (activeChartFilter) {
    if (activeChartFilter.type === "domain") {
      result = result.filter(
        (b) => (b.domain || "").toLowerCase() === activeChartFilter.value.toLowerCase()
      );
    } else if (activeChartFilter.type === "status") {
      result = result.filter((b) => b.status === activeChartFilter.value);
    } else if (activeChartFilter.type === "tag") {
      result = result.filter((b) =>
        b.tags?.some(
          (t) =>
            (typeof t === "string" ? t : t.name).toLowerCase() ===
            activeChartFilter.value.toLowerCase()
        )
      );
    }
  }

  for (const rule of columnFilters) {
    const qVal = (rule.value || "").trim().toLowerCase();
    if (rule.field === "title") {
      if (rule.operator === "contains" && qVal) {
        result = result.filter((b) => (b.title || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "does_not_contain" && qVal) {
        result = result.filter((b) => !(b.title || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "starts_with" && qVal) {
        result = result.filter((b) => (b.title || "").toLowerCase().startsWith(qVal));
      } else if (rule.operator === "is_empty") {
        result = result.filter((b) => !b.title || b.title.trim() === "");
      } else if (rule.operator === "is_not_empty") {
        result = result.filter((b) => Boolean(b.title && b.title.trim()));
      }
    } else if (rule.field === "url") {
      if (rule.operator === "contains" && qVal) {
        result = result.filter((b) => (b.url || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "does_not_contain" && qVal) {
        result = result.filter((b) => !(b.url || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "starts_with" && qVal) {
        result = result.filter((b) => (b.url || "").toLowerCase().startsWith(qVal));
      }
    } else if (rule.field === "domain") {
      if (rule.operator === "contains" && qVal) {
        result = result.filter((b) => (b.domain || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "does_not_contain" && qVal) {
        result = result.filter((b) => !(b.domain || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "starts_with" && qVal) {
        result = result.filter((b) => (b.domain || "").toLowerCase().startsWith(qVal));
      }
    } else if (rule.field === "notes") {
      if (rule.operator === "contains" && qVal) {
        result = result.filter((b) => (b.notes || "").toLowerCase().includes(qVal));
      } else if (rule.operator === "is_not_empty") {
        result = result.filter((b) => Boolean(b.notes && b.notes.trim()));
      } else if (rule.operator === "is_empty") {
        result = result.filter((b) => !b.notes || b.notes.trim() === "");
      }
    } else if (rule.field === "folder") {
      if (rule.value === "__UNSORTED__") {
        result = result.filter(
          (b) =>
            !b.folderId ||
            b.folderId === "__UNSORTED__" ||
            b.folderId.startsWith("fld_unsorted_")
        );
      } else if (rule.value && rule.value !== "all") {
        if (rule.operator === "not_equals") {
          result = result.filter((b) => b.folderId !== rule.value);
        } else {
          result = result.filter((b) => b.folderId === rule.value);
        }
      }
    } else if (rule.field === "tags") {
      if (rule.operator === "is_empty") {
        result = result.filter((b) => !b.tags || b.tags.length === 0);
      } else if (rule.operator === "is_not_empty") {
        result = result.filter((b) => Boolean(b.tags && b.tags.length > 0));
      } else if (qVal) {
        result = result.filter((b) =>
          b.tags?.some((t) =>
            (typeof t === "string" ? t : t.name).toLowerCase().includes(qVal.replace(/^#/, ""))
          )
        );
      }
    } else if (rule.field === "status") {
      if (rule.value !== "all") {
        result = result.filter((b) => b.status === rule.value);
      }
    } else if (rule.field === "favorite") {
      if (rule.operator === "is_not_starred" || rule.value === "unstarred") {
        result = result.filter((b) => !b.isFavorite);
      } else {
        result = result.filter((b) => b.isFavorite);
      }
    } else if (rule.field === "visitCount") {
      if (rule.operator === "equals" && (rule.value === "0" || rule.value === "unvisited")) {
        result = result.filter((b) => (b.visitCount || 0) === 0);
      } else if (rule.operator === "greater_than") {
        const minVisits = Number(rule.value) || 0;
        result = result.filter((b) => (b.visitCount || 0) > minVisits);
      } else if (rule.value === "visited") {
        result = result.filter((b) => (b.visitCount || 0) > 0);
      }
    } else if (rule.field === "recency") {
      const cutoff =
        rule.value === "24h"
          ? Date.now() - 86400000
          : rule.value === "week"
          ? Date.now() - 7 * 86400000
          : Date.now() - 30 * 86400000;
      result = result.filter((b) => b.createdAt >= cutoff);
    } else if (rule.field === "lastClicked") {
      if (rule.value === "never") {
        result = result.filter((b) => !b.lastClickedAt && !b.lastVisitedAt);
      } else {
        const cutoff =
          rule.value === "24h"
            ? Date.now() - 86400000
            : rule.value === "week"
            ? Date.now() - 7 * 86400000
            : Date.now() - 30 * 86400000;
        result = result.filter((b) => (b.lastClickedAt || b.lastVisitedAt || 0) >= cutoff);
      }
    }
  }

  const q = (globalFilter || "").toLowerCase().trim();
  if (q) {
    const searchTokens = q.split(/\s+/).filter(Boolean);
    result = result.filter((bm) => {
      const folderObj = folders.find((f) => f.id === bm.folderId);
      const folderTitle = folderObj ? folderObj.name : bm.folderName || "";
      const tagNames = (bm.tags || []).map((t) => (typeof t === "string" ? t : t.name));
      const tagHashes = tagNames.map((t) => `#${t}`);
      const notesText = bm.notes || "";
      const searchable = [
        bm.title || "",
        bm.domain || "",
        bm.url || "",
        bm.description || "",
        notesText,
        ...tagNames,
        ...tagHashes,
        folderTitle,
      ]
        .join(" ")
        .toLowerCase();
      return searchTokens.every((token) => {
        const cleanToken = token.startsWith("#") ? token.slice(1) : token;
        return fuzzyMatch(searchable, cleanToken);
      });
    });
  }

  return result;
}
