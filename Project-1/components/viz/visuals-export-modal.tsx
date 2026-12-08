"use client";

import * as React from "react";
import { FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import type { Folder as FolderType } from "@/server/db/schema";
import type { ExportTargetVisual } from "./use-visuals-page";

export function VisualsExportModal({
  exportTargetVisual,
  onClose,
  exportDestination,
  setExportDestination,
  exportFolderId,
  setExportFolderId,
  exportPageKey,
  setExportPageKey,
  exportTabName,
  setExportTabName,
  isNewTab,
  setIsNewTab,
  newTabInput,
  setNewTabInput,
  folders,
  onConfirm,
}: {
  exportTargetVisual: ExportTargetVisual | null;
  onClose: () => void;
  exportDestination: "universal" | "folder" | "page";
  setExportDestination: (d: "universal" | "folder" | "page") => void;
  exportFolderId: string;
  setExportFolderId: (id: string) => void;
  exportPageKey: string;
  setExportPageKey: (k: string) => void;
  exportTabName: string;
  setExportTabName: (name: string) => void;
  isNewTab: boolean;
  setIsNewTab: (v: boolean) => void;
  newTabInput: string;
  setNewTabInput: (v: string) => void;
  folders: FolderType[];
  onConfirm: () => void;
}) {
  return (
    <Dialog open={Boolean(exportTargetVisual)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md space-y-4 p-5">
        <DialogHeader className="border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-4 w-4 text-primary" />
            <DialogTitle className="text-sm font-semibold">Export Visual to Folder / Page Tabs</DialogTitle>
          </div>
          <DialogDescription className="text-xs">
            Select where to allocate &ldquo;{exportTargetVisual?.title}&rdquo;. You can add it to an existing tab or create a new tab.
          </DialogDescription>
        </DialogHeader>

        {exportTargetVisual && (
          <>
            <div className="space-y-1.5">
              <label className="mk-eyebrow block">Destination Page or Scope</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "universal", label: "Universal (All)" },
                  { id: "folder", label: "Folder Only" },
                  { id: "page", label: "Main Section" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExportDestination(opt.id as "universal" | "folder" | "page")}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center cursor-pointer transition-colors ${
                      exportDestination === opt.id
                        ? "bg-primary text-primary-foreground border-primary font-bold shadow-surface"
                        : "bg-secondary text-foreground border-border hover:bg-secondary/80"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {exportDestination === "universal" ? (
              <div className="p-2.5 rounded-lg border border-primary/20 bg-primary/5 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Universal Reflection:</span> Placed in universal tabs, immediately synchronized and visible across every page and folder using Universal Visual Intelligence.
              </div>
            ) : exportDestination === "folder" ? (
              <div className="space-y-1.5">
                <label className="mk-eyebrow block">Select Folder</label>
                <UniversalFolderSelect
                  folders={folders}
                  value={exportFolderId}
                  onChange={(id) => setExportFolderId(id || folders[0]?.id || "")}
                  allowRoot={false}
                  placeholder="Select folder..."
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="mk-eyebrow block">Select Page Section</label>
                <Select value={exportPageKey} onChange={(e) => setExportPageKey(e.target.value)} className="cursor-pointer">
                  <option value="page_all">All Sites (Main Library)</option>
                  <option value="page_favorites">Starred Favorites</option>
                  <option value="page_recent">Recently Visited</option>
                  <option value="page_unsorted">Inbox / Unsorted</option>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="mk-eyebrow block">Target Tab</label>
                <button type="button" onClick={() => setIsNewTab(!isNewTab)} className="text-2xs text-primary hover:underline cursor-pointer">
                  {isNewTab ? "Choose existing tab" : "+ Create new tab"}
                </button>
              </div>
              {isNewTab ? (
                <Input
                  type="text"
                  placeholder="New tab name (e.g. Traffic Trends, SEO)"
                  value={newTabInput}
                  onChange={(e) => setNewTabInput(e.target.value)}
                />
              ) : (
                <Input
                  type="text"
                  placeholder="Tab name (defaults to 'Overview')"
                  value={exportTabName}
                  onChange={(e) => setExportTabName(e.target.value)}
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="outline" size="sm" onClick={onClose} className="text-xs h-8 cursor-pointer">
                Cancel
              </Button>
              <Button size="sm" onClick={onConfirm} className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 cursor-pointer">
                Confirm Allocation
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
