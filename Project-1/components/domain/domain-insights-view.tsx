"use client";

import * as React from "react";
import { bookmarksApi, workspaceApi } from "@/lib/api";
import { clientLog } from "@/lib/logger";
import {
  ArrowLeft,
  ExternalLink,
  Folder as FolderIcon,
  Globe,
  Layers,
  RotateCcw,
  Star,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PageHeaderContent,
  PageTitle,
  PageDescription,
  PageActions,
} from "@/components/ui/page-layout";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import { formatDateTime } from "@/lib/utils";
import { DomainOverviewCharts, type DomainStatsData } from "./domain-overview-charts";

interface DomainInsightsViewProps {
  domain: string;
  folders?: FolderType[];
  onBack: () => void;
  onSelectFolder: (folderId: string) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
  onToggleFavorite?: (bm: BookmarkWithDetails) => void;
}

export function DomainInsightsView({
  domain,
  folders,
  onBack,
  onSelectFolder,
  onEditBookmark,
  onToggleFavorite,
}: DomainInsightsViewProps) {
  const [data, setData] = React.useState<DomainStatsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);
  const [activeTab, setActiveTab] = React.useState<"overview" | "graph" | "bookmarks">("overview");

  const [targetFolderId, setTargetFolderId] = React.useState<string>("");
  const [bulkTagInput, setBulkTagInput] = React.useState<string>("");
  const [isBatchOperating, setIsBatchOperating] = React.useState(false);
  const [batchMsg, setBatchMsg] = React.useState<string | null>(null);

  const handleBatchMove = async () => {
    if (!data?.bookmarks?.length || !targetFolderId) return;
    setIsBatchOperating(true);
    try {
      const ids = data.bookmarks.map((b) => b.id);
      const res = await bookmarksApi.bulkAction({
        action: "move",
        ids,
        folderId: targetFolderId === "__UNSORTED__" ? null : targetFolderId,
      });
      if (res.success) {
        setBatchMsg(`Moved ${ids.length} bookmarks to selected folder.`);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
        }
        setTimeout(() => setBatchMsg(null), 3000);
      }
    } catch (err) {
      clientLog.error("Domain batch move error:", err);
    } finally {
      setIsBatchOperating(false);
    }
  };

  const handleBatchTag = async () => {
    if (!data?.bookmarks?.length || !bulkTagInput.trim()) return;
    setIsBatchOperating(true);
    try {
      const tagName = bulkTagInput.trim().replace(/^#/, "");
      await Promise.all(
        data.bookmarks.map(async (b) => {
          const existingTags = (b.tags || []).map((t) => (typeof t === "string" ? t : t.name));
          if (!existingTags.includes(tagName)) {
            await bookmarksApi.update(b.id, { tags: [...existingTags, tagName] });
          }
        })
      );
      setBatchMsg(`Tagged ${data.bookmarks.length} bookmarks with #${tagName}.`);
      setBulkTagInput("");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("markly-workspace-updated"));
      }
      setTimeout(() => setBatchMsg(null), 3000);
    } catch (err) {
      clientLog.error("Domain batch tag error:", err);
    } finally {
      setIsBatchOperating(false);
    }
  };

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    workspaceApi
      .domainStats(domain, controller.signal)
      .then((json) => {
        if (!controller.signal.aborted && json.success) {
          setData(json.domainStats as DomainStatsData);
        } else if (!controller.signal.aborted) {
          setFetchError("Unable to load domain insights.");
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          clientLog.error("Error fetching domain stats:", err);
          setFetchError(err instanceof Error ? err.message : "Failed to load domain insights.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [domain, reloadNonce]);

  if (loading) {
    return (
      <div className="space-y-5 py-4">
        <div className="flex items-center gap-3 border-b border-border pb-5">
          <Skeleton className="h-8 w-16 rounded-md" />
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-44" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="flex-1 p-6">
        <ErrorState
          title={`Could not load insights for ${domain}`}
          description={fetchError}
          action={
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onBack} className="h-8 gap-1.5 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </Button>
              <Button size="sm" onClick={() => setReloadNonce((n) => n + 1)} className="h-8 gap-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 p-6">
        <EmptyState
          icon={<Globe className="h-4 w-4" />}
          title={`No bookmarks found for ${domain}`}
          description="Save links from this domain to unlock domain analytics and traffic trends."
          action={
            <Button variant="outline" size="sm" onClick={onBack} className="h-8 gap-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to bookmarks</span>
            </Button>
          }
        />
      </div>
    );
  }

  const healthScore =
    data.totalBookmarks > 0
      ? Math.round(((data.healthCounts.alive || 0) / data.totalBookmarks) * 100)
      : 100;

  return (
    <div className="mk-fade-in space-y-5 pb-12">
      {/* Header Bar */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="outline"
            onClick={onBack}
            className="h-8 px-2.5 text-xs text-muted-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            Back
          </Button>

          <BookmarkIcon
            src={data.iconUrl}
            domain={data.domain}
            className="h-9 w-9 rounded-lg border border-border p-1 bg-card shadow-surface"
          />

          <PageHeaderContent className="space-y-1">
            <div className="mk-eyebrow">Domain insights</div>
            <div className="flex items-center gap-2">
              <PageTitle>{data.domain}</PageTitle>
              <a
                href={`https://${data.domain}`}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-primary transition-colors"
                title="Open domain homepage"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <PageDescription>
              Complete website analytics across all library folders
            </PageDescription>
          </PageHeaderContent>
        </div>

        {/* Tab View Switcher */}
        <PageActions>
          <div className="flex items-center gap-1 rounded-md border border-border bg-muted/70 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${activeTab === "overview"
                ? "bg-card text-foreground shadow-surface font-semibold"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              Overview & Metrics
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("graph")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${activeTab === "graph"
                ? "bg-card text-foreground shadow-surface font-semibold"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <Layers className="h-3.5 w-3.5 text-primary" />
              <span>Domain Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("bookmarks")}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${activeTab === "bookmarks"
                ? "bg-card text-foreground shadow-surface font-semibold"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              Saved Pages ({data.totalBookmarks})
            </button>
          </div>
        </PageActions>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-lg border border-border bg-card p-3 shadow-surface">
          <div className="text-xs font-mono text-muted-foreground">Saved Pages</div>
          <div className="text-xl font-semibold font-mono text-foreground mt-1">{data.totalBookmarks}</div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 shadow-surface">
          <div className="text-xs font-mono text-muted-foreground">Total Visits</div>
          <div className="text-xl font-semibold font-mono text-primary mt-1">{data.totalVisits}</div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 shadow-surface">
          <div className="text-xs font-mono text-muted-foreground">Folders Stored In</div>
          <div className="text-xl font-semibold font-mono text-foreground mt-1">{data.foldersCount}</div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 shadow-surface">
          <div className="text-xs font-mono text-muted-foreground">Link Health</div>
          <div className="text-xl font-semibold font-mono text-emerald-600 dark:text-emerald-400 mt-1">{healthScore}%</div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 shadow-surface">
          <div className="text-xs font-mono text-muted-foreground">Distinct Tags</div>
          <div className="text-xl font-semibold font-mono text-foreground mt-1">{data.tagDistribution?.length || 0}</div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 shadow-surface">
          <div className="text-xs font-mono text-muted-foreground">Last Visited</div>
          <div className="text-xs font-mono text-foreground mt-2 truncate">
            {data.lastVisitedAt ? formatDateTime(data.lastVisitedAt) : "Never"}
          </div>
        </div>
      </div>

      {activeTab === "overview" && (
        <DomainOverviewCharts
          domain={domain}
          data={data}
          onSelectFolder={onSelectFolder}
          onEditBookmark={onEditBookmark}
        />
      )}

      {activeTab === "graph" && (
        <div className="space-y-3">
          <div className="text-xs text-muted-foreground">
            Interactive knowledge network centered on <strong>{domain}</strong> connecting its pages, folders, and shared tags.
          </div>
          <KnowledgeGraph
            mode="domain"
            domain={domain}
            onSelectFolder={onSelectFolder}
            onEditBookmark={onEditBookmark}
            onToggleFavorite={onToggleFavorite}
          />
        </div>
      )}

      {activeTab === "bookmarks" && (
        <div className="rounded-xl border border-border bg-card p-4 shadow-surface space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-xs text-foreground">
              All Saved Bookmarks for {domain}
            </h3>
            <span className="text-xs font-mono text-muted-foreground">{data.bookmarks.length} total</span>
          </div>

          <div className="p-3 rounded-lg border border-border bg-muted/40 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">Batch Operations:</span>
              <span className="text-muted-foreground font-mono">Apply to all {data.bookmarks.length} links</span>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              {folders && folders.length > 0 && (
                <div className="flex items-center gap-1.5 w-52">
                  <UniversalFolderSelect
                    folders={folders}
                    value={targetFolderId === "__UNSORTED__" ? null : targetFolderId}
                    onChange={(id) => setTargetFolderId(id || "__UNSORTED__")}
                    allowRoot={true}
                    rootLabel="Unsorted (Inbox)"
                    placeholder="Move all to..."
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!targetFolderId || isBatchOperating}
                    onClick={handleBatchMove}
                    className="text-xs h-7 px-2.5"
                  >
                    Move All
                  </Button>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Add tag to all..."
                  value={bulkTagInput}
                  onChange={(e) => setBulkTagInput(e.target.value)}
                  className="h-7 w-28 text-xs rounded-md border border-input bg-background px-2 text-foreground focus:outline-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!bulkTagInput.trim() || isBatchOperating}
                  onClick={handleBatchTag}
                  className="text-xs h-7 px-2.5"
                >
                  Tag All
                </Button>
              </div>
            </div>
          </div>

          {batchMsg && (
            <div className="p-2 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
              <Check className="h-3.5 w-3.5" />
              <span>{batchMsg}</span>
            </div>
          )}

          <div className="space-y-2">
            {data.bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30 hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1 truncate">
                  <BookmarkIcon src={bm.iconUrl} domain={bm.domain} className="h-5 w-5 rounded shrink-0" />
                  <div className="truncate">
                    <a
                      href={bm.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium hover:underline text-foreground text-xs block truncate"
                    >
                      {bm.title}
                    </a>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono mt-0.5">
                      <FolderIcon className="h-3 w-3 inline text-muted-foreground" />
                      <span>{bm.folderName || "Unsorted"}</span>
                      <span>·</span>
                      <span>{formatDateTime(bm.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-3">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onToggleFavorite?.(bm)}
                    className="h-7 w-7 p-0"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${bm.isFavorite ? "text-amber-500 fill-amber-500" : "text-muted-foreground"
                        }`}
                    />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditBookmark?.(bm)}
                    className="text-xs h-7 px-2"
                  >
                    Edit
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
