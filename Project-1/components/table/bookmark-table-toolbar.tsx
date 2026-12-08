"use client";

import * as React from "react";
import type { SortingState, VisibilityState } from "@tanstack/react-table";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Globe,
  Kanban,
  LayoutGrid,
  List,
  Rows3,
  Search,
  Sliders,
  SlidersHorizontal,
  Table as TableIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FilterGroup, PageToolbar, SearchToolbar } from "@/components/ui/page-layout";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Folder as FolderType } from "@/server/db/schema";
import {
  TABLE_COLUMN_OPTIONS,
  type BookmarkTableViewMode,
  type CardFallbackMode,
  type ColumnFilterRule,
} from "./bookmark-table-types";
import { BookmarkTableFilterPopover, formatFilterChipLabel } from "./bookmark-table-filter-popover";

interface BookmarkTableToolbarProps {
  globalFilter: string;
  onGlobalFilterChange: (val: string) => void;
  onSearchChange?: (val: string) => void;
  filterMenuOpen: boolean;
  onFilterMenuOpenChange: (open: boolean) => void;
  viewMenuOpen: boolean;
  onViewMenuOpenChange: (open: boolean) => void;
  columnFilters: ColumnFilterRule[];
  onSaveColumnFilters: (filters: ColumnFilterRule[]) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  filteredCount: number;
  folders: FolderType[];
  sorting: SortingState;
  onSortingChange: (sorting: SortingState) => void;
  isCustomView: boolean;
  onToggleCustomSync: () => void;
  viewMode: BookmarkTableViewMode;
  onViewModeChange: (mode: BookmarkTableViewMode) => void;
  cardFallbackMode: CardFallbackMode;
  onCardFallbackChange: (mode: CardFallbackMode) => void;
  columnVisibility: VisibilityState;
  onToggleColumn: (colId: string, isVisible: boolean) => void;
}

export function BookmarkTableToolbar({
  globalFilter,
  onGlobalFilterChange,
  onSearchChange,
  filterMenuOpen,
  onFilterMenuOpenChange,
  viewMenuOpen,
  onViewMenuOpenChange,
  columnFilters,
  onSaveColumnFilters,
  statusFilter,
  onStatusFilterChange,
  filteredCount,
  folders,
  sorting,
  onSortingChange,
  isCustomView,
  onToggleCustomSync,
  viewMode,
  onViewModeChange,
  cardFallbackMode,
  onCardFallbackChange,
  columnVisibility,
  onToggleColumn,
}: BookmarkTableToolbarProps) {
  return (
    <>
      <PageToolbar>
        <SearchToolbar className="min-w-70 max-w-xl">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5 pointer-events-none" />
            <Input
              id="markly-global-search-input"
              data-markly-search-input="true"
              type="text"
              placeholder="Search title, description, domain, tags, URL... (/ to focus)"
              value={globalFilter}
              onChange={(e) => {
                onGlobalFilterChange(e.target.value);
                onSearchChange?.(e.target.value);
              }}
              className="pl-8 pr-7 text-xs h-8 bg-background border-border"
            />
            {globalFilter && (
              <button
                type="button"
                onClick={() => {
                  onGlobalFilterChange("");
                  onSearchChange?.("");
                }}
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground cursor-pointer text-xs"
                title="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <BookmarkTableFilterPopover
            open={filterMenuOpen}
            onOpenChange={onFilterMenuOpenChange}
            columnFilters={columnFilters}
            onSaveColumnFilters={onSaveColumnFilters}
            statusFilter={statusFilter}
            onStatusFilterChange={onStatusFilterChange}
            filteredCount={filteredCount}
            folders={folders}
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="text-xs h-8 gap-1.5 px-3 cursor-pointer"
                title="Notion Sort Menu"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>Sort</span>
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuLabel className="text-xs">Sort By</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {[
                { id: "createdAt", label: "Date Added" },
                { id: "title", label: "Title (A-Z)" },
                { id: "domain", label: "Domain (A-Z)" },
                { id: "visitCount", label: "Visit Count" },
                { id: "lastVisitedAt", label: "Last Visited" },
              ].map((opt) => {
                const currentSort = sorting[0];
                const isSelected = currentSort?.id === opt.id;
                return (
                  <DropdownMenuItem
                    key={opt.id}
                    onClick={() => {
                      const desc = isSelected ? !currentSort.desc : true;
                      onSortingChange([{ id: opt.id, desc }]);
                    }}
                    className={`justify-between text-xs ${
                      isSelected ? "bg-accent text-accent-foreground font-semibold" : ""
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && (
                      <span className="text-3xs font-mono text-primary">
                        {currentSort.desc ? "↓ Desc" : "↑ Asc"}
                      </span>
                    )}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </SearchToolbar>

        <FilterGroup>
          <Button
            type="button"
            size="sm"
            variant={isCustomView ? "secondary" : "outline"}
            onClick={onToggleCustomSync}
            className={`h-8 px-2 text-xs gap-1.5 cursor-pointer transition-colors ${
              isCustomView
                ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/20"
                : "text-muted-foreground hover:text-foreground"
            }`}
            title={
              isCustomView
                ? "Custom View (Isolated to this page/folder). Click to switch back to Universal Sync."
                : "Universal View (Synced across all folders). Click to make this view independent."
            }
          >
            {isCustomView ? (
              <>
                <Sliders className="h-3.5 w-3.5 text-primary" />
                <span className="hidden md:inline text-2xs font-medium">Custom</span>
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="hidden md:inline text-2xs font-medium">Universal</span>
              </>
            )}
          </Button>

          <Popover open={viewMenuOpen} onOpenChange={onViewMenuOpenChange}>
            <PopoverTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="text-xs h-8 gap-1.5 px-2.5 cursor-pointer"
                title="Select view mode and customize layout properties"
              >
                {viewMode === "table" && <TableIcon className="h-3.5 w-3.5 text-primary" />}
                {viewMode === "board" && <Kanban className="h-3.5 w-3.5 text-primary" />}
                {viewMode === "cards" && <LayoutGrid className="h-3.5 w-3.5 text-primary" />}
                {viewMode === "list" && <List className="h-3.5 w-3.5 text-primary" />}
                {viewMode === "compact" && <Rows3 className="h-3.5 w-3.5 text-primary" />}
                <span className="capitalize font-medium">{viewMode}</span>
                <ChevronDown className="h-3 w-3 text-muted-foreground ml-0.5" />
              </Button>
            </PopoverTrigger>

            <PopoverContent align="end" className="w-64 p-2 text-xs space-y-1.5">
              <div className="px-2 py-1 text-2xs font-semibold text-muted-foreground flex items-center justify-between border-b border-border pb-1.5">
                <span>Layout View Mode</span>
                <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-primary font-medium">
                  {isCustomView ? "Page Custom" : "Universal"}
                </span>
              </div>

              <div className="space-y-0.5">
                {(
                  [
                    { id: "table", label: "Table", icon: TableIcon, desc: "Spreadsheet with sort, filters & editing" },
                    { id: "board", label: "Board", icon: Kanban, desc: "Kanban columns grouped by status" },
                    { id: "cards", label: "Cards", icon: LayoutGrid, desc: "Visual gallery with cover snapshots" },
                    { id: "list", label: "List", icon: List, desc: "Clean document rows for scanning" },
                    { id: "compact", label: "Compact", icon: Rows3, desc: "Ultra-dense space-saving rows" },
                  ] as const
                ).map((v) => {
                  const Icon = v.icon;
                  const isSel = viewMode === v.id;
                  return (
                    <div key={v.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          onViewModeChange(v.id);
                          if (v.id !== "cards") onViewMenuOpenChange(false);
                        }}
                        className={`w-full flex items-start gap-2.5 px-2 py-1.5 rounded-sm text-left transition-colors cursor-pointer ${
                          isSel ? "bg-primary/10 text-primary font-medium" : "text-foreground hover:bg-accent"
                        }`}
                      >
                        <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${isSel ? "text-primary" : "text-muted-foreground"}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs">{v.label}</span>
                            {isSel && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                          </div>
                          <p className="text-3xs text-muted-foreground truncate">{v.desc}</p>
                        </div>
                      </button>

                      {v.id === "cards" && isSel && (
                        <div className="ml-6 mr-2 my-1 space-y-1 rounded-sm bg-secondary/50 p-1.5">
                          <div className="mk-eyebrow flex items-center justify-between">
                            <span>3 Card Variations</span>
                            <span className="capitalize text-primary font-mono">{cardFallbackMode}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                { id: "thumbnail", label: "Snapshot" },
                                { id: "monogram", label: "Gradient" },
                                { id: "icon", label: "Logo" },
                              ] as const
                            ).map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCardFallbackChange(s.id);
                                  if (viewMode !== "cards") onViewModeChange("cards");
                                }}
                                className={`px-1 py-1 rounded text-3xs font-medium border text-center cursor-pointer transition-colors ${
                                  cardFallbackMode === s.id
                                    ? "bg-primary text-primary-foreground border-primary font-semibold"
                                    : "bg-background text-foreground border-border hover:bg-secondary"
                                }`}
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-border pt-1.5 mt-1 px-2 space-y-1.5">
                <div className="mk-eyebrow">View Properties</div>

                {viewMode === "cards" && (
                  <div className="space-y-1">
                    <span className="text-2xs text-muted-foreground">Card Cover Style:</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "thumbnail", label: "Snapshot" },
                          { id: "icon", label: "Logo" },
                          { id: "monogram", label: "Gradient" },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onCardFallbackChange(s.id)}
                          className={`px-1.5 py-1 rounded text-3xs font-medium border text-center cursor-pointer transition-colors ${
                            cardFallbackMode === s.id
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-secondary/50 text-foreground border-border hover:bg-secondary"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(viewMode === "table" || viewMode === "compact") && (
                  <div className="flex items-center justify-between text-2xs py-0.5">
                    <span className="text-muted-foreground">Dense Rows</span>
                    <span className="text-3xs font-mono text-primary font-medium">Auto-fitted</span>
                  </div>
                )}

                {viewMode === "board" && (
                  <div className="flex items-center justify-between text-2xs py-0.5">
                    <span className="text-muted-foreground">Grouping</span>
                    <span className="text-3xs font-mono text-primary font-medium">Status &amp; Health</span>
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="text-xs h-8 gap-1.5 px-3 cursor-pointer"
                title="Choose visible table columns"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Columns</span>
              </Button>
            </PopoverTrigger>

            <PopoverContent align="end" className="w-52 p-2 text-xs space-y-1">
              <div className="font-semibold px-2 py-1 text-xs text-foreground border-b border-border mb-1 flex items-center justify-between">
                <span>Toggle Columns</span>
                <span className="text-3xs text-muted-foreground font-mono">Persisted</span>
              </div>
              {TABLE_COLUMN_OPTIONS.map((col) => {
                const isVisible = columnVisibility[col.id] !== false;
                return (
                  <label
                    key={col.id}
                    className="flex items-center justify-between rounded-sm px-2 py-1.5 cursor-pointer text-xs transition-colors hover:bg-accent"
                  >
                    <span className="text-foreground">{col.label}</span>
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(e) => onToggleColumn(col.id, e.target.checked)}
                      className="rounded text-primary h-3.5 w-3.5 accent-primary cursor-pointer"
                    />
                  </label>
                );
              })}
            </PopoverContent>
          </Popover>
        </FilterGroup>
      </PageToolbar>

      {columnFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
          <span className="text-2xs text-muted-foreground font-medium mr-1">Active filters:</span>
          {columnFilters.map((rule) => (
            <span
              key={rule.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 text-xs font-medium"
            >
              <span>{formatFilterChipLabel(rule, folders)}</span>
              <button
                type="button"
                onClick={() => onSaveColumnFilters(columnFilters.filter((f) => f.id !== rule.id))}
                className="hover:text-primary-foreground hover:bg-primary/40 rounded p-0.5 transition-colors cursor-pointer"
                title="Remove filter"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onSaveColumnFilters([])}
            className="text-2xs text-muted-foreground hover:text-foreground cursor-pointer underline ml-1"
          >
            Clear all
          </button>
        </div>
      )}
    </>
  );
}
