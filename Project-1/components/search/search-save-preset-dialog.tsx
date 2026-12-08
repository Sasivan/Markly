"use client";

import * as React from "react";
import { Sparkles, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { Folder as FolderType } from "@/server/db/schema";

interface SearchSavePresetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  presetName: string;
  onPresetNameChange: (value: string) => void;
  presetDesc: string;
  onPresetDescChange: (value: string) => void;
  query: string;
  viewMode: string;
  coverStyle: string;
  selectedFolderId: string | null;
  selectedDomain: string | null;
  folders: FolderType[];
  onSave: () => void;
}

export function SearchSavePresetDialog({
  open,
  onOpenChange,
  presetName,
  onPresetNameChange,
  presetDesc,
  onPresetDescChange,
  query,
  viewMode,
  coverStyle,
  selectedFolderId,
  selectedDomain,
  folders,
  onSave,
}: SearchSavePresetDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-5 bg-card border border-border shadow-overlay rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>Save as Search Query Preset</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Save this search query, current facet filters, and view mode to your library for instant 1-click execution.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2 text-xs">
          <div>
            <label className="mk-eyebrow block mb-1">Preset Name</label>
            <Input
              value={presetName}
              onChange={(e) => onPresetNameChange(e.target.value)}
              placeholder="e.g. Starred AI Repositories"
              className="h-8 text-xs bg-background"
              autoFocus
            />
          </div>

          <div>
            <label className="mk-eyebrow block mb-1">Description (Optional)</label>
            <Input
              value={presetDesc}
              onChange={(e) => onPresetDescChange(e.target.value)}
              placeholder="Brief summary of search scope..."
              className="h-8 text-xs bg-background"
            />
          </div>

          {/* Snapshot Configuration Summary Card */}
          <div className="p-3 bg-secondary/40 rounded-xl border border-border space-y-1.5 font-mono text-2xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Query:</span>
              <span className="font-semibold text-foreground truncate max-w-48">&quot;{query}&quot;</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Layout:</span>
              <span className="text-foreground capitalize">{viewMode} ({coverStyle})</span>
            </div>
            {selectedFolderId && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Folder Scope:</span>
                <span className="text-foreground">{folders.find((f) => f.id === selectedFolderId)?.name}</span>
              </div>
            )}
            {selectedDomain && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Domain Filter:</span>
                <span className="text-foreground">{selectedDomain}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs h-8"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSave}
              disabled={!presetName.trim()}
              className="text-xs h-8 gap-1.5"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save Preset</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
