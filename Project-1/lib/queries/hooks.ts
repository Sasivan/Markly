"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import {
  bookmarksApi,
  feedbackApi,
  foldersApi,
  homeWidgetsApi,
  profileApi,
  recycleBinApi,
  sharesApi,
  smartCollectionsApi,
  workspaceApi,
  type BookmarksQueryParams,
} from "@/lib/api";
import { queryKeys } from "./keys";
import { toast } from "@/components/ui/toast";
import type { BookmarkWithDetails, Folder } from "@/server/db/schema";

interface BookmarksPagePayload {
  success: boolean;
  count: number;
  totalCount: number;
  nextCursor: string | null;
  hasMore: boolean;
  bookmarks: BookmarkWithDetails[];
}

function showMutationError(title: string, err: unknown) {
  const description =
    err instanceof Error ? err.message : "Unable to complete action. Changes were reverted.";
  try {
    toast.add({
      title,
      description,
      type: "error",
    });
  } catch {
    // Ignore outside Toaster provider (unit test renders without DOM root)
  }
}

export function useBootstrapQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.bootstrap(),
    queryFn: ({ signal }) => workspaceApi.bootstrap(signal),
    enabled,
  });
}

export function useBookmarksQuery(
  params: BookmarksQueryParams = {},
  enabled: boolean = true
) {
  return useQuery({
    queryKey: queryKeys.bookmarks(params),
    queryFn: ({ signal }) =>
      params.all
        ? bookmarksApi.listAll(params, signal)
        : bookmarksApi.listPage(params, signal),
    enabled,
  });
}

export function useInfiniteBookmarksQuery(
  params: Omit<BookmarksQueryParams, "cursor"> = {},
  enabled: boolean = true
) {
  return useInfiniteQuery({
    queryKey: queryKeys.bookmarksInfinite(params),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      bookmarksApi.listPage(
        {
          ...params,
          limit: params.limit || 50,
          cursor: pageParam,
        },
        signal
      ),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextCursor : undefined,
    enabled,
  });
}

export function useFoldersQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.folders(),
    queryFn: ({ signal }) => foldersApi.list(signal),
    enabled,
  });
}

export function useStatsQuery(
  params: { folderId?: string | null; includeSubfolders?: boolean } = {},
  enabled: boolean = true
) {
  return useQuery({
    queryKey: queryKeys.stats(params),
    queryFn: ({ signal }) => workspaceApi.stats(params, signal),
    enabled,
  });
}

export function useSmartCollectionsQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.smartCollections(),
    queryFn: ({ signal }) => smartCollectionsApi.list(signal),
    enabled,
  });
}

export function useRecycleBinQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.recycleBin(),
    queryFn: ({ signal }) => recycleBinApi.list(signal),
    enabled,
  });
}

export function useSharesQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.shares(),
    queryFn: ({ signal }) => sharesApi.list(signal),
    enabled,
  });
}

export function useHomeWidgetsQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.homeWidgets(),
    queryFn: ({ signal }) => homeWidgetsApi.list(signal),
    enabled,
  });
}

export function useProfileQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.profile(),
    queryFn: ({ signal }) => profileApi.get(signal),
    enabled,
  });
}

export function useFeedbackQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.feedback(),
    queryFn: ({ signal }) => feedbackApi.list(signal),
    enabled,
  });
}

export function useGraphQuery(
  params: {
    mode?: string;
    folderId?: string | null;
    domain?: string | null;
    depth?: number;
  },
  enabled: boolean = true
) {
  return useQuery({
    queryKey: queryKeys.graph(params),
    queryFn: ({ signal }) => workspaceApi.graph(params, signal),
    enabled,
  });
}

export function useDomainStatsQuery(domain: string, enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.domainStats(domain),
    queryFn: ({ signal }) => workspaceApi.domainStats(domain, signal),
    enabled: enabled && Boolean(domain),
  });
}

export function useCreateBookmarkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => bookmarksApi.create(payload),
    onError: (err) => {
      showMutationError("Failed to create bookmark", err);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useUpdateBookmarkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      bookmarksApi.update(id, data),
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: queryKeys.bookmarksRoot() });
      const prevPages = qc.getQueriesData<BookmarksPagePayload>({
        queryKey: queryKeys.bookmarksRoot(),
      });
      const prevInfinite = qc.getQueriesData<InfiniteData<BookmarksPagePayload>>({
        queryKey: [...queryKeys.bookmarksRoot(), "infinite"],
      });

      for (const [key, snapshot] of prevPages) {
        if (snapshot && Array.isArray(snapshot.bookmarks)) {
          qc.setQueryData(key, {
            ...snapshot,
            bookmarks: snapshot.bookmarks.map((b) =>
              b.id === id ? { ...b, ...data } : b
            ),
          });
        }
      }

      for (const [key, snapshot] of prevInfinite) {
        if (snapshot?.pages) {
          qc.setQueryData(key, {
            ...snapshot,
            pages: snapshot.pages.map((p) => ({
              ...p,
              bookmarks: p.bookmarks.map((b) =>
                b.id === id ? { ...b, ...data } : b
              ),
            })),
          });
        }
      }

      return { prevPages, prevInfinite };
    },
    onError: (err, _vars, ctx) => {
      if (ctx) {
        for (const [key, snapshot] of ctx.prevPages) qc.setQueryData(key, snapshot);
        for (const [key, snapshot] of ctx.prevInfinite) qc.setQueryData(key, snapshot);
      }
      showMutationError("Failed to update bookmark", err);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useDeleteBookmarkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => bookmarksApi.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.bookmarksRoot() });
      const prevPages = qc.getQueriesData<BookmarksPagePayload>({
        queryKey: queryKeys.bookmarksRoot(),
      });
      const prevInfinite = qc.getQueriesData<InfiniteData<BookmarksPagePayload>>({
        queryKey: [...queryKeys.bookmarksRoot(), "infinite"],
      });

      for (const [key, snapshot] of prevPages) {
        if (snapshot && Array.isArray(snapshot.bookmarks)) {
          qc.setQueryData(key, {
            ...snapshot,
            bookmarks: snapshot.bookmarks.filter((b) => b.id !== id),
            totalCount: Math.max(0, (snapshot.totalCount ?? snapshot.count) - 1),
          });
        }
      }

      for (const [key, snapshot] of prevInfinite) {
        if (snapshot?.pages) {
          qc.setQueryData(key, {
            ...snapshot,
            pages: snapshot.pages.map((p) => ({
              ...p,
              bookmarks: p.bookmarks.filter((b) => b.id !== id),
              totalCount: Math.max(0, p.totalCount - 1),
            })),
          });
        }
      }

      return { prevPages, prevInfinite };
    },
    onError: (err, _id, ctx) => {
      if (ctx) {
        for (const [key, snapshot] of ctx.prevPages) qc.setQueryData(key, snapshot);
        for (const [key, snapshot] of ctx.prevInfinite) qc.setQueryData(key, snapshot);
      }
      showMutationError("Failed to delete bookmark", err);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useBulkBookmarksMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bookmarksApi.bulkAction,
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: queryKeys.bookmarksRoot() });
      const prevPages = qc.getQueriesData<BookmarksPagePayload>({
        queryKey: queryKeys.bookmarksRoot(),
      });
      const idSet = new Set(payload.ids);

      for (const [key, snapshot] of prevPages) {
        if (snapshot && Array.isArray(snapshot.bookmarks)) {
          const next =
            payload.action === "delete"
              ? snapshot.bookmarks.filter((b) => !idSet.has(b.id))
              : snapshot.bookmarks.map((b) => {
                  if (!idSet.has(b.id)) return b;
                  if (payload.action === "move") return { ...b, folderId: payload.folderId ?? null };
                  if (payload.action === "favorite") return { ...b, isFavorite: Boolean(payload.isFavorite) };
                  if (payload.action === "archive") return { ...b, isArchived: Boolean(payload.isArchived) };
                  if (payload.action === "status" && payload.status) return { ...b, status: payload.status };
                  return b;
                });
          qc.setQueryData(key, { ...snapshot, bookmarks: next });
        }
      }

      return { prevPages };
    },
    onError: (err, _vars, ctx) => {
      if (ctx) {
        for (const [key, snapshot] of ctx.prevPages) qc.setQueryData(key, snapshot);
      }
      showMutationError("Bulk action failed", err);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useCreateFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: foldersApi.create,
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: queryKeys.folders() });
      const prev = qc.getQueryData<{ success: boolean; tree: unknown[]; folders: Folder[] }>(
        queryKeys.folders()
      );
      if (prev) {
        const optimistic: Folder = {
          id: payload.id || `tmp_${Date.now()}`,
          userId: "",
          parentId: payload.parentId || null,
          name: payload.name,
          icon: payload.icon || "Folder",
          color: payload.color || "gray",
          position: prev.folders.length,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        qc.setQueryData(queryKeys.folders(), {
          ...prev,
          folders: [...prev.folders, optimistic],
        });
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.folders(), ctx.prev);
      showMutationError("Failed to create folder", err);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useUpdateFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        name?: string;
        parentId?: string | null;
        icon?: string;
        color?: string;
        position?: number;
      };
    }) => foldersApi.update(id, data),
    onError: (err) => showMutationError("Failed to update folder", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
    },
  });
}

export function useDeleteFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      mode = "delete_all",
    }: {
      id: string;
      mode?: "move_up" | "delete_all";
    }) => foldersApi.remove(id, mode),
    onError: (err) => showMutationError("Failed to delete folder", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useReorderFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: foldersApi.reorder,
    onError: (err) => showMutationError("Failed to reorder folder", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
    },
  });
}

export function useCopyFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { targetParentId?: string | null; name?: string };
    }) => foldersApi.copy(id, payload),
    onError: (err) => showMutationError("Failed to copy folder", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useRestoreRecycleBinMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => recycleBinApi.restore(id),
    onError: (err) => showMutationError("Failed to restore item", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
      qc.invalidateQueries({ queryKey: queryKeys.folders() });
      qc.invalidateQueries({ queryKey: queryKeys.bookmarksRoot() });
      qc.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function usePermanentDeleteRecycleBinMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => recycleBinApi.permanentDelete(id),
    onError: (err) => showMutationError("Failed to permanently delete item", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
    },
  });
}

export function useEmptyRecycleBinMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => recycleBinApi.empty(),
    onError: (err) => showMutationError("Failed to empty recycle bin", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
    },
  });
}

export function useRetentionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (retentionDays: number) => recycleBinApi.updateRetention(retentionDays),
    onError: (err) => showMutationError("Failed to update retention", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.recycleBin() });
    },
  });
}

export function useCreateSmartCollectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: smartCollectionsApi.create,
    onError: (err) => showMutationError("Failed to create smart collection", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.smartCollections() });
    },
  });
}

export function useDeleteSmartCollectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => smartCollectionsApi.remove(id),
    onError: (err) => showMutationError("Failed to delete smart collection", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.smartCollections() });
    },
  });
}

export function useCreateShareMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sharesApi.createOrUpdate,
    onError: (err) => showMutationError("Failed to create share link", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.shares() });
    },
  });
}

export function useRevokeShareMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (folderIdOrToken: string) => sharesApi.revoke(folderIdOrToken),
    onError: (err) => showMutationError("Failed to revoke share link", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.shares() });
    },
  });
}

export function useSaveHomeWidgetsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (widgets: unknown[]) => homeWidgetsApi.save(widgets),
    onError: (err) => showMutationError("Failed to save home layout", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.homeWidgets() });
    },
  });
}

export function useUpdateProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: profileApi.update,
    onError: (err) => showMutationError("Failed to update profile", err),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile() });
    },
  });
}
