import type { BookmarksQueryParams } from "@/lib/api";

export const queryKeys = {
  all: ["markly"] as const,

  bootstrap: () => [...queryKeys.all, "bootstrap"] as const,

  bookmarksRoot: () => [...queryKeys.all, "bookmarks"] as const,
  bookmarks: (params: BookmarksQueryParams = {}) =>
    [...queryKeys.bookmarksRoot(), "list", params] as const,
  bookmarksInfinite: (params: Omit<BookmarksQueryParams, "cursor"> = {}) =>
    [...queryKeys.bookmarksRoot(), "infinite", params] as const,

  folders: () => [...queryKeys.all, "folders"] as const,
  stats: (params: { folderId?: string | null; includeSubfolders?: boolean } = {}) =>
    [...queryKeys.all, "stats", params] as const,

  smartCollections: () => [...queryKeys.all, "smartCollections"] as const,
  recycleBin: () => [...queryKeys.all, "recycleBin"] as const,
  shares: () => [...queryKeys.all, "shares"] as const,
  homeWidgets: () => [...queryKeys.all, "homeWidgets"] as const,
  profile: () => [...queryKeys.all, "profile"] as const,
  feedback: () => [...queryKeys.all, "feedback"] as const,

  graph: (params: {
    mode?: string;
    folderId?: string | null;
    domain?: string | null;
    depth?: number;
  }) => [...queryKeys.all, "graph", params] as const,

  domainStats: (domain: string) => [...queryKeys.all, "domain", domain] as const,
};
