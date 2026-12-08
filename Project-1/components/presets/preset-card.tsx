"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, Check, Clock, Pencil, Send, Star, Trash2 } from "lucide-react";
import {
  formatPresetTimestamp,
  type PresetCategory,
  type UniversalPresetItem,
} from "./universal-preset-defaults";

interface PresetCardProps {
  preset: UniversalPresetItem;
  activeTab: PresetCategory;
  isEditing: boolean;
  editingName: string;
  editingDesc: string;
  boxInsertLabel: string;
  onEditingNameChange: (val: string) => void;
  onEditingDescChange: (val: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onStartEdit: (preset: UniversalPresetItem) => void;
  onApply: (preset: UniversalPresetItem) => void;
  onInsertBox: (preset: UniversalPresetItem) => void;
  onSetDefault: (preset: UniversalPresetItem) => void;
  onDelete: (id: string, name: string) => void;
}

export function PresetCard({
  preset,
  activeTab,
  isEditing,
  editingName,
  editingDesc,
  boxInsertLabel,
  onEditingNameChange,
  onEditingDescChange,
  onSaveEdit,
  onCancelEdit,
  onStartEdit,
  onApply,
  onInsertBox,
  onSetDefault,
  onDelete,
}: PresetCardProps) {
  return (
    <div className="p-3 rounded-xl border border-border bg-card hover:border-border-strong flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors shadow-surface group">
      {isEditing ? (
        <div className="flex-1 space-y-2 w-full">
          <div className="flex items-center gap-2">
            <Input
              value={editingName}
              onChange={(e) => onEditingNameChange(e.target.value)}
              placeholder="Preset Name..."
              className="h-7 text-xs bg-background flex-1"
              autoFocus
            />
          </div>
          <Input
            value={editingDesc}
            onChange={(e) => onEditingDescChange(e.target.value)}
            placeholder="Optional description / note..."
            className="h-7 text-xs bg-background"
          />
          <div className="flex items-center gap-2 pt-1">
            <Button
              size="sm"
              onClick={onSaveEdit}
              disabled={!editingName.trim()}
              className="h-6 px-2.5 text-xs cursor-pointer gap-1"
            >
              <Check className="h-3 w-3" />
              <span>Save Changes</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancelEdit}
              className="h-6 px-2 text-xs cursor-pointer"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {preset.tabRef && (
                <span className="text-3xs font-mono px-1.5 py-0.5 rounded border font-semibold bg-secondary text-muted-foreground border-border/60">
                  {preset.tabRef}
                </span>
              )}
              <span className="text-xs font-semibold text-foreground truncate">{preset.name}</span>
              {preset.isDefault && (
                <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/30 font-semibold flex items-center gap-1">
                  <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                  Default
                </span>
              )}
              {preset.sourceContext?.captureMode && (
                <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/60">
                  {preset.sourceContext.captureMode === "active_tab" ? "Single Tab" : "All Tabs"}
                </span>
              )}
              {preset.sourceContext?.folderScope && (
                <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/60 capitalize">
                  {preset.sourceContext.folderScope}
                </span>
              )}
              {preset.category === "folder" && Array.isArray(preset.data) && (
                <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold">
                  {preset.data.length} {preset.data.length === 1 ? "Tab" : "Tabs"}
                </span>
              )}
            </div>
            {preset.description && (
              <p className="text-2xs text-muted-foreground line-clamp-1">{preset.description}</p>
            )}
            <div className="flex items-center gap-2 text-3xs text-muted-foreground/75 font-mono">
              <span className="flex items-center gap-1">
                <Clock className="h-2.5 w-2.5" />
                Last edited: {formatPresetTimestamp(preset.updatedAt || preset.createdAt)}
              </span>
              {preset.sourceContext?.folderName && (
                <span>• Source: {preset.sourceContext.folderName}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
            {activeTab === "box" ? (
              <Button
                size="sm"
                variant="default"
                onClick={() => onInsertBox(preset)}
                className="h-7 px-3 text-xs cursor-pointer gap-1"
              >
                <Send className="h-3 w-3" />
                <span>{boxInsertLabel}</span>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="default"
                onClick={() => onApply(preset)}
                className="h-7 px-3 text-xs cursor-pointer gap-1 bg-primary hover:bg-primary/90 text-primary-foreground shadow-surface"
              >
                <ArrowRight className="h-3 w-3" />
                <span>Apply</span>
              </Button>
            )}

            <button
              type="button"
              onClick={() => onStartEdit(preset)}
              title="Edit preset details"
              className="h-7 w-7 rounded-lg border border-border/60 hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
            >
              <Pencil className="h-3 w-3" />
            </button>

            {activeTab !== "box" && activeTab !== "search" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onSetDefault(preset)}
                disabled={preset.isDefault}
                title="Set as Custom Default"
                className="h-7 px-2 text-xs cursor-pointer gap-1"
              >
                <Star
                  className={`h-3 w-3 ${
                    preset.isDefault ? "fill-amber-500 text-amber-500" : "text-muted-foreground"
                  }`}
                />
                <span className="hidden sm:inline">Set Default</span>
              </Button>
            )}

            <button
              type="button"
              onClick={() => onDelete(preset.id, preset.name)}
              title="Delete preset"
              className="h-7 w-7 rounded-lg border border-border/60 hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex items-center justify-center cursor-pointer transition-colors"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
