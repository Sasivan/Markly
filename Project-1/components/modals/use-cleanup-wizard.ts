"use client";

import * as React from "react";
import { bookmarksApi, foldersApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";

export function normalizeCleanupUrl(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    const trackingParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "fbclid",
      "gclid",
    ];
    trackingParams.forEach((p) => u.searchParams.delete(p));
    const path = u.pathname.replace(/\/+$/, "");
    return `${u.protocol}//${u.host}${path}${u.search ? u.search : ""}`.toLowerCase();
  } catch {
    return urlStr.trim().toLowerCase();
  }
}

export function useCleanupWizardState(
  bookmarks: BookmarkWithDetails[],
  folders: FolderType[],
  onRefreshData: () => void
) {
  const [activeTab, setActiveTab] = React.useState<"all" | "duplicates" | "broken" | "empty_folders">("all");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const [duplicateScopeFolderId, setDuplicateScopeFolderId] = React.useState<string>("all");
  const [duplicateMatchType, setDuplicateMatchType] = React.useState<"exact" | "strip_query" | "domain_title">("exact");
  const [preserveStrategy, setPreserveStrategy] = React.useState<"most_visited" | "oldest" | "newest" | "starred">("most_visited");
  const [destinationFolderId, setDestinationFolderId] = React.useState<string>("keep_original");
  const [selectedGroupKeys, setSelectedGroupKeys] = React.useState<Set<string>>(new Set());
  const [customSurvivorMap, setCustomSurvivorMap] = React.useState<Map<string, string>>(new Map());

  const duplicateGroups = React.useMemo(() => {
    const map = new Map<string, BookmarkWithDetails[]>();
    for (const b of bookmarks) {
      if (b.isArchived) continue;
      if (duplicateScopeFolderId !== "all") {
        if (duplicateScopeFolderId === "unsorted") {
          if (b.folderId) continue;
        } else if (b.folderId !== duplicateScopeFolderId) {
          continue;
        }
      }
      let key = normalizeCleanupUrl(b.url);
      if (duplicateMatchType === "strip_query") {
        try {
          const parsed = new URL(key);
          parsed.search = "";
          parsed.hash = "";
          key = parsed.toString().replace(/\/+$/, "");
        } catch {}
      } else if (duplicateMatchType === "domain_title") {
        const cleanTitle = (b.title || "").toLowerCase().trim().replace(/[^a-z0-9]/g, "");
        key = `${(b.domain || "").toLowerCase()}::${cleanTitle}`;
      }
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(b);
    }

    const groups: Array<{ key: string; items: BookmarkWithDetails[] }> = [];
    for (const [key, items] of map.entries()) {
      if (items.length > 1) groups.push({ key, items });
    }
    return groups;
  }, [bookmarks, duplicateScopeFolderId, duplicateMatchType]);

  React.useEffect(() => {
    setSelectedGroupKeys(new Set(duplicateGroups.map((g) => g.key)));
  }, [duplicateGroups]);

  const getSurvivor = React.useCallback(
    (group: { key: string; items: BookmarkWithDetails[] }) => {
      const customId = customSurvivorMap.get(group.key);
      if (customId) {
        const found = group.items.find((b) => b.id === customId);
        if (found) return found;
      }

      const sorted = [...group.items].sort((a, b) => {
        if (preserveStrategy === "starred") {
          if (a.isFavorite && !b.isFavorite) return -1;
          if (!a.isFavorite && b.isFavorite) return 1;
        }
        if (preserveStrategy === "newest") return b.createdAt - a.createdAt;
        if (preserveStrategy === "oldest") return a.createdAt - b.createdAt;
        const vDiff = (b.visitCount || 0) - (a.visitCount || 0);
        return vDiff !== 0 ? vDiff : a.createdAt - b.createdAt;
      });

      return sorted[0];
    },
    [customSurvivorMap, preserveStrategy]
  );

  const totalDuplicateCount = React.useMemo(
    () => duplicateGroups.reduce((acc, g) => acc + (g.items.length - 1), 0),
    [duplicateGroups]
  );

  const selectedDuplicatesCount = React.useMemo(
    () => duplicateGroups.filter((g) => selectedGroupKeys.has(g.key)).reduce((acc, g) => acc + (g.items.length - 1), 0),
    [duplicateGroups, selectedGroupKeys]
  );

  const brokenLinks = React.useMemo(
    () => bookmarks.filter((b) => b.status === "dead" && !b.isArchived),
    [bookmarks]
  );

  const emptyFolders = React.useMemo(() => {
    const parentIds = new Set(folders.map((f) => f.parentId).filter(Boolean));
    const foldersWithBookmarks = new Set(bookmarks.map((b) => b.folderId).filter(Boolean));
    return folders.filter((f) => {
      if (f.id === "__UNSORTED__" || f.id.startsWith("fld_unsorted_")) return false;
      if (parentIds.has(f.id)) return false;
      if (foldersWithBookmarks.has(f.id)) return false;
      return true;
    });
  }, [folders, bookmarks]);

  const totalIssuesCount = totalDuplicateCount + brokenLinks.length + emptyFolders.length;

  const handleToggleGroup = (key: string) => {
    setSelectedGroupKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectAllGroups = () => setSelectedGroupKeys(new Set(duplicateGroups.map((g) => g.key)));
  const handleDeselectAllGroups = () => setSelectedGroupKeys(new Set());

  const handleSetCustomSurvivor = (groupKey: string, bookmarkId: string) => {
    setCustomSurvivorMap((prev) => {
      const next = new Map(prev);
      next.set(groupKey, bookmarkId);
      return next;
    });
  };

  const handleMergeDuplicates = async () => {
    const activeGroups = duplicateGroups.filter((g) => selectedGroupKeys.has(g.key));
    if (activeGroups.length === 0) return;
    setIsProcessing(true);
    setSuccessMessage(null);
    try {
      const idsToDelete: string[] = [];
      const idsToMove: string[] = [];

      for (const group of activeGroups) {
        const survivor = getSurvivor(group);
        idsToDelete.push(...group.items.filter((b) => b.id !== survivor.id).map((b) => b.id));
        if (destinationFolderId !== "keep_original") idsToMove.push(survivor.id);
      }

      if (idsToDelete.length > 0) await bookmarksApi.bulkAction({ action: "delete", ids: idsToDelete });
      if (idsToMove.length > 0) {
        const targetFolder = destinationFolderId === "unsorted" ? null : destinationFolderId;
        await bookmarksApi.bulkAction({ action: "move", ids: idsToMove, folderId: targetFolder });
      }

      setSuccessMessage(`Merged ${idsToDelete.length} duplicates across ${activeGroups.length} URLs.`);
      onRefreshData();
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Failed to merge duplicates:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCleanBrokenLinks = async () => {
    if (brokenLinks.length === 0) return;
    setIsProcessing(true);
    setSuccessMessage(null);
    try {
      await bookmarksApi.bulkAction({ action: "delete", ids: brokenLinks.map((b) => b.id) });
      setSuccessMessage(`Moved ${brokenLinks.length} broken links to Recycle Bin.`);
      onRefreshData();
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Failed to clean broken links:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePurgeEmptyFolders = async () => {
    if (emptyFolders.length === 0) return;
    setIsProcessing(true);
    setSuccessMessage(null);
    try {
      for (const folder of emptyFolders) {
        await foldersApi.remove(folder.id, "delete_all");
      }
      setSuccessMessage(`Purged ${emptyFolders.length} empty folders.`);
      onRefreshData();
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
    } catch (err) {
      clientLog.error("Failed to purge empty folders:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCleanAll = async () => {
    setIsProcessing(true);
    setSuccessMessage(null);
    try {
      await handleMergeDuplicates();
      await handleCleanBrokenLinks();
      await handlePurgeEmptyFolders();
      setSuccessMessage(`Library hygiene complete! Cleaned ${totalIssuesCount} items.`);
    } catch (err) {
      clientLog.error("Failed full cleanup:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    activeTab,
    setActiveTab,
    isProcessing,
    successMessage,
    duplicateScopeFolderId,
    setDuplicateScopeFolderId,
    duplicateMatchType,
    setDuplicateMatchType,
    preserveStrategy,
    setPreserveStrategy,
    destinationFolderId,
    setDestinationFolderId,
    selectedGroupKeys,
    duplicateGroups,
    getSurvivor,
    totalDuplicateCount,
    selectedDuplicatesCount,
    brokenLinks,
    emptyFolders,
    totalIssuesCount,
    handleToggleGroup,
    handleSelectAllGroups,
    handleDeselectAllGroups,
    handleSetCustomSurvivor,
    handleMergeDuplicates,
    handleCleanBrokenLinks,
    handlePurgeEmptyFolders,
    handleCleanAll,
  };
}
