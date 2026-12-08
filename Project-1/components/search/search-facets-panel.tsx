"use client";

import * as React from "react";
import {
  Bookmark,
  Folder as FolderIcon,
  Globe,
  Star,
  Activity,
  Filter,
} from "lucide-react";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { Folder as FolderType } from "@/server/db/schema";

export type SearchStatusFilter = "all" | "alive" | "dead" | "favorite" | "archived";

export interface SearchReferenceData {
  total: number;
  domains: { domain: string; count: number }[];
  folders: { folder: FolderType | undefined; folderId: string; count: number }[];
  tags: { name: string; count: number }[];
  deadLinksCount: number;
  starredCount: number;
  totalVisits: number;
  liveHealthPct: number;
}

interface SearchFacetsPanelProps {
  referenceData: SearchReferenceData;
  selectedFolderId: string | null;
  onSelectFolderId: (id: string | null) => void;
  selectedDomain: string | null;
  onSelectDomain: (domain: string | null) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  statusFilter: SearchStatusFilter;
  onSelectStatusFilter: (status: SearchStatusFilter) => void;
  hasActiveFacets: boolean;
  onClearAllFacets: () => void;
}

const STATUS_OPTIONS: { id: SearchStatusFilter; label: string }[] = [
  { id: "all", label: "All Items" },
  { id: "favorite", label: "Starred Only" },
  { id: "alive", label: "Operational" },
  { id: "dead", label: "Broken Links" },
  { id: "archived", label: "Archived" },
];

export function SearchFacetsPanel({
  referenceData,
  selectedFolderId,
  onSelectFolderId,
  selectedDomain,
  onSelectDomain,
  selectedTag,
  onSelectTag,
  statusFilter,
  onSelectStatusFilter,
  hasActiveFacets,
  onClearAllFacets,
}: SearchFacetsPanelProps) {
  return (
    <>
      {/* Visual Reference Analytics & KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-xl border border-border bg-card shadow-surface space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-medium">
            <span>Matches</span>
            <Bookmark className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xl font-semibold font-mono text-foreground tabular-nums">
            {referenceData.total}
          </div>
          <div className="text-3xs text-muted-foreground truncate">
            {referenceData.total === 1 ? "Matched link" : "Matched links"}
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border bg-card shadow-surface space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-medium">
            <span>Folders</span>
            <FolderIcon className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-semibold font-mono text-emerald-500 tabular-nums">
            {referenceData.folders.length}
          </div>
          <div className="text-3xs text-muted-foreground truncate">
            Taxonomy groups
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border bg-card shadow-surface space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-medium">
            <span>Domains</span>
            <Globe className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xl font-semibold font-mono text-primary tabular-nums">
            {referenceData.domains.length}
          </div>
          <div className="text-3xs text-muted-foreground truncate">
            Distinct hosts
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border bg-card shadow-surface space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-medium">
            <span>Starred</span>
            <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
          </div>
          <div className="text-xl font-semibold font-mono text-amber-500 tabular-nums">
            {referenceData.starredCount}
          </div>
          <div className="text-3xs text-muted-foreground truncate">
            Priority favorites
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border bg-card shadow-surface space-y-1 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-medium">
            <span>Link Health</span>
            <Activity className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-semibold font-mono text-foreground tabular-nums">
            {referenceData.liveHealthPct}%
          </div>
          <div className="text-3xs text-muted-foreground truncate">
            {referenceData.deadLinksCount > 0 ? `${referenceData.deadLinksCount} broken` : "All operational"}
          </div>
        </div>
      </div>

      {/* Interactive Reference Facets: Folders, Domains, Tags & Health */}
      <div className="rounded-xl border border-border bg-card p-3.5 space-y-3 shadow-surface text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-primary" />
            <span>Interactive Facet Filters</span>
          </span>
          {hasActiveFacets && (
            <button
              type="button"
              onClick={onClearAllFacets}
              className="text-2xs text-primary hover:underline font-medium cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* 1. Folders Facet */}
        {referenceData.folders.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xs text-muted-foreground font-medium w-16 shrink-0">Folder:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onSelectFolderId(null)}
                className={`px-2 py-0.5 rounded-md text-2xs font-medium transition-colors cursor-pointer border ${
                  selectedFolderId === null
                    ? "bg-primary text-primary-foreground border-primary shadow-surface"
                    : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                }`}
              >
                All ({referenceData.total})
              </button>
              {referenceData.folders.slice(0, 8).map((f) => {
                const isSel = selectedFolderId === f.folderId;
                return (
                  <button
                    key={f.folderId}
                    type="button"
                    onClick={() => onSelectFolderId(isSel ? null : f.folderId)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-medium transition-colors cursor-pointer border ${
                      isSel
                        ? "bg-emerald-500 text-white border-emerald-500 shadow-surface"
                        : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                    }`}
                  >
                    <FolderIconRenderer icon={f.folder?.icon} color={f.folder?.color} className="h-3 w-3" />
                    <span>{f.folder?.name}</span>
                    <span className="text-3xs font-mono opacity-80">({f.count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. Domains Facet */}
        {referenceData.domains.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap border-t border-border/50 pt-2">
            <span className="text-2xs text-muted-foreground font-medium w-16 shrink-0">Domain:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onSelectDomain(null)}
                className={`px-2 py-0.5 rounded-md text-2xs font-medium transition-colors cursor-pointer border ${
                  selectedDomain === null
                    ? "bg-primary text-primary-foreground border-primary shadow-surface"
                    : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                }`}
              >
                All ({referenceData.domains.length})
              </button>
              {referenceData.domains.slice(0, 8).map((d) => {
                const isSel = selectedDomain === d.domain;
                return (
                  <button
                    key={d.domain}
                    type="button"
                    onClick={() => onSelectDomain(isSel ? null : d.domain)}
                    className={`px-2 py-0.5 rounded-md text-2xs font-mono transition-colors cursor-pointer border ${
                      isSel
                        ? "bg-primary text-primary-foreground border-primary shadow-surface"
                        : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                    }`}
                  >
                    <span>{d.domain}</span>
                    <span className="opacity-80">({d.count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Tags Facet Cloud */}
        {referenceData.tags.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap border-t border-border/50 pt-2">
            <span className="text-2xs text-muted-foreground font-medium w-16 shrink-0">Tag:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className={`px-2 py-0.5 rounded-md text-2xs font-medium transition-colors cursor-pointer border ${
                  selectedTag === null
                    ? "bg-primary text-primary-foreground border-primary shadow-surface"
                    : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                }`}
              >
                All
              </button>
              {referenceData.tags.slice(0, 10).map((t) => {
                const isSel = selectedTag === t.name;
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => onSelectTag(isSel ? null : t.name)}
                    className={`px-2 py-0.5 rounded-md text-2xs font-medium transition-colors cursor-pointer border ${
                      isSel
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                    }`}
                  >
                    <span>#{t.name}</span>
                    <span className="opacity-80">({t.count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Status Filter */}
        <div className="flex items-center gap-2 flex-wrap border-t border-border/50 pt-2">
          <span className="text-2xs text-muted-foreground font-medium w-auto shrink-0 sm:w-16">Status:</span>
          <div className="flex max-w-full flex-wrap items-center gap-1 bg-secondary/80 p-0.5 rounded-lg border border-border">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStatusFilter(s.id)}
                className={`px-2.5 py-1 rounded-md text-2xs font-medium transition-colors cursor-pointer ${
                  statusFilter === s.id
                    ? "bg-card text-foreground shadow-surface font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
