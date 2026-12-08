"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { UniversalFolderSelect } from "@/components/ui/universal-folder-select";
import type { Folder as FolderType } from "@/server/db/schema";
import type { StoredTabItem } from "./builder-dispatch";
import type { VisualBuilderAction, VisualBuilderState } from "./builder-state";

interface BuilderFooterBarProps {
  state: VisualBuilderState;
  folders: FolderType[];
  availableDestinationTabs: StoredTabItem[];
  dispatch: React.Dispatch<VisualBuilderAction>;
  isValid: boolean;
  onCancel: () => void;
  onSave: () => void;
}

export function BuilderFooterBar({
  state,
  folders,
  availableDestinationTabs,
  dispatch,
  isValid,
  onCancel,
  onSave,
}: BuilderFooterBarProps) {
  return (
    <div className="p-3.5 sm:px-6 border-t border-border bg-secondary/30 flex items-center justify-between gap-3 flex-shrink-0 flex-wrap">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="mk-eyebrow hidden sm:inline">Place In:</span>
        <Select
          value={state.targetDestination.startsWith("folder:") ? "folder" : state.targetDestination}
          onChange={(e) =>
            dispatch({
              type: "PATCH",
              patch: {
                targetDestination:
                  e.target.value === "folder" ? `folder:${folders[0]?.id || ""}` : e.target.value,
              },
            })
          }
          className="w-auto px-2.5 bg-background font-semibold cursor-pointer shadow-surface"
        >
          <option value="home">Dashboard Home</option>
          <option value="visuals">Visuals Studio Page</option>
          <option value="universal_folders">All Folders (Universal Sync)</option>
          <option value="folder">Custom Tab (Folder Collection)...</option>
        </Select>

        {state.targetDestination.startsWith("folder:") && (
          <div className="w-52">
            <UniversalFolderSelect
              folders={folders}
              value={state.targetDestination.replace("folder:", "")}
              onChange={(id) =>
                dispatch({
                  type: "PATCH",
                  patch: { targetDestination: `folder:${id || ""}` },
                })
              }
              allowRoot={false}
              placeholder="Select target folder..."
            />
          </div>
        )}

        {(state.targetDestination === "universal_folders" ||
          state.targetDestination.startsWith("folder:")) && (
          <div className="flex items-center gap-1.5 bg-background/80 px-2 py-1 rounded-lg border border-border">
            <span className="text-2xs text-muted-foreground font-semibold">Tab:</span>
            <Select
              value={state.targetTabMode === "custom_new" ? "__NEW_CUSTOM_TAB__" : state.selectedTargetTabId}
              onChange={(e) => {
                if (e.target.value === "__NEW_CUSTOM_TAB__") {
                  dispatch({ type: "PATCH", patch: { targetTabMode: "custom_new" } });
                } else {
                  dispatch({
                    type: "PATCH",
                    patch: { targetTabMode: "existing", selectedTargetTabId: e.target.value },
                  });
                }
              }}
              className="w-auto h-6 px-1.5 border-border/60 bg-secondary/50 cursor-pointer font-medium"
            >
              {availableDestinationTabs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label || t.id}
                </option>
              ))}
              <option value="__NEW_CUSTOM_TAB__">+ Create Custom Tab</option>
            </Select>
            {state.targetTabMode === "custom_new" && (
              <Input
                type="text"
                value={state.customTabName}
                onChange={(e) => dispatch({ type: "PATCH", patch: { customTabName: e.target.value } })}
                placeholder="New Tab Name..."
                className="h-6 w-32 px-2 border-primary/50 bg-background"
                autoFocus
              />
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="text-xs cursor-pointer">
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!isValid}
          onClick={onSave}
          className="text-xs bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground font-semibold px-4 cursor-pointer gap-1.5 shadow-surface"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Save &amp; Place Visual</span>
        </Button>
      </div>
    </div>
  );
}
