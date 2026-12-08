"use client";

import * as React from "react";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
import { BookmarkIcon } from "@/components/ui/bookmark-icon";
import type { BookmarkWithDetails } from "@/server/db/schema";

export type CoverStyle = "screenshot" | "gradient" | "icon";

const COVER_STYLE_OPTIONS = [
  { key: "screenshot" as const, label: "Snapshot", icon: ImageIcon, title: "Live website snapshot cover" },
  { key: "gradient" as const, label: "Gradient", icon: Sparkles, title: "Gradient art monogram cover" },
  { key: "icon" as const, label: "Logo", icon: Globe, title: "Domain brand icon cover" },
];

export function CoverStyleSwitcher({
  value,
  onChange,
}: {
  value: CoverStyle;
  onChange: (style: CoverStyle) => void;
}) {
  return (
    <div className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 shadow-overlay">
      {COVER_STYLE_OPTIONS.map(({ key, label, icon: Icon, title }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          title={title}
          className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 font-mono text-3xs transition-colors ${
            value === key
              ? "bg-foreground font-semibold text-background"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          <Icon className="h-2.5 w-2.5" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export function getDomainGradient(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 45) % 360;
  return `linear-gradient(135deg, hsl(${h1}, 42%, 20%) 0%, hsl(${h2}, 52%, 11%) 100%)`;
}

export interface GitHubRepoInfo {
  owner: string;
  repo: string;
  fullName: string;
  cloneUrl: string;
  isGist: boolean;
}

export function SitePreviewMedia({
  bookmark,
  videoEmbedUrl,
  coverStyle,
  snapshotUrl,
  gitHubInfo,
  copiedUrl,
  onSetCoverStyle,
  onSnapshotError,
  onRecordVisit,
  onCopyGitClone,
}: {
  bookmark: BookmarkWithDetails;
  videoEmbedUrl: string | null;
  coverStyle: CoverStyle;
  snapshotUrl: string;
  gitHubInfo: GitHubRepoInfo | null;
  copiedUrl: boolean;
  onSetCoverStyle: (style: CoverStyle) => void;
  onSnapshotError: () => void;
  onRecordVisit?: (bm: BookmarkWithDetails) => void;
  onCopyGitClone: (cloneCmd: string) => void;
}) {
  return (
    <>
      {videoEmbedUrl ? (
        <div className="relative rounded-lg overflow-hidden border border-border bg-black aspect-video max-h-72 w-full shadow-surface">
          <iframe
            src={videoEmbedUrl}
            title={bookmark.title}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : coverStyle === "screenshot" ? (
        <div className="relative rounded-md overflow-hidden border border-border bg-card aspect-21/9 max-h-52 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={snapshotUrl}
            alt={bookmark.title}
            className="w-full h-full object-cover object-top"
            onError={onSnapshotError}
          />
          <CoverStyleSwitcher value={coverStyle} onChange={onSetCoverStyle} />
          <div className="absolute inset-0 flex items-end justify-between bg-black/45 p-3.5">
            <span className="text-white text-xs font-mono bg-black/55 px-2.5 py-0.5 rounded-sm">
              {bookmark.domain}
            </span>
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                try {
                  onRecordVisit?.(bookmark);
                } catch {}
              }}
              className="text-xs font-mono text-white/90 hover:text-white bg-black/50 hover:bg-black/65 px-2.5 py-1 rounded-sm flex items-center gap-1.5 transition-colors"
            >
              <span>Visit Live Site</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      ) : coverStyle === "icon" ? (
        <div className="relative rounded-md overflow-hidden border border-border aspect-21/9 max-h-48 flex flex-col items-center justify-center p-4 bg-muted/40 select-none group">
          <CoverStyleSwitcher value={coverStyle} onChange={onSetCoverStyle} />
          <div className="p-4 rounded-xl bg-card border border-border shadow-surface mb-2 flex items-center justify-center">
            <BookmarkIcon
              src={bookmark.iconUrl}
              alt={bookmark.title}
              domain={bookmark.domain}
              className="h-10 w-10 rounded object-contain"
            />
          </div>
          <div className="text-sm font-semibold text-foreground truncate max-w-[85%] text-center tracking-tight">
            {bookmark.title}
          </div>
          <div className="text-xs font-mono text-muted-foreground truncate max-w-[80%] text-center mt-0.5">
            {bookmark.domain}
          </div>
        </div>
      ) : (
        <div
          className="relative rounded-md overflow-hidden border border-border aspect-21/9 max-h-48 flex flex-col items-center justify-center p-4 select-none group"
          style={{ background: getDomainGradient(bookmark.domain || bookmark.title || "markly") }}
        >
          <CoverStyleSwitcher value={coverStyle} onChange={onSetCoverStyle} />
          <div className="p-3 rounded-md bg-black/30 border border-white/15 mb-2 flex items-center justify-center">
            <BookmarkIcon
              src={bookmark.iconUrl}
              alt={bookmark.title}
              domain={bookmark.domain}
              className="h-8 w-8 rounded object-contain"
            />
          </div>
          <div className="text-sm font-semibold text-white/95 truncate max-w-[85%] text-center tracking-tight">
            {bookmark.title}
          </div>
          <div className="text-xs font-mono text-white/60 truncate max-w-[80%] text-center mt-0.5">
            {bookmark.domain}
          </div>
          <div className="absolute inset-0 flex items-end justify-between bg-black/45 p-3.5 opacity-0 transition-opacity group-hover:opacity-100">
            <span className="text-white text-xs font-mono bg-black/55 px-2.5 py-0.5 rounded-sm">
              {bookmark.domain}
            </span>
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                try {
                  onRecordVisit?.(bookmark);
                } catch {}
              }}
              className="text-xs font-mono text-white/90 hover:text-white bg-black/50 hover:bg-black/65 px-2.5 py-1 rounded-sm flex items-center gap-1.5 transition-colors"
            >
              <span>Visit Live Site</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {gitHubInfo && (
        <div className="rounded-xl border border-border bg-secondary/30 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-foreground/5 text-foreground flex items-center justify-center border border-border">
                <Code2 className="h-4 w-4 text-primary" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground font-mono">
                  {gitHubInfo.fullName}
                </div>
                <div className="text-3xs text-muted-foreground">
                  {gitHubInfo.isGist ? "GitHub Gist Code Snippet" : "GitHub Repository"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCopyGitClone(`git clone ${gitHubInfo.cloneUrl}`)}
              className="h-7 px-2.5 rounded-md border border-border bg-card hover:bg-secondary text-xs text-foreground font-mono flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Copy Git Clone Command"
            >
              {copiedUrl ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
              <span>git clone</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
