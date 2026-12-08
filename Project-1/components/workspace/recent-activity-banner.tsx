"use client";

import { Bookmark as BookmarkIcon, Clock, FolderTree, Globe, Activity, TrendingUp } from "lucide-react";
import type { BookmarkWithDetails } from "@/server/db/schema";
import type { WorkspaceStats } from "./workspace-types";

export function WorkspaceKpiStrip({ stats }: { stats: WorkspaceStats }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
        <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
          <span>Total Bookmarks</span>
          <BookmarkIcon className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-[-0.02em]">{stats.totalBookmarks}</span>
          <span className="text-3xs text-emerald-600 font-medium">live sync</span>
        </div>
      </div>

      <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
        <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
          <span>Folders</span>
          <FolderTree className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-[-0.02em]">{stats.totalFolders}</span>
          <span className="text-3xs text-muted-foreground">nested tree</span>
        </div>
      </div>

      <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
        <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
          <span>Added This Week</span>
          <Clock className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-[-0.02em]">{stats.addedThisWeek}</span>
          <span className="text-3xs text-muted-foreground">activity</span>
        </div>
      </div>

      <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
        <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
          <span>Top Domain</span>
          <Globe className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 flex items-baseline gap-1 truncate">
          <span className="text-sm font-semibold truncate">{stats.topDomain}</span>
        </div>
      </div>

      <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface">
        <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
          <span>Link Health</span>
          <Activity className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
            {Math.round(((stats.totalBookmarks - stats.deadLinks) / Math.max(stats.totalBookmarks, 1)) * 100)}%
          </span>
          <span className="text-3xs text-muted-foreground">{stats.deadLinks} dead link</span>
        </div>
      </div>
    </div>
  );
}

interface RecentActivityBannerProps {
  filteredBookmarks: BookmarkWithDetails[];
  totalBookmarksCount: number;
  recentDays: number;
  onChangeRecentDays: (days: number) => void;
}

export function RecentActivityBanner({
  filteredBookmarks,
  totalBookmarksCount,
  recentDays,
  onChangeRecentDays,
}: RecentActivityBannerProps) {
  const topActiveDomain = (() => {
    const map = new Map<string, number>();
    for (const b of filteredBookmarks) {
      if (b.domain) map.set(b.domain, (map.get(b.domain) || 0) + (b.visitCount || 1));
    }
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] || "None yet";
  })();

  const coveragePct =
    totalBookmarksCount > 0 ? Math.round((filteredBookmarks.length / totalBookmarksCount) * 100) : 0;

  return (
    <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden mk-fade-in space-y-0">
      <div className="p-5 border-b border-border bg-card/90">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground">Recently Visited Sites</h2>
                <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold border border-primary/20">
                  {filteredBookmarks.length} {filteredBookmarks.length === 1 ? "site" : "sites"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tracked strictly by verified user clicks and visit timestamps. Unvisited links are excluded.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-secondary/60 p-2.5 rounded-xl border border-border">
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="text-muted-foreground">Threshold:</span>
              <span className="font-mono font-semibold text-primary px-2 py-0.5 rounded bg-background border border-border/80">
                {recentDays === 1 ? "1 Day (24h)" : `${recentDays} Days`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={90}
                step={1}
                value={recentDays}
                onChange={(e) => onChangeRecentDays(Number(e.target.value))}
                className="w-28 sm:w-36 h-1.5 bg-background rounded-lg appearance-none cursor-pointer accent-primary border border-border"
                aria-label="Adjust Recency Window"
              />
              <div className="flex items-center gap-1">
                {[
                  { label: "1D", val: 1 },
                  { label: "7D", val: 7 },
                  { label: "14D", val: 14 },
                  { label: "30D", val: 30 },
                  { label: "60D", val: 60 },
                  { label: "90D", val: 90 },
                ].map((p) => (
                  <button
                    key={p.val}
                    type="button"
                    onClick={() => onChangeRecentDays(p.val)}
                    className={`px-2 py-0.5 rounded text-2xs font-mono font-semibold transition-colors cursor-pointer ${
                      recentDays === p.val
                        ? "bg-primary text-primary-foreground shadow-surface"
                        : "bg-background text-muted-foreground hover:text-foreground border border-border/60"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/20">
        <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
          <div className="flex items-center justify-between text-2xs text-muted-foreground">
            <span>Active in window</span>
            <Clock className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xl font-semibold font-mono text-foreground">{filteredBookmarks.length}</div>
          <div className="text-3xs text-muted-foreground">Sites clicked in past {recentDays}d</div>
          <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden mt-1">
            <div
              className="bg-primary h-full rounded-full transition-[width,background-color]"
              style={{
                width: `${Math.min(100, Math.round((filteredBookmarks.length / Math.max(totalBookmarksCount, 1)) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
          <div className="flex items-center justify-between text-2xs text-muted-foreground">
            <span>Library coverage</span>
            <Activity className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xl font-semibold font-mono text-primary">{coveragePct}%</div>
          <div className="text-3xs text-muted-foreground">Of total {totalBookmarksCount} bookmarks</div>
          <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden mt-1">
            <div
              className="bg-primary h-full rounded-full transition-[width,background-color]"
              style={{ width: `${Math.min(100, coveragePct)}%` }}
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
          <div className="flex items-center justify-between text-2xs text-muted-foreground">
            <span>Total clicks logged</span>
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-semibold font-mono text-emerald-500">
            {filteredBookmarks.reduce((acc, b) => acc + (b.visitCount || 0), 0)}
          </div>
          <div className="text-3xs text-muted-foreground">Verified visits in window</div>
        </div>

        <div className="p-3.5 rounded-lg border border-border bg-card shadow-surface space-y-1.5">
          <div className="flex items-center justify-between text-2xs text-muted-foreground">
            <span>Most active domain</span>
            <Globe className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <div className="text-sm font-semibold font-mono text-foreground truncate">{topActiveDomain}</div>
          <div className="text-3xs text-muted-foreground">Highest frequency site</div>
        </div>
      </div>
    </div>
  );
}
