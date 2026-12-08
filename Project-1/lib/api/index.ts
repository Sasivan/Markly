import { z } from "zod";
import { ApiError, apiRequest, apiTextRequest } from "./client";
import {
  apiSuccessSchema,
  bookmarkMutationResponseSchema,
  bookmarksPageResponseSchema,
  bootstrapResponseSchema,
  domainStatsResponseSchema,
  feedbackResponseSchema,
  folderMutationResponseSchema,
  foldersListResponseSchema,
  graphResponseSchema,
  homeWidgetsResponseSchema,
  profileResponseSchema,
  recycleBinResponseSchema,
  sharesResponseSchema,
  smartCollectionsResponseSchema,
  statsResponseSchema,
} from "./schemas";

export interface BookmarksQueryParams {
  folderId?: string | null;
  includeSubfolders?: boolean;
  includeArchived?: boolean;
  view?: string;
  domain?: string;
  status?: string;
  tag?: string;
  search?: string;
  limit?: number;
  cursor?: string | null;
  all?: boolean;
}

function buildBookmarkParams(params: BookmarksQueryParams): string {
  const qs = new URLSearchParams();
  if (params.folderId !== undefined && params.folderId !== null) {
    qs.set("folderId", params.folderId);
  }
  if (params.includeSubfolders) qs.set("includeSubfolders", "true");
  if (params.includeArchived) qs.set("includeArchived", "true");
  if (params.view) qs.set("view", params.view);
  if (params.domain) qs.set("domain", params.domain);
  if (params.status) qs.set("status", params.status);
  if (params.tag) qs.set("tag", params.tag);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.all) qs.set("all", "true");
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.cursor) qs.set("cursor", params.cursor);
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export const bookmarksApi = {
  listPage: (params: BookmarksQueryParams = {}, signal?: AbortSignal) =>
    apiRequest(`/api/bookmarks${buildBookmarkParams(params)}`, {
      signal,
      schema: bookmarksPageResponseSchema,
    }),

  listAll: (params: BookmarksQueryParams = {}, signal?: AbortSignal) =>
    apiRequest(`/api/bookmarks${buildBookmarkParams({ ...params, all: true })}`, {
      signal,
      schema: bookmarksPageResponseSchema,
    }),

  create: (payload: Record<string, unknown>) =>
    apiRequest("/api/bookmarks", {
      method: "POST",
      body: payload,
      schema: bookmarkMutationResponseSchema,
    }),

  checkDuplicate: (url: string) =>
    apiRequest<{
      success: boolean;
      exists?: boolean;
      bookmark?: unknown;
    }>("/api/bookmarks", {
      method: "POST",
      body: { url, checkDuplicateOnly: true },
    }),

  update: (id: string, payload: Record<string, unknown>) =>
    apiRequest(`/api/bookmarks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
      schema: bookmarkMutationResponseSchema,
    }),

  remove: (id: string) =>
    apiRequest(`/api/bookmarks/${encodeURIComponent(id)}`, {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),

  recordVisit: (id: string) =>
    apiRequest(`/api/bookmarks/${encodeURIComponent(id)}/visit`, {
      method: "POST",
      keepalive: true,
    }),

  copy: (id: string, payload: { targetFolderId?: string | null; customTitle?: string }) =>
    apiRequest(`/api/bookmarks/${encodeURIComponent(id)}/copy`, {
      method: "POST",
      body: payload,
      schema: bookmarkMutationResponseSchema,
    }),

  bulkAction: (payload: {
    action: "move" | "favorite" | "archive" | "status" | "tag" | "delete";
    ids: string[];
    folderId?: string | null;
    isFavorite?: boolean;
    isArchived?: boolean;
    status?: "alive" | "dead";
    tagNames?: string[];
  }) =>
    apiRequest("/api/bookmarks/bulk", {
      method: "POST",
      body: payload,
      schema: apiSuccessSchema,
    }),

  bulkCopy: (payload: { ids: string[]; targetFolderId?: string | null }) =>
    apiRequest<{ success: boolean; copiedCount: number }>("/api/bookmarks/bulk-copy", {
      method: "POST",
      body: payload,
    }),

  stashTabs: (payload: {
    folderName?: string;
    tabs: Array<{ url: string; title?: string; favIconUrl?: string }>;
    color?: string;
    icon?: string;
  }) =>
    apiRequest<{ success: boolean; folder?: unknown; bookmarksCount: number }>(
      "/api/bookmarks/stash-tabs",
      {
        method: "POST",
        body: payload,
      }
    ),

  generateAiSummary: (
    id: string,
    payload: { mode?: "ai" | "scrape"; save?: boolean },
    headers?: Record<string, string>
  ) =>
    apiRequest<{ success: boolean; summary?: string; saved?: boolean }>(
      `/api/bookmarks/${encodeURIComponent(id)}/ai-summary`,
      {
        method: "POST",
        body: payload,
        headers,
      }
    ),

  scrape: (payload: Record<string, unknown>, headers?: object) =>
    apiRequest<Record<string, unknown>>("/api/scrape", {
      method: "POST",
      body: payload,
      headers: headers as Record<string, string> | undefined,
    }),

  suggestAi: (
    payload: { url: string; title?: string; description?: string; domain?: string },
    headers?: object
  ) =>
    apiRequest<{
      success: boolean;
      suggestions?: {
        suggestedFolderId?: string | null;
        suggestedFolderName?: string | null;
        suggestedTags?: string[];
        summary?: string;
      };
    }>("/api/ai/suggest", {
      method: "POST",
      body: payload,
      headers: headers as Record<string, string> | undefined,
    }),
};

export const foldersApi = {
  list: (signal?: AbortSignal) =>
    apiRequest("/api/folders", {
      signal,
      schema: foldersListResponseSchema,
    }),

  create: (payload: {
    id?: string;
    name: string;
    parentId?: string | null;
    icon?: string;
    color?: string;
  }) =>
    apiRequest("/api/folders", {
      method: "POST",
      body: payload,
      schema: folderMutationResponseSchema,
    }),

  update: (
    id: string,
    payload: {
      name?: string;
      parentId?: string | null;
      icon?: string;
      color?: string;
      position?: number;
    }
  ) =>
    apiRequest(`/api/folders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
      schema: folderMutationResponseSchema,
    }),

  remove: (id: string, mode: "move_up" | "delete_all" = "delete_all") =>
    apiRequest(`/api/folders/${encodeURIComponent(id)}?mode=${mode}`, {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),

  copy: (id: string, payload: { targetParentId?: string | null; name?: string }) =>
    apiRequest(`/api/folders/${encodeURIComponent(id)}/copy`, {
      method: "POST",
      body: payload,
      schema: folderMutationResponseSchema,
    }),

  reorder: (payload: {
    folderId: string;
    targetFolderId: string | null;
    dropPosition: "inside" | "before" | "after" | "root";
  }) =>
    apiRequest("/api/folders/reorder", {
      method: "POST",
      body: payload,
      schema: foldersListResponseSchema,
    }),
};

export const workspaceApi = {
  bootstrap: (signal?: AbortSignal) =>
    apiRequest("/api/workspace/bootstrap", {
      signal,
      schema: bootstrapResponseSchema,
    }),

  stats: (
    params: { folderId?: string | null; includeSubfolders?: boolean } = {},
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.folderId) qs.set("folderId", params.folderId);
    if (params.includeSubfolders) qs.set("includeSubfolders", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/api/stats${suffix}`, {
      signal,
      schema: statsResponseSchema,
    });
  },

  graph: (
    params: { mode?: string; folderId?: string | null; domain?: string | null; depth?: number },
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.mode) qs.set("mode", params.mode);
    if (params.folderId) qs.set("folderId", params.folderId);
    if (params.domain) qs.set("domain", params.domain);
    if (params.depth) qs.set("depth", String(params.depth));
    return apiRequest(`/api/graph?${qs.toString()}`, {
      signal,
      schema: graphResponseSchema,
    });
  },

  domainStats: (domain: string, signal?: AbortSignal) =>
    apiRequest(`/api/domain/${encodeURIComponent(domain)}`, {
      signal,
      schema: domainStatsResponseSchema,
    }),

  importFile: (formData: FormData) =>
    apiRequest<{
      success: boolean;
      importedCount: number;
      createdFoldersCount: number;
      message?: string;
    }>("/api/import", {
      method: "POST",
      body: formData,
    }),

  healthCheck: () =>
    apiRequest<{
      success: boolean;
      checkedCount: number;
      aliveCount: number;
      deadCount: number;
      message?: string;
    }>("/api/health-check", {
      method: "POST",
    }),
};

export const recycleBinApi = {
  list: (signal?: AbortSignal) =>
    apiRequest("/api/recycle-bin", {
      signal,
      schema: recycleBinResponseSchema,
    }),

  updateRetention: (retentionDays: number) =>
    apiRequest<{ success: boolean; retentionDays: number }>("/api/recycle-bin", {
      method: "PATCH",
      body: { retentionDays },
    }),

  restore: (id: string) =>
    apiRequest<{ success: boolean; restored?: unknown; type?: string }>(
      `/api/recycle-bin/${encodeURIComponent(id)}`,
      { method: "POST" }
    ),

  permanentDelete: (id: string) =>
    apiRequest(`/api/recycle-bin/${encodeURIComponent(id)}`, {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),

  empty: () =>
    apiRequest("/api/recycle-bin", {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),
};

export const smartCollectionsApi = {
  list: (signal?: AbortSignal) =>
    apiRequest("/api/smart-collections", {
      signal,
      schema: smartCollectionsResponseSchema,
    }),

  create: (payload: { name: string; icon?: string; color?: string; rulesJson: unknown }) =>
    apiRequest("/api/smart-collections", {
      method: "POST",
      body: payload,
      schema: apiSuccessSchema,
    }),

  remove: (id: string) =>
    apiRequest(`/api/smart-collections?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),
};

export const sharesApi = {
  list: (signal?: AbortSignal) =>
    apiRequest("/api/shares", {
      signal,
      schema: sharesResponseSchema,
    }),

  createOrUpdate: (payload: {
    folderId: string;
    password?: string;
    expiresIn?: "never" | "24h" | "7d" | "30d";
  }) =>
    apiRequest<{ success: boolean; share?: unknown; shareUrl?: string }>("/api/shares", {
      method: "POST",
      body: payload,
    }),

  revoke: (folderIdOrToken: string) =>
    apiRequest(`/api/shares?folderId=${encodeURIComponent(folderIdOrToken)}`, {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),
};

export const homeWidgetsApi = {
  list: (signal?: AbortSignal) =>
    apiRequest("/api/home-widgets", {
      signal,
      schema: homeWidgetsResponseSchema,
    }),

  save: (widgets: unknown[]) =>
    apiRequest("/api/home-widgets", {
      method: "PUT",
      body: { widgets },
      schema: z.object({ success: z.boolean() }).passthrough(),
    }),
};

export const profileApi = {
  get: (signal?: AbortSignal) =>
    apiRequest("/api/user/profile", {
      signal,
      cache: "no-store",
      schema: profileResponseSchema,
    }),

  update: (payload: { displayName?: string; avatarUrl?: string }) =>
    apiRequest<{ success: boolean; avatarUrl?: string; displayName?: string }>(
      "/api/user/profile",
      {
        method: "POST",
        body: payload,
      }
    ),

  deleteAccount: () =>
    apiRequest<{ success: boolean; deleted: boolean }>("/api/user/profile", {
      method: "DELETE",
      body: { confirmDelete: "DELETE" },
    }),
};

export const feedbackApi = {
  list: (signal?: AbortSignal) =>
    apiRequest("/api/feedback", {
      signal,
      cache: "no-store",
      schema: feedbackResponseSchema,
    }),

  create: (payload: {
    title: string;
    message: string;
    category: "feature" | "bug" | "improvement" | "general";
  }) =>
    apiRequest<{ success: boolean; feedback?: unknown }>("/api/feedback", {
      method: "POST",
      body: payload,
    }),

  reply: (feedbackId: string, message: string) =>
    apiRequest<{ success: boolean; reply?: unknown }>(
      `/api/feedback/${encodeURIComponent(feedbackId)}/reply`,
      {
        method: "POST",
        body: { message },
      }
    ),

  updateStatus: (feedbackId: string, status: string) =>
    apiRequest<{ success: boolean; status?: string }>(
      `/api/feedback/${encodeURIComponent(feedbackId)}/status`,
      {
        method: "PATCH",
        body: { status },
      }
    ),

  remove: (feedbackId: string) =>
    apiRequest(`/api/feedback/${encodeURIComponent(feedbackId)}`, {
      method: "DELETE",
      schema: apiSuccessSchema,
    }),
};

export const authApi = {
  login: (identifier: string, password: string) =>
    apiRequest<{ success: boolean; user?: unknown; error?: string }>("/api/auth/login", {
      method: "POST",
      body: { identifier, password },
    }),

  checkUsername: (username: string, signal?: AbortSignal) =>
    apiRequest<{ available: boolean; error?: string; username?: string }>(
      `/api/auth/check-username?username=${encodeURIComponent(username)}`,
      { signal }
    ),

  syncUser: () =>
    apiRequest<{ success: boolean; foldersCount?: number; bookmarksCount?: number }>(
      "/api/auth/sync-user",
      { method: "POST" }
    ),
};

export const extensionApi = {
  readAssetText: (filename: string, signal?: AbortSignal) =>
    apiTextRequest(`/extension/${filename}`, signal),

  testGeminiKey: (apiKey: string) =>
    apiRequest<Record<string, unknown>>(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    ),
};

export { ApiError, apiRequest };
