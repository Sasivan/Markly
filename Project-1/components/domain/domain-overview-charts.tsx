"use client";

import * as React from "react";
import {
  Folder as FolderIcon,
  Tag as TagIcon,
  TrendingUp,
  Activity,
  Edit,
  Table2,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { BRAND_COLORS } from "@/lib/theme/palettes";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
} from "recharts";
import type { BookmarkWithDetails } from "@/server/db/schema";

export interface DomainStatsData {
  domain: string;
  iconUrl: string | null;
  totalBookmarks: number;
  totalVisits: number;
  foldersCount: number;
  lastVisitedAt: number | null;
  healthCounts: { alive?: number; dead?: number; pending?: number };
  folderDistribution: { id: string; name: string; count: number }[];
  timeline: { date: string; count: number }[];
  mostAccessed: BookmarkWithDetails[];
  tagDistribution: { name: string; color: string; count: number }[];
  bookmarks: BookmarkWithDetails[];
}

interface DomainOverviewChartsProps {
  domain: string;
  data: DomainStatsData;
  onSelectFolder: (folderId: string) => void;
  onEditBookmark?: (bm: BookmarkWithDetails) => void;
}

export function DomainOverviewCharts({
  domain,
  data,
  onSelectFolder,
  onEditBookmark,
}: DomainOverviewChartsProps) {
  const [showDataTable, setShowDataTable] = React.useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <Button
          type="button"
          variant={showDataTable ? "secondary" : "outline"}
          size="sm"
          onClick={() => setShowDataTable((prev) => !prev)}
          className="h-7 px-2.5 text-xs gap-1.5"
        >
          {showDataTable ? <BarChart3 className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />}
          <span>{showDataTable ? "Show charts" : "View data table"}</span>
        </Button>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Folder Distribution */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-surface space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderIcon className="h-4 w-4 text-primary" />
              <h3 className="font-semibold text-xs text-foreground">Folder Distribution</h3>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Pages per folder</span>
          </div>

          {data.folderDistribution.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">No folder data</div>
          ) : showDataTable ? (
            <div className="max-h-52 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs" aria-label={`Folder distribution for ${domain}`}>
                <thead className="border-b border-border bg-secondary/40 text-muted-foreground font-mono text-2xs">
                  <tr>
                    <th scope="col" className="px-3 py-1.5 font-medium">Folder</th>
                    <th scope="col" className="px-3 py-1.5 font-medium text-right">Saved pages</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.folderDistribution.map((row) => (
                    <tr key={row.id} className="hover:bg-accent/30">
                      <td className="px-3 py-1.5 text-foreground">
                        {row.id !== "unsorted" ? (
                          <button
                            type="button"
                            onClick={() => onSelectFolder(row.id)}
                            className="text-left hover:underline text-primary"
                          >
                            {row.name}
                          </button>
                        ) : (
                          row.name
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.folderDistribution}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                >
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload as { name: string; count: number };
                        return (
                          <div className="rounded-lg border border-border bg-popover p-2 text-xs shadow-surface">
                            <span className="font-semibold text-popover-foreground">{d.name}</span>
                            <span className="text-primary font-mono block">{d.count} saved pages</span>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="var(--primary)"
                    radius={[0, 4, 4, 0]}
                    cursor="pointer"
                    onClick={(entry) => {
                      const row = entry as { id?: string } | undefined;
                      if (row?.id && row.id !== "unsorted") onSelectFolder(row.id);
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 2. Addition Timeline */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-surface space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h3 className="font-semibold text-xs text-foreground">Addition History</h3>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Bookmarks added over time</span>
          </div>

          {data.timeline.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">No timeline data</div>
          ) : showDataTable ? (
            <div className="max-h-52 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs" aria-label={`Addition history for ${domain}`}>
                <thead className="border-b border-border bg-secondary/40 text-muted-foreground font-mono text-2xs">
                  <tr>
                    <th scope="col" className="px-3 py-1.5 font-medium">Date</th>
                    <th scope="col" className="px-3 py-1.5 font-medium text-right">Added</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.timeline.map((row) => (
                    <tr key={row.date} className="hover:bg-accent/30">
                      <td className="px-3 py-1.5 text-foreground font-mono">{row.date}</td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.timeline} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="domainTimelineGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={BRAND_COLORS.blueDark} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={BRAND_COLORS.blueDark} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.06} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload as { date: string; count: number };
                        return (
                          <div className="rounded-lg border border-border bg-popover p-2 text-xs shadow-surface">
                            <span className="font-semibold text-popover-foreground block">{d.date}</span>
                            <span className="text-primary font-mono font-medium">{d.count} added</span>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke={BRAND_COLORS.blueDark}
                    strokeWidth={2}
                    fill="url(#domainTimelineGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Most Accessed Pages & Associated Tags */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-border bg-card p-4 shadow-surface space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-semibold text-xs text-foreground">Most Accessed Pages</h3>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Ranked by visits</span>
          </div>

          <div className="space-y-2">
            {data.mostAccessed.slice(0, 5).map((bm) => (
              <div
                key={bm.id}
                className="flex items-center justify-between p-2 rounded-lg border border-border bg-muted/30 text-xs hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 truncate min-w-0">
                  <BookmarkIcon src={bm.iconUrl} domain={bm.domain} className="h-4 w-4 rounded" />
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate font-medium hover:underline text-foreground"
                  >
                    {bm.title}
                  </a>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="font-mono text-xs text-muted-foreground">{bm.visitCount || 0} visits</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onEditBookmark?.(bm)}
                    className="h-6 w-6 p-0"
                    title="Edit bookmark"
                  >
                    <Edit className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-surface space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TagIcon className="h-4 w-4 text-primary" />
              <h3 className="font-semibold text-xs text-foreground">Tags & Categories</h3>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Topics associated with {domain}</span>
          </div>

          {data.tagDistribution.length === 0 ? (
            <div className="h-32 flex items-center justify-center text-xs text-muted-foreground">
              No tags added to bookmarks from this domain yet.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 pt-1">
              {data.tagDistribution.map((t) => (
                <span
                  key={t.name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium border border-border/40"
                  style={{ backgroundColor: `${t.color}15`, color: t.color }}
                >
                  <span>#{t.name}</span>
                  <span className="opacity-75">({t.count})</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
