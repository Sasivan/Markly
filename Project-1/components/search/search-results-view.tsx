"use client";

import * as React from "react";
import {
  Search,
  Bookmark,
  Sparkles,
  X,
  LayoutGrid,
  List,
  Rows3,
  Table as TableIcon,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PageHeader,
  PageHeaderContent,
  PageTitle,
  PageDescription,
  PageActions,
} from "@/components/ui/page-layout";
import { BookmarkItemsView } from "@/components/home/dashboard-widget-box";
import type { SearchQuerySnapshot } from "@/lib/presets/types";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import type { WorkspaceView } from "@/components/workspace/workspace-types";
import { SearchFacetsPanel } from "./search-facets-panel";
import { SearchSavePresetDialog } from "./search-save-preset-dialog";
import {
  useSearchState,
  type CardCoverStyle,
  type SearchSortBy,
  type SearchViewMode,
} from "./use-search-state";

export type { CardCoverStyle, SearchViewMode };

interface SearchResultsViewProps {
  query: string;
  onQueryChange?: (q: string) => void;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  onSelectFolder: (folderId: string | null) => void;
  onSelectView?: (view: WorkspaceView) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: (id: string, title?: string) => void;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
  onOpenAddModal?: (prefilledUrl?: string) => void;
  onNavigateHome?: () => void;
  initialViewMode?: SearchViewMode | "board" | string;
  initialCoverStyle?: CardCoverStyle;
  initialSnapshot?: SearchQuerySnapshot;
  onSavePreset?: () => void;
}

export function SearchResultsView({
  query,
  onQueryChange,
  bookmarks,
  folders,
  onOpenPreview,
  onEditBookmark,
  onToggleFavorite,
  onToggleArchive,
  onDeleteBookmark,
  onRecordVisit,
  onOpenAddModal,
  initialViewMode = "cards",
  initialCoverStyle = "thumbnail",
  initialSnapshot,
}: SearchResultsViewProps) {
  const s = useSearchState({
    query,
    onQueryChange,
    bookmarks,
    folders,
    initialViewMode,
    initialCoverStyle,
    initialSnapshot,
  });

  return (
    <div className="mk-fade-in space-y-5 pb-12">
      {/* Search masthead */}
      <div className="space-y-4 border-b border-border pb-5">
        <PageHeader bordered={false}>
          <PageHeaderContent className="space-y-1.5">
            <div className="mk-eyebrow flex items-center gap-2">
              <Search className="h-3 w-3" />
              <span>Reference search</span>
            </div>
            <div className="flex items-center gap-2.5">
              <PageTitle>Search results</PageTitle>
              <span className="mk-meta rounded-sm border border-border bg-muted/60 px-1.5 py-0.5 text-2xs">
                {s.filteredResults.length} {s.filteredResults.length === 1 ? "match" : "matches"}
              </span>
              {s.statusMsg && (
                <span className="mk-fade-in text-2xs font-medium text-emerald-700 dark:text-emerald-400">
                  ✓ {s.statusMsg}
                </span>
              )}
            </div>
            <PageDescription>
              Searching titles, notes, folder taxonomy, tags and domain intelligence.
            </PageDescription>
          </PageHeaderContent>

          <PageActions>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                s.setNewPresetName(query ? `Search: ${query}` : "My Search Preset");
                s.setNewPresetDesc(`Saved search matching ${s.filteredResults.length} bookmarks`);
                s.setSaveModalOpen(true);
              }}
              className="h-8 px-3 gap-1.5 cursor-pointer font-medium"
            >
              <Bookmark className="h-3.5 w-3.5 text-primary" />
              <span>Save as Preset</span>
            </Button>
          </PageActions>
        </PageHeader>

        {/* Live Search Query Input Bar */}
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            aria-label="Search bookmarks query"
            value={s.searchInput}
            onChange={(e) => {
              s.setSearchInput(e.target.value);
              onQueryChange?.(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onQueryChange?.(s.searchInput);
              }
            }}
            placeholder="Type search terms or operators like tag:tools, domain:github.com, is:favorite..."
            className="h-11 rounded-lg pl-10 pr-24 text-sm"
          />
          {s.searchInput && (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => {
                s.setSearchInput("");
                onQueryChange?.("");
              }}
              className="absolute right-3 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors"
              title="Clear search query"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Saved Search Presets Bar */}
        {s.savedSearchPresets.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto mk-scroll-x pb-0.5">
            <span className="mk-eyebrow shrink-0 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-amber-500" />
              <span>Presets:</span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {s.savedSearchPresets.map((p) => {
                const isSel = s.activePresetId === p.id;
                const snap = p.snapshot as SearchQuerySnapshot;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => s.handleApplySavedPreset(p)}
                    className={`h-6 px-2.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border ${
                      isSel
                        ? "bg-primary text-primary-foreground border-primary shadow-surface font-semibold"
                        : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border/80 hover:bg-secondary"
                    }`}
                    title={p.description || `Apply preset: ${p.name}`}
                  >
                    <span>{p.name}</span>
                    {snap?.query && (
                      <span className="text-3xs font-mono">({snap.query})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <SearchFacetsPanel
        referenceData={s.referenceData}
        selectedFolderId={s.selectedFolderId}
        onSelectFolderId={s.setSelectedFolderId}
        selectedDomain={s.selectedDomain}
        onSelectDomain={s.setSelectedDomain}
        selectedTag={s.selectedTag}
        onSelectTag={s.setSelectedTag}
        statusFilter={s.statusFilter}
        onSelectStatusFilter={s.setStatusFilter}
        hasActiveFacets={s.hasActiveFacets}
        onClearAllFacets={s.clearAllFacets}
      />

      {/* Results Header: Presentation View Switcher & Sort */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-foreground">Showing:</span>
          <span className="font-mono text-muted-foreground">
            {s.sortedResults.length} of {bookmarks.length} total bookmarks
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {s.viewMode === "cards" && (
            <Select
              value={s.coverStyle}
              items={[
                { value: "thumbnail", label: "Cover: Snapshot" },
                { value: "monogram", label: "Cover: Gradient" },
                { value: "icon", label: "Cover: Logo" },
              ]}
              onValueChange={(v) => v && s.setCoverStyle(v as CardCoverStyle)}
            >
              <SelectTrigger size="sm" aria-label="Card cover style" className="h-7 bg-card text-xs font-medium cursor-pointer" title="Card Cover Style">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectGroup>
                  <SelectItem value="thumbnail">Cover: Snapshot</SelectItem>
                  <SelectItem value="monogram">Cover: Gradient</SelectItem>
                  <SelectItem value="icon">Cover: Logo</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          )}

          <div className="flex items-center bg-secondary/80 p-0.5 rounded-lg border border-border text-2xs shrink-0">
            {[
              { id: "cards" as const, label: "Cards", icon: LayoutGrid },
              { id: "grid" as const, label: "Grid", icon: LayoutGrid },
              { id: "list" as const, label: "List", icon: List },
              { id: "table" as const, label: "Table", icon: TableIcon },
              { id: "compact" as const, label: "Compact", icon: Rows3 },
            ].map((v) => {
              const Icon = v.icon;
              const isSel = s.viewMode === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => s.setViewMode(v.id)}
                  className={`h-6 px-2 rounded-md font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                    isSel
                      ? "bg-card text-foreground shadow-surface font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  title={`Switch to ${v.label} layout`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              );
            })}
          </div>

          <Select
            value={s.sortBy}
            items={[
              { value: "recent", label: "Recently Visited" },
              { value: "created", label: "Recently Added" },
              { value: "visits", label: "Most Visits" },
              { value: "title", label: "Alphabetical (A-Z)" },
            ]}
            onValueChange={(v) => v && s.setSortBy(v as SearchSortBy)}
          >
            <SelectTrigger size="sm" aria-label="Sort search results" className="h-7 bg-card text-xs font-medium cursor-pointer" title="Sort search results">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectGroup>
                <SelectItem value="recent">Recently Visited</SelectItem>
                <SelectItem value="created">Recently Added</SelectItem>
                <SelectItem value="visits">Most Visits</SelectItem>
                <SelectItem value="title">Alphabetical (A-Z)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Results Display Zone */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-surface p-1">
        {s.sortedResults.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="h-12 w-12 rounded-xl bg-muted/30 border border-border text-muted-foreground mx-auto flex items-center justify-center">
              <Search className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">No matching bookmarks found</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                No bookmarks in your library match &quot;{query}&quot; with current facet filters.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              {s.hasActiveFacets && (
                <Button size="sm" variant="outline" onClick={s.clearAllFacets} className="text-xs h-8">
                  Clear Filters
                </Button>
              )}
              {onOpenAddModal && (
                <Button
                  size="sm"
                  onClick={() => onOpenAddModal(query.startsWith("http") ? query : undefined)}
                  className="text-xs h-8 gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add New Bookmark</span>
                </Button>
              )}
            </div>
          </div>
        ) : (
          <BookmarkItemsView
            items={s.sortedResults}
            mode={s.viewMode}
            cardCoverStyle={s.coverStyle}
            limit="all"
            onOpenPreview={onOpenPreview}
            onEditBookmark={onEditBookmark}
            onToggleFavorite={onToggleFavorite}
            onToggleArchive={onToggleArchive}
            onDeleteBookmark={onDeleteBookmark}
            handleSiteVisit={(bm) => {
              if (onRecordVisit) onRecordVisit(bm);
              window.open(bm.url, "_blank");
            }}
            getParentName={(bm) => {
              const folder = folders.find((f) => f.id === bm.folderId);
              return folder ? folder.name : bm.domain || "Workspace";
            }}
          />
        )}
      </div>

      <SearchSavePresetDialog
        open={s.saveModalOpen}
        onOpenChange={s.setSaveModalOpen}
        presetName={s.newPresetName}
        onPresetNameChange={s.setNewPresetName}
        presetDesc={s.newPresetDesc}
        onPresetDescChange={s.setNewPresetDesc}
        query={query}
        viewMode={s.viewMode}
        coverStyle={s.coverStyle}
        selectedFolderId={s.selectedFolderId}
        selectedDomain={s.selectedDomain}
        folders={folders}
        onSave={s.handleSaveSearchPreset}
      />
    </div>
  );
}
