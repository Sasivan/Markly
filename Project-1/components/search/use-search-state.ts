"use client";

import * as React from "react";
import { clientLog } from "@/lib/logger";
import { PresetService } from "@/lib/presets/service";
import { PresetRepository } from "@/lib/presets/repository";
import { SearchPresetAdapter } from "@/lib/presets/adapters/search-adapter";
import type { PresetRecord, SearchQuerySnapshot } from "@/lib/presets/types";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { SearchStatusFilter } from "./search-facets-panel";

export type CardCoverStyle = "thumbnail" | "icon" | "monogram";
export type SearchViewMode = "cards" | "grid" | "list" | "table" | "compact";
export type SearchSortBy = "recent" | "created" | "visits" | "title";
type BookmarkWithOptionalHealth = BookmarkWithDetails & { healthStatus?: string };

function isDeadBookmark(bm: BookmarkWithDetails): boolean {
  const withHealth = bm as BookmarkWithOptionalHealth;
  return withHealth.status === "dead" || withHealth.healthStatus === "broken";
}

function normalizeStatusFilter(raw: string | undefined, onlyFavorites?: boolean): SearchStatusFilter {
  if (raw === "alive" || raw === "dead" || raw === "favorite" || raw === "archived" || raw === "all") {
    return raw;
  }
  return onlyFavorites ? "favorite" : "all";
}

interface UseSearchStateArgs {
  query: string;
  onQueryChange?: (q: string) => void;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  initialViewMode: SearchViewMode | "board" | string;
  initialCoverStyle: CardCoverStyle;
  initialSnapshot?: SearchQuerySnapshot;
}

export function useSearchState({
  query,
  onQueryChange,
  bookmarks,
  folders,
  initialViewMode,
  initialCoverStyle,
  initialSnapshot,
}: UseSearchStateArgs) {
  const [searchInput, setSearchInput] = React.useState(query);
  React.useEffect(() => {
    setSearchInput(query);
  }, [query]);

  const normalizedInitialMode: SearchViewMode =
    initialViewMode === "board" ? "cards" : (initialViewMode as SearchViewMode) || "cards";

  const [viewMode, setViewMode] = React.useState<SearchViewMode>(
    (initialSnapshot?.presentation?.viewMode as SearchViewMode) || normalizedInitialMode
  );
  const [coverStyle, setCoverStyle] = React.useState<CardCoverStyle>(
    initialSnapshot?.presentation?.coverStyle || initialCoverStyle || "thumbnail"
  );
  const [sortBy, setSortBy] = React.useState<SearchSortBy>(
    initialSnapshot?.presentation?.sortBy || "recent"
  );

  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    initialSnapshot?.filters?.folderId ?? null
  );
  const [selectedDomain, setSelectedDomain] = React.useState<string | null>(
    initialSnapshot?.filters?.domain ?? null
  );
  const [selectedTag, setSelectedTag] = React.useState<string | null>(
    initialSnapshot?.filters?.tag ?? null
  );
  const [statusFilter, setStatusFilter] = React.useState<SearchStatusFilter>(() =>
    normalizeStatusFilter(initialSnapshot?.filters?.status, initialSnapshot?.filters?.onlyFavorites)
  );

  const [savedSearchPresets, setSavedSearchPresets] = React.useState<PresetRecord[]>([]);
  const [activePresetId, setActivePresetId] = React.useState<string | null>(null);

  const loadSearchPresets = React.useCallback(async () => {
    try {
      const all = await PresetRepository.getByCategory("search");
      setSavedSearchPresets(all);
    } catch (e) {
      clientLog.error("Failed to load search presets:", e);
    }
  }, []);

  React.useEffect(() => {
    loadSearchPresets();
  }, [loadSearchPresets]);

  const [saveModalOpen, setSaveModalOpen] = React.useState(false);
  const [newPresetName, setNewPresetName] = React.useState("");
  const [newPresetDesc, setNewPresetDesc] = React.useState("");
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  const showStatus = React.useCallback((msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  }, []);

  const filteredResults = React.useMemo(() => {
    const rawQ = query.trim().toLowerCase();
    if (!rawQ && !selectedFolderId && !selectedDomain && !selectedTag && statusFilter === "all") {
      return bookmarks;
    }

    const tokens = rawQ.split(/\s+/).filter(Boolean);
    const textTokens: string[] = [];
    let isFavDirective = false;
    let isArchivedDirective = false;
    let isDeadDirective = false;
    let tagDirective: string | null = null;
    let folderDirective: string | null = null;
    let domainDirective: string | null = null;

    for (const t of tokens) {
      if (t === "is:favorite" || t === "is:starred") isFavDirective = true;
      else if (t === "is:archived") isArchivedDirective = true;
      else if (t === "is:broken" || t === "is:dead") isDeadDirective = true;
      else if (t.startsWith("tag:")) tagDirective = t.slice(4).trim().toLowerCase();
      else if (t.startsWith("folder:")) folderDirective = t.slice(7).trim().toLowerCase();
      else if (t.startsWith("domain:")) domainDirective = t.slice(7).trim().toLowerCase();
      else textTokens.push(t);
    }

    return bookmarks.filter((bm) => {
      if (isFavDirective && !bm.isFavorite) return false;
      if (isArchivedDirective && !bm.isArchived) return false;
      if (!isArchivedDirective && bm.isArchived && statusFilter !== "archived") return false;
      if (isDeadDirective && !isDeadBookmark(bm)) return false;

      if (selectedFolderId && bm.folderId !== selectedFolderId) return false;
      if (selectedDomain && (bm.domain || "").toLowerCase() !== selectedDomain.toLowerCase()) return false;
      if (selectedTag) {
        const hasTag = (bm.tags || []).some(
          (t) => (typeof t === "string" ? t : t.name).toLowerCase() === selectedTag.toLowerCase()
        );
        if (!hasTag) return false;
      }

      if (statusFilter === "favorite" && !bm.isFavorite) return false;
      if (statusFilter === "archived" && !bm.isArchived) return false;
      if (statusFilter === "alive" && isDeadBookmark(bm)) return false;
      if (statusFilter === "dead" && !isDeadBookmark(bm)) return false;

      const folder = bm.folderId ? folders.find((f) => f.id === bm.folderId) : null;
      const folderName = (folder?.name || "").toLowerCase();
      const domain = (bm.domain || "").toLowerCase();
      const tagNames = (bm.tags || []).map((t) => (typeof t === "string" ? t : t.name).toLowerCase());

      if (tagDirective && !tagNames.some((t) => t.includes(tagDirective!))) return false;
      if (folderDirective && !folderName.includes(folderDirective)) return false;
      if (domainDirective && !domain.includes(domainDirective)) return false;

      if (textTokens.length === 0) return true;

      const searchableBlob = [
        bm.title || "",
        bm.domain || "",
        bm.url || "",
        bm.description || "",
        folderName,
        ...tagNames,
      ]
        .join(" ")
        .toLowerCase();

      return textTokens.every((token) => searchableBlob.includes(token));
    });
  }, [bookmarks, folders, query, selectedFolderId, selectedDomain, selectedTag, statusFilter]);

  const sortedResults = React.useMemo(() => {
    const list = [...filteredResults];
    if (sortBy === "recent") {
      list.sort((a, b) => {
        const tA = new Date(a.lastClickedAt || a.lastVisitedAt || a.createdAt).getTime();
        const tB = new Date(b.lastClickedAt || b.lastVisitedAt || b.createdAt).getTime();
        return tB - tA;
      });
    } else if (sortBy === "created") {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sortBy === "visits") {
      list.sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
    } else if (sortBy === "title") {
      list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }
    return list;
  }, [filteredResults, sortBy]);

  const referenceData = React.useMemo(() => {
    const folderMap = new Map<string, number>();
    const domainMap = new Map<string, number>();
    const tagMap = new Map<string, number>();
    let deadLinksCount = 0;
    let starredCount = 0;
    let totalVisits = 0;

    for (const b of filteredResults) {
      if (b.folderId) folderMap.set(b.folderId, (folderMap.get(b.folderId) || 0) + 1);
      if (b.domain) domainMap.set(b.domain, (domainMap.get(b.domain) || 0) + 1);
      for (const t of b.tags || []) {
        const name = typeof t === "string" ? t : t.name;
        tagMap.set(name, (tagMap.get(name) || 0) + 1);
      }
      if (isDeadBookmark(b)) deadLinksCount++;
      if (b.isFavorite) starredCount++;
      totalVisits += b.visitCount || 0;
    }

    const sortedDomains = Array.from(domainMap.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count);

    const sortedFolders = Array.from(folderMap.entries())
      .map(([folderId, count]) => ({
        folder: folders.find((f) => f.id === folderId),
        folderId,
        count,
      }))
      .filter((f) => f.folder)
      .sort((a, b) => b.count - a.count);

    const sortedTags = Array.from(tagMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const liveHealthPct =
      filteredResults.length > 0
        ? Math.round(((filteredResults.length - deadLinksCount) / filteredResults.length) * 100)
        : 100;

    return {
      total: filteredResults.length,
      domains: sortedDomains,
      folders: sortedFolders,
      tags: sortedTags,
      deadLinksCount,
      starredCount,
      totalVisits,
      liveHealthPct,
    };
  }, [filteredResults, folders]);

  const handleApplySavedPreset = (preset: PresetRecord) => {
    setActivePresetId(preset.id);
    const snap = preset.snapshot as SearchQuerySnapshot;
    if (!snap) return;

    onQueryChange?.(snap.query || "");
    setSearchInput(snap.query || "");

    if (snap.presentation?.viewMode) setViewMode(snap.presentation.viewMode);
    if (snap.presentation?.coverStyle) setCoverStyle(snap.presentation.coverStyle);
    if (snap.presentation?.sortBy) setSortBy(snap.presentation.sortBy);

    if (snap.filters) {
      setSelectedFolderId(snap.filters.folderId || null);
      setSelectedDomain(snap.filters.domain || null);
      setSelectedTag(snap.filters.tag || null);
      setStatusFilter(normalizeStatusFilter(snap.filters.status, snap.filters.onlyFavorites));
    } else {
      setSelectedFolderId(null);
      setSelectedDomain(null);
      setSelectedTag(null);
      setStatusFilter("all");
    }

    showStatus(`Loaded search preset "${preset.name}"`);
  };

  const handleSaveSearchPreset = async () => {
    const name = newPresetName.trim() || `Search: ${query}`;
    const now = Date.now();
    const snapshot: SearchQuerySnapshot = SearchPresetAdapter.capture(
      query,
      {
        folderId: selectedFolderId,
        domain: selectedDomain,
        tag: selectedTag,
        status: statusFilter !== "all" ? statusFilter : undefined,
        onlyFavorites: statusFilter === "favorite",
      },
      { viewMode, coverStyle, sortBy },
      { showAnalytics: true, showFacets: true }
    );

    const newRecord: PresetRecord = {
      id: `preset_search_${now}`,
      schemaVersion: 2,
      kind: "search-query",
      category: "search",
      name,
      description: newPresetDesc.trim() || `Query: "${query}" with ${filteredResults.length} matches`,
      tags: ["user", "search-preset", ...(selectedTag ? [selectedTag] : [])],
      ownership: "user",
      source: { surface: "search", capturedAt: now },
      snapshot,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    try {
      await PresetService.savePreset(newRecord);
      await loadSearchPresets();
      setActivePresetId(newRecord.id);
      setSaveModalOpen(false);
      setNewPresetName("");
      setNewPresetDesc("");
      showStatus(`Saved "${name}" to Search Presets!`);
    } catch (e) {
      clientLog.error("Save search preset error:", e);
      showStatus(e instanceof Error ? e.message : "Failed to save preset");
    }
  };

  const hasActiveFacets =
    Boolean(selectedFolderId) || Boolean(selectedDomain) || Boolean(selectedTag) || statusFilter !== "all";

  const clearAllFacets = () => {
    setSelectedFolderId(null);
    setSelectedDomain(null);
    setSelectedTag(null);
    setStatusFilter("all");
  };

  return {
    searchInput,
    setSearchInput,
    viewMode,
    setViewMode,
    coverStyle,
    setCoverStyle,
    sortBy,
    setSortBy,
    selectedFolderId,
    setSelectedFolderId,
    selectedDomain,
    setSelectedDomain,
    selectedTag,
    setSelectedTag,
    statusFilter,
    setStatusFilter,
    savedSearchPresets,
    activePresetId,
    saveModalOpen,
    setSaveModalOpen,
    newPresetName,
    setNewPresetName,
    newPresetDesc,
    setNewPresetDesc,
    statusMsg,
    filteredResults,
    sortedResults,
    referenceData,
    handleApplySavedPreset,
    handleSaveSearchPreset,
    hasActiveFacets,
    clearAllFacets,
  };
}
