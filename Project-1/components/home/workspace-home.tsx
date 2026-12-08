"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bookmark,
  Compass,
  ExternalLink,
  Folder as FolderIcon,
  Globe,
  Hash,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, PageHeaderContent, PageTitle, PageDescription, PageActions } from "@/components/ui/page-layout";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { HomeLayoutModal } from "./home-layout-modal";
import { UniversalVisualBuilderModal } from "@/components/viz/universal-visual-builder-modal";
import { UniversalPresetHub } from "@/components/presets/universal-preset-hub";
import type { Folder, FolderTreeNode, BookmarkWithDetails } from "@/server/db/schema";
import { useAuth } from "@/components/auth/auth-context";
import { useWorkspaceHome } from "./use-workspace-home";
import { HomeCustomWidgetRenderer } from "./home-custom-widget-renderer";
import { HomeBuiltinWidgetRenderer } from "./home-builtin-widget-renderer";

interface WorkspaceHomeProps {
  bookmarks: BookmarkWithDetails[];
  folders: Folder[];
  folderTree: FolderTreeNode[];
  onSelectFolder: (folderId: string | null, isParent?: boolean) => void;
  onSelectView: (
    view: "home" | "all" | "collections" | "visuals" | "favorites" | "recent" | "unsorted" | "archive" | "database"
  ) => void;
  onSelectDomain?: (domain: string) => void;
  onSelectTag?: (tag: string | null) => void;
  onOpenAddModal: () => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
  onRefreshData?: () => void;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
  onDeleteBookmark?: (id: string, title?: string) => void;
  onToggleArchive?: (bm: BookmarkWithDetails) => void;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onSearchJump?: (query: string) => void;
  onOpenCleanupWizard?: () => void;
  onOpenShortcuts?: () => void;
}

export function WorkspaceHome({
  bookmarks,
  folders,
  onSelectFolder,
  onSelectView,
  onSelectDomain,
  onSelectTag,
  onOpenAddModal,
  onEditBookmark,
  onToggleFavorite,
  onRefreshData,
  onRecordVisit,
  onDeleteBookmark,
  onToggleArchive,
  onOpenPreview,
  onSearchJump,
}: WorkspaceHomeProps) {
  const { user } = useAuth();
  const h = useWorkspaceHome({ bookmarks, folders, onRefreshData, onRecordVisit });
  const visibleWidgets = h.homeWidgets.filter((w) => w.visible);

  const jumpSearch = () => {
    if (onSearchJump) {
      onSearchJump(h.homeSearch.trim());
    } else {
      onSelectFolder(null);
      onSelectView("all");
    }
  };

  return (
    <div className="mk-fade-in space-y-5 pb-10">
      <div className="border-b border-border pb-5">
        <PageHeader bordered={false} className="lg:flex-row lg:items-end">
          <PageHeaderContent className="space-y-2">
            <div className="flex items-center gap-2 mk-eyebrow" suppressHydrationWarning>
              <Compass className="h-3 w-3" />
              <span>Workspace overview</span>
              <span className="h-1 w-1 rounded-full bg-border-strong" aria-hidden="true" />
              <span className="font-mono text-2xs normal-case tracking-normal text-muted-foreground">
                {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
              </span>
            </div>
            <PageTitle>Markly workspace</PageTitle>
            <PageDescription>
              Your central research library — jump into collections, re-read recent discoveries, or file what is still unsorted.
            </PageDescription>
          </PageHeaderContent>

          <PageActions>
            <Button onClick={onOpenAddModal} className="h-8 px-3 rounded-md text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>Add Bookmark</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                onSelectFolder(null);
                onSelectView("all");
              }}
              className="h-8 px-3 rounded-md text-xs gap-1.5"
            >
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Browse All Sites ({h.totalCount})</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                h.setEditingUniversalConfig(null);
                h.setUniversalModalOpen(true);
              }}
              className="h-8 px-2.5 rounded-md text-xs gap-1.5 text-muted-foreground"
              title="Add a custom visual chart, Observable plot, or site collection to your homepage"
            >
              <BarChart3 className="h-3.5 w-3.5 text-primary" />
              <span>Add Visual</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => h.setLayoutModalOpen(true)}
              className="h-8 px-2.5 rounded-md text-xs gap-1.5 text-muted-foreground"
              title="Customize widget order, visibility and column layout"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Layout</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => h.setPresetHubOpen(true)}
              className="h-8 px-2.5 rounded-md text-xs gap-1.5 text-muted-foreground"
              title="Open Universal Presets & Layout Hub to switch, save, and delete presets"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>Presets</span>
            </Button>
          </PageActions>
        </PageHeader>

        <div className="grid grid-cols-2 sm:grid-cols-4 mt-5 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:divide-x sm:divide-y-0">
          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("all");
            }}
            className="flex items-center gap-3 p-3.5 hover:bg-secondary/40 cursor-pointer transition-colors text-left group"
            title="View all active bookmarks"
          >
            <div className="h-7 w-7 rounded-md bg-secondary/70 border border-border/50 flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
              <Bookmark className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums tracking-[-0.02em] text-foreground">{h.totalCount}</div>
              <div className="text-xs text-muted-foreground">Active bookmarks</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("collections");
            }}
            className="flex items-center gap-3 p-3.5 hover:bg-secondary/40 cursor-pointer transition-colors text-left group"
            title="Browse folder collections"
          >
            <div className="h-7 w-7 rounded-md bg-secondary/70 border border-border/50 flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
              <FolderIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums tracking-[-0.02em] text-foreground">{h.folderCollectionsCount}</div>
              <div className="text-xs text-muted-foreground">Folder collections</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("all");
            }}
            className="flex items-center gap-3 p-3.5 hover:bg-secondary/40 cursor-pointer transition-colors text-left group"
            title="Inspect link health"
          >
            <div className="h-7 w-7 rounded-md bg-secondary/70 border border-border/50 flex items-center justify-center text-muted-foreground group-hover:text-emerald-600 transition-colors">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums tracking-[-0.02em] text-foreground">{h.healthPercent}%</div>
              <div className="text-xs text-muted-foreground">Reachable &amp; healthy</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectFolder(null);
              onSelectView("favorites");
            }}
            className="flex items-center gap-3 p-3.5 hover:bg-secondary/40 cursor-pointer transition-colors text-left group"
            title="Open starred favorites"
          >
            <div className="h-7 w-7 rounded-md bg-secondary/70 border border-border/50 flex items-center justify-center text-muted-foreground group-hover:text-amber-600 transition-colors">
              <Star className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums tracking-[-0.02em] text-foreground">{h.totalFavoritesCount}</div>
              <div className="text-xs text-muted-foreground">Starred favorites</div>
            </div>
          </button>
        </div>

        <div className="mt-5">
          <div className="relative">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3 pointer-events-none" />
            <input
              id="markly-home-search-input"
              type="text"
              value={h.homeSearch}
              onChange={(e) => h.setHomeSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && h.homeSearch.trim()) jumpSearch();
              }}
              placeholder={`Search entire library (${bookmarks.length} bookmarks, tags, URLs, notes... Press Enter to view in table or / to focus)`}
              className="w-full h-10 pl-9 pr-28 text-xs rounded-lg border border-input bg-card text-foreground placeholder:text-muted-foreground shadow-surface hover:border-border-strong focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/20 transition-[border-color,box-shadow]"
            />
            {h.homeSearch.trim() && (
              <button
                type="button"
                onClick={jumpSearch}
                className="absolute right-1.5 top-1.5 h-7 px-2.5 text-xs rounded-sm bg-primary hover:bg-primary/90 text-primary-foreground font-medium cursor-pointer transition-colors flex items-center gap-1"
              >
                <span>Search All</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {h.homeSearchResults.length > 0 && (
            <div className="mt-2 mk-menu space-y-0.5">
              <div className="px-2 py-1 text-2xs font-semibold text-muted-foreground flex items-center justify-between border-b border-border/60 pb-1">
                <span>Matching bookmarks across database ({h.homeSearchResults.length})</span>
                <button type="button" onClick={jumpSearch} className="text-primary hover:underline cursor-pointer font-medium text-2xs">
                  View all results in Table →
                </button>
              </div>
              {h.homeSearchResults.slice(0, 5).map((bm) => (
                <div
                  key={bm.id}
                  className="relative flex items-center justify-between rounded-sm p-2 hover:bg-accent transition-colors gap-3"
                >
                  <button
                    type="button"
                    onClick={() => (onOpenPreview ? onOpenPreview(bm) : onEditBookmark?.(bm))}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <BookmarkIcon src={bm.iconUrl} domain={bm.domain} alt={bm.title} className="h-4 w-4 rounded flex-shrink-0" />
                    <span className="block truncate">
                      <span className="block text-xs font-medium text-foreground truncate hover:text-primary">{bm.title}</span>
                      <span className="block text-2xs text-muted-foreground font-mono truncate">{bm.url}</span>
                    </span>
                  </button>
                  <div className="relative z-10 flex items-center gap-1.5 flex-shrink-0">
                    {bm.tags?.slice(0, 2).map((t) => (
                      <span key={t.id} className="text-3xs px-1.5 py-0.5 rounded bg-secondary text-muted-foreground font-mono">
                        #{t.name}
                      </span>
                    ))}
                    <button
                      type="button"
                      aria-label={`Open ${bm.title} in new tab`}
                      className="p-0.5 rounded text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => {
                        h.handleSiteVisit(bm);
                        window.open(bm.url, "_blank");
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {bookmarks.length === 0 && (
        <div className="rounded-xl border border-dashed border-border-strong bg-card/50 p-10 text-center space-y-4">
          <div className="mx-auto h-11 w-11 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground">
            <Bookmark className="h-6 w-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-semibold text-foreground">
              {user ? "Your Cloud Database is Ready & Clean" : "Welcome to Markly"}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {user
                ? "You are signed in with a fresh personal database synced with Supabase. Add your first bookmark or import existing bookmarks to get started."
                : "You are browsing in guest mode. Add bookmarks to test locally, or sign in to sync your library across devices permanently."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button onClick={onOpenAddModal} className="bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs h-8 px-3 rounded-lg cursor-pointer shadow-surface gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Bookmark</span>
            </Button>
          </div>
        </div>
      )}

      {visibleWidgets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground space-y-3">
          <p className="text-sm font-medium text-foreground">All dashboard widgets are currently hidden or removed.</p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You can restore default widgets, customize your layout, or import rich visual charts from the Visuals Studio.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => h.setLayoutModalOpen(true)} className="text-xs cursor-pointer">
              Customize Layout
            </Button>
            <Button size="sm" onClick={() => onSelectView("visuals")} className="text-xs bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Import from Visuals Studio</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 w-full items-start [grid-auto-flow:dense]">
          {visibleWidgets.map((widget, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === visibleWidgets.length - 1;
            const isCustomOrStudio =
              widget.kind === "studio" ||
              widget.kind === "custom" ||
              widget.id.startsWith("custom:") ||
              widget.id.startsWith("studio_") ||
              Boolean(widget.category) ||
              Boolean(widget.siteConfig) ||
              Boolean(widget.plotConfig) ||
              Boolean(widget.chartConfig) ||
              Boolean(widget.intelConfig);

            if (isCustomOrStudio) {
              return (
                <HomeCustomWidgetRenderer
                  key={widget.id}
                  widget={widget}
                  bookmarks={bookmarks}
                  folders={folders}
                  topTags={h.topTags}
                  widgetViews={h.widgetViews}
                  widgetItemLimits={h.widgetItemLimits}
                  isFirst={isFirst}
                  isLast={isLast}
                  onColSpanChange={h.handleWidgetColSpanChange}
                  onRowSpanChange={h.handleWidgetRowSpanChange}
                  onToggleSpan={h.handleToggleWidgetSpan}
                  onMove={h.handleMoveWidget}
                  onDragStart={h.handleWidgetDragStart}
                  onDragOver={h.handleWidgetDragOver}
                  onDrop={h.handleWidgetDrop}
                  onSetWidgetView={h.handleSetWidgetView}
                  onSetWidgetLimit={h.handleSetWidgetLimit}
                  onEditWidget={h.handleEditCustomWidget}
                  onDuplicateWidget={h.handleDuplicateCustomWidget}
                  onDeleteWidget={h.handleDeleteCustomWidget}
                  onSelectFolder={onSelectFolder}
                  onSelectView={onSelectView}
                  onSelectDomain={onSelectDomain}
                  onSelectTag={onSelectTag}
                  onOpenPreview={onOpenPreview}
                  onEditBookmark={onEditBookmark}
                  onToggleFavorite={onToggleFavorite}
                  onToggleArchive={onToggleArchive}
                  onDeleteBookmark={onDeleteBookmark}
                />
              );
            }

            return (
              <HomeBuiltinWidgetRenderer
                key={widget.id}
                widget={widget}
                bookmarks={bookmarks}
                folders={folders}
                quickAccessList={h.quickAccessList}
                recentlyVisited={h.recentlyVisited}
                favorites={h.favorites}
                unorganized={h.unsortedBookmarks}
                topTags={h.topTags}
                totalCount={h.totalCount}
                totalFavoritesCount={h.totalFavoritesCount}
                totalUnsortedCount={h.unsortedBookmarks.length}
                inactiveThreshold={h.inactiveThreshold}
                onChangeThreshold={h.setInactiveThreshold}
                widgetViews={h.widgetViews}
                widgetItemLimits={h.widgetItemLimits}
                isFirst={isFirst}
                isLast={isLast}
                onColSpanChange={h.handleWidgetColSpanChange}
                onRowSpanChange={h.handleWidgetRowSpanChange}
                onToggleSpan={h.handleToggleWidgetSpan}
                onMove={h.handleMoveWidget}
                onDragStart={h.handleWidgetDragStart}
                onDragOver={h.handleWidgetDragOver}
                onDrop={h.handleWidgetDrop}
                onSetWidgetView={h.handleSetWidgetView}
                onSetWidgetLimit={h.handleSetWidgetLimit}
                onEditBuiltinWidget={h.handleEditBuiltinWidget}
                onDeleteWidget={h.handleDeleteCustomWidget}
                onSelectFolder={onSelectFolder}
                onSelectView={onSelectView}
                onSelectDomain={onSelectDomain}
                onSelectTag={onSelectTag}
                onOpenPreview={onOpenPreview}
                onEditBookmark={onEditBookmark}
                onToggleFavorite={onToggleFavorite}
                onToggleArchive={onToggleArchive}
                onDeleteBookmark={onDeleteBookmark}
                handleSiteVisit={h.handleSiteVisit}
                formatTimeAgo={h.formatTimeAgo}
                getParentName={h.getParentName}
              />
            );
          })}
        </div>
      )}

      {h.topTags.length > 0 && !h.homeWidgets.some((w) => w.id === "tags" && w.visible) && (
        <section className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded bg-secondary text-muted-foreground flex items-center justify-center">
              <Tag className="h-3.5 w-3.5" />
            </div>
            <h2 className="text-sm font-semibold text-foreground">Workspace Topics &amp; Tags</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {h.topTags.map((tag) => (
              <button
                key={tag.name}
                type="button"
                onClick={() => {
                  onSelectTag?.(tag.name);
                  onSelectFolder(null);
                  onSelectView("all");
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-border bg-card hover:border-border-strong hover:bg-muted/40 transition-colors cursor-pointer group"
              >
                <Hash className="h-3 w-3 text-muted-foreground" />
                <span className="text-foreground group-hover:text-primary transition-colors">{tag.name}</span>
                <span className="text-xs bg-secondary text-muted-foreground px-1.5 py-0.5 rounded font-mono tabular-nums">
                  {tag.count}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <HomeLayoutModal
        open={h.layoutModalOpen}
        onOpenChange={h.setLayoutModalOpen}
        widgets={h.homeWidgets}
        onSaveWidgets={h.handleSaveWidgets}
        onResetDefaults={h.handleResetWidgets}
      />

      <UniversalVisualBuilderModal
        open={h.universalModalOpen}
        onOpenChange={h.setUniversalModalOpen}
        initialConfig={h.editingUniversalConfig}
        bookmarks={bookmarks}
        folders={folders}
        onSave={h.handleSaveUniversalVisual}
        destinationName="Dashboard Home"
        destinationType="home"
      />

      <UniversalPresetHub
        open={h.presetHubOpen}
        onOpenChange={h.setPresetHubOpen}
        activeCategory="home"
      />

      {h.homeNotice && (
        <div className="fixed bottom-6 right-6 z-toast bg-destructive text-destructive-foreground px-4 py-2.5 rounded-xl shadow-raised text-xs font-semibold flex items-center gap-2 mk-fade-in">
          <AlertCircle className="h-4 w-4" />
          <span>{h.homeNotice}</span>
        </div>
      )}
    </div>
  );
}
