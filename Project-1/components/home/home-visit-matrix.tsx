"use client";

import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import { WORKSPACE_RECENCY_COLORS } from "@/lib/theme/palettes";
import type { BookmarkWithDetails } from "@/server/db/schema";

interface SpectrumDot {
  bookmark: BookmarkWithDetails;
  x: number;
  y: number;
  color: string;
  timeAgoLabel: string;
  daysAgo: number;
  isInactive: boolean;
}

export function computeSpectrumData(bookmarks: BookmarkWithDetails[], inactiveThreshold: number) {
  const now = Math.floor(Date.now() / 3600000) * 3600000;
  const unarchived = bookmarks.filter((b) => !b.isArchived);
  const isHourly = inactiveThreshold === 1;

  const lanes = [
    { id: "24h", label: isHourly ? "< 6h" : "Past 24h", minDays: 0, center: 100, color: WORKSPACE_RECENCY_COLORS.recent24h },
    { id: "7d", label: isHourly ? "6 - 12h" : "2 - 7 Days", minDays: 1, center: 300, color: WORKSPACE_RECENCY_COLORS.recent7d },
    { id: "14d", label: isHourly ? "12 - 18h" : "8 - 14 Days", minDays: 7, center: 500, color: WORKSPACE_RECENCY_COLORS.recent14d },
    { id: "30d", label: isHourly ? "18 - 24h" : "15 - 30 Days", minDays: 14, center: 700, color: WORKSPACE_RECENCY_COLORS.recent30d },
    { id: "dormant", label: isHourly ? "24h+ (Dormant)" : `${inactiveThreshold}d+ (Dormant)`, minDays: inactiveThreshold, center: 900, color: WORKSPACE_RECENCY_COLORS.dormant },
  ];

  const timeMarkers = lanes.map((l) => ({
    val: l.minDays,
    label: l.label,
    xPercent: (l.center / 1000) * 100,
  }));

  const gridLines = [200, 400, 600, 800].map((xVal) => ({
    xPercent: (xVal / 1000) * 100,
    isMajor: true,
  }));

  const laneBuckets: Record<string, BookmarkWithDetails[]> = {
    "24h": [],
    "7d": [],
    "14d": [],
    "30d": [],
    dormant: [],
  };

  unarchived.forEach((bm) => {
    const lastTime = bm.lastClickedAt || bm.lastVisitedAt;
    if (!lastTime) {
      laneBuckets.dormant.push(bm);
      return;
    }
    const diffMs = Math.max(0, now - lastTime);
    const daysAgo = diffMs / (1000 * 60 * 60 * 24);
    if (daysAgo >= inactiveThreshold) laneBuckets.dormant.push(bm);
    else if (daysAgo < 1) laneBuckets["24h"].push(bm);
    else if (daysAgo < 7) laneBuckets["7d"].push(bm);
    else if (daysAgo < 14) laneBuckets["14d"].push(bm);
    else laneBuckets["30d"].push(bm);
  });

  const dots: SpectrumDot[] = [];
  lanes.forEach((lane) => {
    const items = laneBuckets[lane.id] || [];
    const cols = 5;
    const colSpacing = 26;
    const rowSpacing = 22;
    const startX = lane.center - ((cols - 1) * colSpacing) / 2;
    const startY = 32;

    items.forEach((bm, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = Number((startX + col * colSpacing).toFixed(1));
      const y = Number(Math.min(145, startY + row * rowSpacing).toFixed(1));
      const lastTime = bm.lastClickedAt || bm.lastVisitedAt;
      const diffMs = lastTime ? Math.max(0, now - lastTime) : Infinity;
      const daysAgo = lastTime ? Math.floor(diffMs / (1000 * 60 * 60 * 24)) : 999;
      const hoursAgo = lastTime ? Math.floor(diffMs / (1000 * 60 * 60)) : 9999;

      let timeAgoLabel = "";
      if (!lastTime) timeAgoLabel = "Never clicked";
      else if (daysAgo < 1) timeAgoLabel = hoursAgo < 1 ? "< 1h ago" : `${hoursAgo}h ago`;
      else timeAgoLabel = `${daysAgo}d ago`;

      dots.push({
        bookmark: bm,
        x,
        y,
        color: lane.color,
        timeAgoLabel,
        daysAgo,
        isInactive: lane.id === "dormant",
      });
    });
  });

  const inactiveCount = laneBuckets.dormant.length;
  const totalUnarchived = Math.max(1, unarchived.length);
  const distributionTiers = lanes.map((l) => {
    const count = (laneBuckets[l.id] || []).length;
    return {
      id: l.id,
      label: l.label,
      color: l.color,
      count,
      percent: Math.round((count / totalUnarchived) * 100),
    };
  });

  return { isHourly, timeMarkers, gridLines, dots, inactiveCount, distributionTiers };
}

export function DotSpectrumThresholdControls({
  inactiveThreshold,
  inactiveCount,
  onChangeThreshold,
}: {
  inactiveThreshold: number;
  inactiveCount: number;
  onChangeThreshold: (val: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 bg-secondary/50 px-2 py-1 rounded-lg border border-border/60 text-xs">
      <div className="flex items-center gap-1 font-medium text-foreground text-2xs">
        <span className="text-muted-foreground">Threshold:</span>
        <span className="font-mono tabular-nums">
          {inactiveThreshold === 1 ? "1D (24h)" : `${inactiveThreshold}d`}
        </span>
        <span className="text-muted-foreground font-mono tabular-nums">({inactiveCount} dormant)</span>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="range"
          min={1}
          max={90}
          step={1}
          value={inactiveThreshold}
          onChange={(e) => onChangeThreshold(Number(e.target.value))}
          className="w-20 sm:w-28 h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary border border-border"
          aria-label="Adjust Inactivity Timeline Threshold"
        />
        <div className="flex items-center gap-1">
          {[
            { label: "1D", val: 1 },
            { label: "7D", val: 7 },
            { label: "14D", val: 14 },
            { label: "30D", val: 30 },
            { label: "90D", val: 90 },
          ].map((preset) => (
            <button
              key={preset.val}
              type="button"
              onClick={() => onChangeThreshold(preset.val)}
              className={`px-1.5 py-0.5 rounded text-3xs font-mono font-medium transition-colors cursor-pointer ${
                inactiveThreshold === preset.val
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground border border-border/60"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DotSpectrumMatrix({
  bookmarks,
  inactiveThreshold,
  getParentName,
  onOpenPreview,
  onSiteVisit,
}: {
  bookmarks: BookmarkWithDetails[];
  inactiveThreshold: number;
  getParentName: (bm: BookmarkWithDetails) => string;
  onOpenPreview?: (bm: BookmarkWithDetails) => void;
  onSiteVisit: (bm: BookmarkWithDetails) => void;
}) {
  const [hoveredSpot, setHoveredSpot] = React.useState<{
    bookmark: BookmarkWithDetails;
    x: number;
    y: number;
    daysAgo: number;
    timeAgoLabel?: string;
  } | null>(null);

  const spectrumData = React.useMemo(
    () => computeSpectrumData(bookmarks, inactiveThreshold),
    [bookmarks, inactiveThreshold]
  );

  return (
    <div className="p-4 space-y-4">
      <div className="relative w-full h-44 rounded-lg bg-secondary/30 border border-border overflow-hidden select-none">
        <svg className="w-full h-full" viewBox="0 0 1000 200" preserveAspectRatio="none">
          <defs>
            <pattern id="spectrum-grid" width="40" height="20" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-border/30" />
            </pattern>
          </defs>

          <rect width="1000" height="200" fill="url(#spectrum-grid)" />

          {spectrumData.gridLines.map((line, i) => (
            <line
              key={`grid-${i}`}
              x1={line.xPercent * 10}
              y1={0}
              x2={line.xPercent * 10}
              y2={200}
              stroke="currentColor"
              strokeWidth={line.isMajor ? "1" : "0.5"}
              strokeDasharray={line.isMajor ? "none" : "2 2"}
              className={line.isMajor ? "text-border" : "text-border/40"}
            />
          ))}

          <line
            x1={940}
            y1={0}
            x2={940}
            y2={200}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            className="text-muted-foreground"
          />

          {spectrumData.dots.map((dot) => {
            const isHovered = hoveredSpot?.bookmark.id === dot.bookmark.id;
            return (
              <g key={dot.bookmark.id} className="cursor-pointer">
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={isHovered ? 6 : 4}
                  fill={dot.color}
                  className="stroke-card transition-[stroke-width] duration-150"
                  strokeWidth={isHovered ? 2 : 1}
                  onMouseEnter={() =>
                    setHoveredSpot({
                      bookmark: dot.bookmark,
                      x: (dot.x / 1000) * 100,
                      y: (dot.y / 200) * 100,
                      timeAgoLabel: dot.timeAgoLabel,
                      daysAgo: dot.daysAgo,
                    })
                  }
                  onMouseLeave={() => setHoveredSpot(null)}
                  onClick={() => {
                    if (onOpenPreview) onOpenPreview(dot.bookmark);
                    else {
                      onSiteVisit(dot.bookmark);
                      window.open(dot.bookmark.url, "_blank");
                    }
                  }}
                />
              </g>
            );
          })}
        </svg>

        <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between text-2xs font-mono text-muted-foreground pt-1.5 border-t border-border px-3">
          {spectrumData.timeMarkers.map((m, i) => (
            <div key={`tm-${i}`} className="text-center" style={{ width: `${100 / spectrumData.timeMarkers.length}%` }}>
              <span className="font-medium text-muted-foreground">{m.label}</span>
            </div>
          ))}
        </div>

        {hoveredSpot && (
          <div
            role="button"
            tabIndex={0}
            className="absolute z-30 cursor-pointer pointer-events-auto transform -translate-x-1/2 -translate-y-full mb-3 bg-card border border-border p-3 rounded-xl shadow-raised text-xs space-y-1.5 min-w-56 text-card-foreground hover:border-primary/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{
              left: `${Math.min(88, Math.max(12, hoveredSpot.x))}%`,
              top: `${Math.min(75, Math.max(15, hoveredSpot.y))}%`,
            }}
            onClick={() => {
              if (onOpenPreview) onOpenPreview(hoveredSpot.bookmark);
              else {
                onSiteVisit(hoveredSpot.bookmark);
                window.open(hoveredSpot.bookmark.url, "_blank");
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (onOpenPreview) onOpenPreview(hoveredSpot.bookmark);
                else {
                  onSiteVisit(hoveredSpot.bookmark);
                  window.open(hoveredSpot.bookmark.url, "_blank");
                }
              }
            }}
          >
            <div className="flex items-center gap-2 border-b border-border pb-1.5 font-medium">
              <BookmarkIcon src={hoveredSpot.bookmark.iconUrl} domain={hoveredSpot.bookmark.domain} className="h-4 w-4 rounded object-contain flex-shrink-0" />
              <div className="truncate text-foreground font-semibold">{hoveredSpot.bookmark.title}</div>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>URL Domain:</span>
                <span className="font-mono text-foreground truncate max-w-36">{hoveredSpot.bookmark.domain}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Folder Group:</span>
                <span className="truncate max-w-36 text-foreground font-medium">{getParentName(hoveredSpot.bookmark)}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Last Clicked:</span>
                <span className="font-mono text-foreground font-semibold">
                  {hoveredSpot.bookmark.lastClickedAt || hoveredSpot.bookmark.lastVisitedAt
                    ? `${new Date(hoveredSpot.bookmark.lastClickedAt || hoveredSpot.bookmark.lastVisitedAt!).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "numeric" })} (${hoveredSpot.timeAgoLabel || `${hoveredSpot.daysAgo}d ago`})`
                    : `Never (Added ${new Date(hoveredSpot.bookmark.createdAt).toLocaleDateString()})`}
                </span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Total visits:</span>
                <span className="font-mono tabular-nums font-semibold text-foreground">{hoveredSpot.bookmark.visitCount || 0}</span>
              </div>
            </div>

            <div className="text-xs text-center text-primary font-medium pt-1 border-t border-border flex items-center justify-center gap-1">
              <span>Open preview &amp; details</span>
              <ArrowUpRight className="h-3 w-3" />
            </div>
          </div>
        )}
      </div>

      {spectrumData.distributionTiers && (
        <div className="space-y-2 pt-1 border-t border-border/60">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-medium">
            <span>Activity Swimlane Velocity</span>
            <span className="font-mono tabular-nums">{bookmarks.filter((b) => !b.isArchived).length} sites tracked</span>
          </div>

          <div className="h-2 w-full rounded-full bg-secondary overflow-hidden flex">
            {spectrumData.distributionTiers.map((tier) => (
              <div
                key={tier.id}
                style={{ width: `${tier.percent}%`, backgroundColor: tier.color }}
                className="h-full transition-[width,background-color] duration-300"
                title={`${tier.label}: ${tier.count} sites (${tier.percent}%)`}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            {spectrumData.distributionTiers.map((tier) => (
              <div key={tier.id} className="flex items-center gap-1.5 text-2xs font-mono text-muted-foreground">
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: tier.color }} />
                <span className="truncate">{tier.label}:</span>
                <span className="font-semibold text-foreground ml-auto tabular-nums">
                  {tier.count} ({tier.percent}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
