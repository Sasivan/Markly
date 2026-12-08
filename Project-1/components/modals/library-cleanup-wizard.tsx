"use client";

import * as React from "react";
import {
  Sparkles,
  Copy,
  FolderX,
  CheckCircle2,
  AlertTriangle,
  Folder as FolderIcon,
  Check,
  SlidersHorizontal,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import type { BookmarkWithDetails, Folder as FolderType } from "@/server/db/schema";
import { useCleanupWizardState } from "./use-cleanup-wizard";

interface LibraryCleanupWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookmarks: BookmarkWithDetails[];
  folders: FolderType[];
  onRefreshData: () => void;
}

export function LibraryCleanupWizard({
  open,
  onOpenChange,
  bookmarks,
  folders,
  onRefreshData,
}: LibraryCleanupWizardProps) {
  const w = useCleanupWizardState(bookmarks, folders, onRefreshData);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-6 gap-5">
        <DialogHeader className="border-b border-border pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold">Library Cleanup Wizard</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Automated hygiene scan: detect duplicate URLs, broken links, and empty folders.
                </DialogDescription>
              </div>
            </div>
            {w.totalIssuesCount > 0 && (
              <Badge variant="outline" className="text-xs border-amber-500/40 text-amber-600 dark:text-amber-400">
                {w.totalIssuesCount} issues detected
              </Badge>
            )}
          </div>
        </DialogHeader>

        {w.successMessage && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            <span>{w.successMessage}</span>
          </div>
        )}

        <div className="inline-flex flex-wrap items-center gap-0.5 self-start rounded-md border border-border bg-secondary/60 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => w.setActiveTab("all")}
            className={`px-3 py-1 rounded-md transition-colors cursor-pointer font-medium ${
              w.activeTab === "all"
                ? "bg-card text-foreground shadow-surface"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => w.setActiveTab("duplicates")}
            className={`px-3 py-1 rounded-md transition-colors cursor-pointer font-medium flex items-center gap-1.5 ${
              w.activeTab === "duplicates"
                ? "bg-card text-foreground shadow-surface"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <span>Duplicates</span>
            <span className="font-mono text-2xs px-1 rounded-full bg-muted text-foreground">
              {w.totalDuplicateCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => w.setActiveTab("broken")}
            className={`px-3 py-1 rounded-md transition-colors cursor-pointer font-medium flex items-center gap-1.5 ${
              w.activeTab === "broken"
                ? "bg-card text-foreground shadow-surface"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <span>Broken Links</span>
            <span className="font-mono text-2xs px-1 rounded-full bg-muted text-foreground">
              {w.brokenLinks.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => w.setActiveTab("empty_folders")}
            className={`px-3 py-1 rounded-md transition-colors cursor-pointer font-medium flex items-center gap-1.5 ${
              w.activeTab === "empty_folders"
                ? "bg-card text-foreground shadow-surface"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <span>Empty Folders</span>
            <span className="font-mono text-2xs px-1 rounded-full bg-muted text-foreground">
              {w.emptyFolders.length}
            </span>
          </button>
        </div>

        <div className="mk-scroll min-h-60 flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
          {w.activeTab === "all" && (
            <div className="space-y-3">
              {w.totalIssuesCount === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                    <Check className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground text-sm">Your Library is Spotless</h4>
                    <p className="text-muted-foreground text-xs mt-1">
                      No duplicates, broken links, or empty folders found.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl border border-border bg-card flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                        <Copy className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium text-foreground">
                          {w.totalDuplicateCount} Redundant Duplicates
                        </div>
                        <div className="text-muted-foreground text-2xs">
                          Across {w.duplicateGroups.length} distinct URLs
                        </div>
                      </div>
                    </div>
                    {w.totalDuplicateCount > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={w.isProcessing}
                        onClick={w.handleMergeDuplicates}
                        className="text-xs h-8"
                      >
                        Merge Duplicates
                      </Button>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-border bg-card flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium text-foreground">
                          {w.brokenLinks.length} Broken / Unreachable Links
                        </div>
                        <div className="text-muted-foreground text-2xs">
                          Identified via automated health scan
                        </div>
                      </div>
                    </div>
                    {w.brokenLinks.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={w.isProcessing}
                        onClick={w.handleCleanBrokenLinks}
                        className="text-xs h-8 text-rose-600 hover:text-rose-700 dark:text-rose-400"
                      >
                        Trash Broken Links
                      </Button>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-border bg-card flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground">
                        <FolderX className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium text-foreground">{w.emptyFolders.length} Empty Folders</div>
                        <div className="text-muted-foreground text-2xs">
                          Folders containing 0 bookmarks and 0 subfolders
                        </div>
                      </div>
                    </div>
                    {w.emptyFolders.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={w.isProcessing}
                        onClick={w.handlePurgeEmptyFolders}
                        className="text-xs h-8"
                      >
                        Purge Empty Folders
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {w.activeTab === "duplicates" && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl border border-border bg-secondary/30 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
                  <span>Duplicate Cleanup Strategy & Scope</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div className="space-y-1">
                    <label className="text-2xs text-muted-foreground font-medium block">Target Scope</label>
                    <UniversalFolderSelect
                      folders={folders}
                      value={
                        w.duplicateScopeFolderId === "all"
                          ? null
                          : w.duplicateScopeFolderId === "unsorted"
                          ? "__UNSORTED__"
                          : w.duplicateScopeFolderId
                      }
                      onChange={(id) => {
                        if (!id || id === "__ALL__") w.setDuplicateScopeFolderId("all");
                        else if (id === "__UNSORTED__" || id.startsWith("fld_unsorted_")) {
                          w.setDuplicateScopeFolderId("unsorted");
                        } else w.setDuplicateScopeFolderId(id);
                      }}
                      allowAll={true}
                      allLabel="Entire Workspace Library"
                      allowUnsorted={true}
                      unsortedLabel="Inbox / Unsorted Only"
                      placeholder="Select target scope..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs text-muted-foreground font-medium block">Match Criteria</label>
                    <Select
                      value={w.duplicateMatchType}
                      onChange={(e) =>
                        w.setDuplicateMatchType(e.target.value as "exact" | "strip_query" | "domain_title")
                      }
                      className="w-full h-8 px-2 rounded-lg border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="exact">Exact Normalized URL</option>
                      <option value="strip_query">Ignore Query Params (?utm...)</option>
                      <option value="domain_title">Same Domain + Title</option>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs text-muted-foreground font-medium block">
                      Preserve Survivor Rule
                    </label>
                    <Select
                      value={w.preserveStrategy}
                      onChange={(e) =>
                        w.setPreserveStrategy(
                          e.target.value as "most_visited" | "oldest" | "newest" | "starred"
                        )
                      }
                      className="w-full h-8 px-2 rounded-lg border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="most_visited">Keep Most Visited (Clicks)</option>
                      <option value="oldest">Keep Oldest (Original Bookmark)</option>
                      <option value="newest">Keep Newest (Latest Added)</option>
                      <option value="starred">Keep Starred / Favorites First</option>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs text-muted-foreground font-medium block">
                      Survivor Destination
                    </label>
                    <UniversalFolderSelect
                      folders={folders}
                      value={
                        w.destinationFolderId === "keep_original"
                          ? null
                          : w.destinationFolderId === "unsorted"
                          ? "__UNSORTED__"
                          : w.destinationFolderId
                      }
                      onChange={(id) => {
                        if (!id || id === "__ROOT__") w.setDestinationFolderId("keep_original");
                        else if (id === "__UNSORTED__" || id.startsWith("fld_unsorted_")) {
                          w.setDestinationFolderId("unsorted");
                        } else w.setDestinationFolderId(id);
                      }}
                      allowRoot={true}
                      rootLabel="Keep in Original Folder"
                      allowUnsorted={true}
                      unsortedLabel="Move to Inbox / Unsorted"
                      placeholder="Survivor destination..."
                    />
                  </div>
                </div>
              </div>

              {w.duplicateGroups.length > 0 && (
                <div className="flex items-center justify-between text-xs border-b border-border pb-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={w.handleSelectAllGroups}
                      className="text-primary hover:underline font-medium text-2xs cursor-pointer"
                    >
                      Select All ({w.duplicateGroups.length})
                    </button>
                    <span className="text-muted-foreground">•</span>
                    <button
                      type="button"
                      onClick={w.handleDeselectAllGroups}
                      className="text-muted-foreground hover:text-foreground text-2xs cursor-pointer"
                    >
                      Deselect All
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground text-2xs font-mono">
                      {w.selectedDuplicatesCount} duplicates selected
                    </span>
                    <Button
                      size="sm"
                      disabled={w.isProcessing || w.selectedDuplicatesCount === 0}
                      onClick={w.handleMergeDuplicates}
                      className="h-7 px-2.5 text-xs bg-primary text-primary-foreground cursor-pointer shadow-surface"
                    >
                      <span>Merge Selected ({w.selectedDuplicatesCount})</span>
                    </Button>
                  </div>
                </div>
              )}

              {w.duplicateGroups.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  Zero duplicate bookmarks found in the selected scope.
                </div>
              ) : (
                w.duplicateGroups.map((group) => {
                  const survivor = w.getSurvivor(group);
                  const isChecked = w.selectedGroupKeys.has(group.key);

                  return (
                    <div
                      key={group.key}
                      className={`p-3 rounded-xl border transition-colors space-y-2.5 ${
                        isChecked ? "border-border bg-card" : "border-border/40 bg-card/40 opacity-70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-2 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => w.handleToggleGroup(group.key)}
                            className="rounded border-border text-primary focus:ring-0 cursor-pointer h-3.5 w-3.5"
                          />
                          <span className="font-mono text-xs text-foreground font-medium truncate max-w-sm sm:max-w-md">
                            {group.key}
                          </span>
                        </label>
                        <Badge variant="secondary" className="font-mono text-3xs shrink-0">
                          {group.items.length} copies
                        </Badge>
                      </div>

                      <div className="space-y-1.5 pl-5 border-l-2 border-border/80">
                        {group.items.map((b) => {
                          const isSurvivor = b.id === survivor.id;
                          return (
                            <button
                              type="button"
                              key={b.id}
                              onClick={() => w.handleSetCustomSurvivor(group.key, b.id)}
                              className={`w-full text-left flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                isSurvivor
                                  ? "bg-emerald-500/10 border-emerald-500/30 text-foreground font-medium"
                                  : "bg-secondary/40 border-transparent hover:border-border text-muted-foreground"
                              }`}
                              title={isSurvivor ? "Survivor (Will be kept)" : "Duplicate (Click to keep this one instead)"}
                            >
                              <span className="flex items-center gap-2 truncate min-w-0 mr-2">
                                <Badge
                                  variant={isSurvivor ? "default" : "outline"}
                                  className={`text-3xs font-mono px-1.5 py-0 ${
                                    isSurvivor
                                      ? "bg-emerald-600 text-white"
                                      : "border-muted-foreground/30 text-muted-foreground"
                                  }`}
                                >
                                  {isSurvivor ? "Keep" : "Delete"}
                                </Badge>
                                <span className="truncate">{b.title || b.url}</span>
                              </span>

                              <span className="flex items-center gap-3 text-2xs font-mono text-muted-foreground shrink-0">
                                <span>{b.folderName || "Unsorted"}</span>
                                <span>•</span>
                                <span>{b.visitCount || 0} visits</span>
                                {b.isFavorite && <span className="text-amber-500 font-semibold">★</span>}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {w.activeTab === "broken" && (
            <div className="space-y-2">
              {w.brokenLinks.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  Zero broken links detected in your library.
                </div>
              ) : (
                w.brokenLinks.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-card">
                    <div className="truncate min-w-0 flex-1 mr-3">
                      <div className="font-medium text-foreground truncate">{b.title}</div>
                      <div className="text-2xs font-mono text-muted-foreground truncate">{b.url}</div>
                    </div>
                    <Badge variant="destructive" className="text-3xs font-mono">Dead</Badge>
                  </div>
                ))
              )}
            </div>
          )}

          {w.activeTab === "empty_folders" && (
            <div className="space-y-2">
              {w.emptyFolders.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  Zero empty folders found. All folders contain bookmarks or subfolders.
                </div>
              ) : (
                w.emptyFolders.map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-card">
                    <div className="flex items-center gap-2 truncate">
                      <FolderIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium text-foreground truncate">{f.name}</span>
                    </div>
                    <span className="text-2xs font-mono text-muted-foreground">0 items</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="border-t border-border pt-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
            Close
          </Button>

          {w.totalIssuesCount > 0 && (
            <Button
              size="sm"
              disabled={w.isProcessing}
              onClick={w.handleCleanAll}
              className="text-xs bg-primary text-primary-foreground flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{w.isProcessing ? "Cleaning Library..." : `1-Click Clean All (${w.totalIssuesCount} Issues)`}</span>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
