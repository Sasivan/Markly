"use client";

import * as React from "react";
import { Filter, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Folder as FolderType } from "@/server/db/schema";
import type { ColumnFilterField, ColumnFilterOperator, ColumnFilterRule } from "./bookmark-table-types";

interface BookmarkTableFilterPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columnFilters: ColumnFilterRule[];
  onSaveColumnFilters: (filters: ColumnFilterRule[]) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  filteredCount: number;
  folders: FolderType[];
}

export function formatFilterChipLabel(rule: ColumnFilterRule, folders: FolderType[]): string {
  if (rule.field === "folder") {
    const f = folders.find((item) => item.id === rule.value);
    return `Folder ${rule.operator === "not_equals" ? "!=" : "="} ${
      rule.value === "__UNSORTED__" ? "Unsorted" : f ? f.name : rule.value
    }`;
  }
  if (rule.field === "favorite") return rule.operator === "is_not_starred" ? "Unstarred" : "Starred";
  if (rule.field === "status") return rule.value === "alive" ? "Reachable" : "Broken";
  if (rule.field === "visitCount") {
    return rule.operator === "greater_than" ? `Visits > ${rule.value}` : `Visits = ${rule.value}`;
  }
  if (rule.field === "recency") {
    return rule.value === "24h" ? "Past 24h" : rule.value === "week" ? "Past 7d" : "Past 30d";
  }
  if (rule.field === "lastClicked") {
    return rule.value === "never" ? "Never Clicked" : `Clicked past ${rule.value}`;
  }
  if (rule.field === "url") return `URL ${rule.operator.replace(/_/g, " ")} "${rule.value}"`;
  if (rule.operator === "is_empty") return `${rule.field} is empty`;
  if (rule.operator === "is_not_empty") return `${rule.field} is not empty`;
  return `${rule.field} ${rule.operator.replace(/_/g, " ")} "${rule.value}"`;
}

export function BookmarkTableFilterPopover({
  open,
  onOpenChange,
  columnFilters,
  onSaveColumnFilters,
  statusFilter,
  onStatusFilterChange,
  filteredCount,
  folders,
}: BookmarkTableFilterPopoverProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant={columnFilters.length > 0 || statusFilter !== "all" ? "default" : "outline"}
          className="text-xs h-8 gap-1.5 px-3 cursor-pointer"
          title="Filter by any column property"
        >
          <Filter className="h-3.5 w-3.5" />
          <span>Filter</span>
          {(columnFilters.length > 0 || statusFilter !== "all") && (
            <span className="h-2 w-2 rounded-full bg-amber-400 ml-0.5" />
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-80 sm:w-96 p-3 text-xs space-y-3 max-h-[75vh] overflow-y-auto mk-scroll"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold text-xs text-foreground">Filter Rules</span>
            <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground ml-1">
              {filteredCount} matches
            </span>
          </div>
          {columnFilters.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSaveColumnFilters([]);
                onStatusFilterChange("all");
              }}
              className="text-2xs text-primary hover:underline cursor-pointer font-medium"
            >
              Clear All
            </button>
          )}
        </div>

        {columnFilters.length === 0 ? (
          <div className="py-4 text-center text-xs text-muted-foreground space-y-1">
            <p>No active filter rules.</p>
            <p className="text-2xs">Add conditions to filter by title, domain, folder, tags, or notes.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {columnFilters.map((rule, idx) => (
              <div key={rule.id} className="p-2 rounded-lg border border-border bg-secondary/30 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-2xs font-mono text-muted-foreground">
                  <span>{idx === 0 ? "Where" : "And"}</span>
                  <button
                    type="button"
                    onClick={() => onSaveColumnFilters(columnFilters.filter((r) => r.id !== rule.id))}
                    className="text-muted-foreground hover:text-destructive p-0.5 rounded cursor-pointer transition-colors"
                    title="Remove condition"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    value={rule.field}
                    onChange={(e) => {
                      const newField = e.target.value as ColumnFilterField;
                      let defOp: ColumnFilterOperator = "contains";
                      let defVal = "";
                      if (newField === "folder") {
                        defOp = "equals";
                        defVal = "__UNSORTED__";
                      } else if (newField === "status") {
                        defOp = "equals";
                        defVal = "alive";
                      } else if (newField === "favorite") {
                        defOp = "is_starred";
                        defVal = "starred";
                      } else if (newField === "visitCount") {
                        defOp = "greater_than";
                        defVal = "0";
                      } else if (newField === "recency") {
                        defOp = "equals";
                        defVal = "week";
                      } else if (newField === "lastClicked") {
                        defOp = "equals";
                        defVal = "7d";
                      }
                      onSaveColumnFilters(
                        columnFilters.map((r) =>
                          r.id === rule.id ? { ...r, field: newField, operator: defOp, value: defVal } : r
                        )
                      );
                    }}
                    className="h-7 px-1.5 rounded border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="title">Title</option>
                    <option value="url">URL</option>
                    <option value="domain">Domain</option>
                    <option value="folder">Folder</option>
                    <option value="tags">Tags</option>
                    <option value="notes">Notes</option>
                    <option value="status">Health Status</option>
                    <option value="favorite">Starred</option>
                    <option value="visitCount">Visit Count</option>
                    <option value="lastClicked">Last Clicked</option>
                    <option value="recency">Date Added</option>
                  </Select>

                  <Select
                    value={rule.operator}
                    onChange={(e) => {
                      const newOp = e.target.value as ColumnFilterOperator;
                      onSaveColumnFilters(
                        columnFilters.map((r) => (r.id === rule.id ? { ...r, operator: newOp } : r))
                      );
                    }}
                    className="h-7 px-1.5 rounded border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {rule.field === "title" ||
                    rule.field === "domain" ||
                    rule.field === "notes" ||
                    rule.field === "url" ? (
                      <>
                        <option value="contains">contains</option>
                        <option value="does_not_contain">does not contain</option>
                        <option value="starts_with">starts with</option>
                        <option value="is_empty">is empty</option>
                        <option value="is_not_empty">is not empty</option>
                      </>
                    ) : rule.field === "folder" ? (
                      <>
                        <option value="equals">is</option>
                        <option value="not_equals">is not</option>
                      </>
                    ) : rule.field === "visitCount" ? (
                      <>
                        <option value="equals">is exactly</option>
                        <option value="greater_than">is greater than</option>
                      </>
                    ) : rule.field === "favorite" ? (
                      <>
                        <option value="is_starred">is starred</option>
                        <option value="is_not_starred">is not starred</option>
                      </>
                    ) : rule.field === "tags" ? (
                      <>
                        <option value="contains">includes tag</option>
                        <option value="is_empty">has no tags</option>
                        <option value="is_not_empty">has any tag</option>
                      </>
                    ) : (
                      <option value="equals">equals</option>
                    )}
                  </Select>
                </div>

                {rule.operator !== "is_empty" &&
                  rule.operator !== "is_not_empty" &&
                  rule.operator !== "is_starred" &&
                  rule.operator !== "is_not_starred" && (
                    <div className="pt-0.5">
                      {rule.field === "folder" ? (
                        <Select
                          value={rule.value}
                          onChange={(e) =>
                            onSaveColumnFilters(
                              columnFilters.map((r) => (r.id === rule.id ? { ...r, value: e.target.value } : r))
                            )
                          }
                          className="w-full h-7 px-1.5 rounded border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="__UNSORTED__">Unsorted (No Folder)</option>
                          {folders
                            .filter((f) => f.id !== "__UNSORTED__")
                            .map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                        </Select>
                      ) : rule.field === "status" ? (
                        <Select
                          value={rule.value}
                          onChange={(e) =>
                            onSaveColumnFilters(
                              columnFilters.map((r) => (r.id === rule.id ? { ...r, value: e.target.value } : r))
                            )
                          }
                          className="w-full h-7 px-1.5 rounded border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="alive">Reachable (200 OK)</option>
                          <option value="dead">Dead / Broken</option>
                        </Select>
                      ) : rule.field === "lastClicked" ? (
                        <Select
                          value={rule.value}
                          onChange={(e) =>
                            onSaveColumnFilters(
                              columnFilters.map((r) => (r.id === rule.id ? { ...r, value: e.target.value } : r))
                            )
                          }
                          className="w-full h-7 px-1.5 rounded border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="24h">Clicked in Past 24 Hours</option>
                          <option value="week">Clicked in Past 7 Days</option>
                          <option value="month">Clicked in Past 30 Days</option>
                          <option value="never">Never Clicked / Unvisited</option>
                        </Select>
                      ) : rule.field === "recency" ? (
                        <Select
                          value={rule.value}
                          onChange={(e) =>
                            onSaveColumnFilters(
                              columnFilters.map((r) => (r.id === rule.id ? { ...r, value: e.target.value } : r))
                            )
                          }
                          className="w-full h-7 px-1.5 rounded border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="24h">Past 24 Hours</option>
                          <option value="week">Past 7 Days</option>
                          <option value="month">Past 30 Days</option>
                        </Select>
                      ) : (
                        <input
                          type={rule.field === "visitCount" ? "number" : "text"}
                          value={rule.value}
                          onChange={(e) =>
                            onSaveColumnFilters(
                              columnFilters.map((r) => (r.id === rule.id ? { ...r, value: e.target.value } : r))
                            )
                          }
                          placeholder={
                            rule.field === "tags"
                              ? "Tag name (e.g. design)"
                              : rule.field === "visitCount"
                              ? "0"
                              : "Type text to match..."
                          }
                          className="w-full h-7 px-2 rounded border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        />
                      )}
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}

        <div className="pt-1 border-t border-border flex items-center justify-between">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              const newRule: ColumnFilterRule = {
                id: `cfr_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
                field: "title",
                operator: "contains",
                value: "",
              };
              onSaveColumnFilters([...columnFilters, newRule]);
            }}
            className="h-7 px-2.5 text-xs text-primary hover:bg-primary/10 flex items-center gap-1.5 cursor-pointer font-medium"
          >
            <Plus className="h-3 w-3" />
            <span>Add filter condition</span>
          </Button>

          <Button
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-7 px-3 text-xs bg-primary text-primary-foreground cursor-pointer"
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
