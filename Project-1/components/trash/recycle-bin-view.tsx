"use client";

import * as React from "react";
import { AlertTriangle, Check, Clock, Folder as FolderIcon, Globe, Loader2, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageDescription, PageHeaderContent, PageTitle } from "@/components/ui/page-layout";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth/auth-context";
import { recycleBinApi } from "@/lib/api";
import { STORAGE_KEYS, getStorageNumber, setStorageNumber } from "@/lib/storage";
import { clientLog } from "@/lib/logger";
import type { WorkspaceView } from "@/components/workspace/workspace-types";
import { RecycleBinItemRow, type RecycleBinItem } from "./recycle-bin-item-row";

interface RecycleBinViewProps {
  onRefreshWorkspace: () => void;
  onNavigateView: (view: WorkspaceView) => void;
}

const VALID_RETENTIONS = new Set([0, 1, 7, 15, 30]);

export function RecycleBinView({ onRefreshWorkspace, onNavigateView }: RecycleBinViewProps) {
  const { user } = useAuth();
  const [items, setItems] = React.useState<RecycleBinItem[]>([]);
  const [retentionDays, setRetentionDays] = React.useState<number>(() => {
    const val = getStorageNumber(STORAGE_KEYS.recycleBinRetention, { integer: true });
    return val !== null && VALID_RETENTIONS.has(val) ? val : 30;
  });
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"all" | "folder" | "bookmark">("all");
  const [actionLoadingId, setActionLoadingId] = React.useState<string | null>(null);
  const [emptying, setEmptying] = React.useState(false);
  const [showEmptyConfirm, setShowEmptyConfirm] = React.useState(false);
  const [notice, setNotice] = React.useState<{ text: string; type: "success" | "error" } | null>(null);
  const [expandedFolderId, setExpandedFolderId] = React.useState<string | null>(null);

  const fetchItems = React.useCallback(async () => {
    setLoadError(null);
    try {
      const data = await recycleBinApi.list();
      if (data.success) {
        setItems((data.items || []) as RecycleBinItem[]);
        const userVal = user ? getStorageNumber(STORAGE_KEYS.recycleBinRetentionForUser(user.id), { integer: true }) : null;
        const storedVal = userVal ?? getStorageNumber(STORAGE_KEYS.recycleBinRetention, { integer: true });
        if (storedVal !== null && VALID_RETENTIONS.has(storedVal)) {
          setRetentionDays(storedVal);
          return;
        }
        if (data.retentionDays !== undefined) {
          setRetentionDays(data.retentionDays);
          setStorageNumber(STORAGE_KEYS.recycleBinRetention, data.retentionDays);
        }
      } else {
        setLoadError("Unable to load deleted items.");
      }
    } catch (e) {
      clientLog.error("Fetch recycle bin error", e);
      setLoadError("Failed to load recycle bin items. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    fetchItems();
    const handleUpdate = () => fetchItems();
    window.addEventListener("markly-recycle-bin-updated", handleUpdate);
    return () => window.removeEventListener("markly-recycle-bin-updated", handleUpdate);
  }, [fetchItems]);

  const handleUpdateRetention = async (days: number) => {
    try {
      setRetentionDays(days);
      setItems((prevItems) =>
        prevItems.map((item) => {
          if (days === 0) return { ...item, retentionDays: 0, expiresInDays: 9999, expiresInHours: 99999 };
          const totalMs = days * 24 * 60 * 60 * 1000;
          const remainingMs = Math.max(0, totalMs - (Date.now() - (item.deletedAt || Date.now())));
          return {
            ...item,
            retentionDays: days,
            expiresInDays: Math.ceil(remainingMs / (1000 * 60 * 60 * 24)),
            expiresInHours: Math.max(1, Math.ceil(remainingMs / (1000 * 60 * 60))),
          };
        })
      );
      if (user?.id) setStorageNumber(STORAGE_KEYS.recycleBinRetentionForUser(user.id), days);
      setStorageNumber(STORAGE_KEYS.recycleBinRetention, days);
      try {
        await recycleBinApi.updateRetention(days);
      } catch { }
      const label = days === 0 ? "∞ Permanent (Never automatically deleted)" : `${days} day${days > 1 ? "s" : ""}`;
      setNotice({ text: `Retention setting saved permanently: ${label}.`, type: "success" });
      setTimeout(() => setNotice(null), 3500);
    } catch {
      setNotice({ text: "Failed to update retention policy.", type: "error" });
    }
  };

  const handleRestore = async (item: RecycleBinItem) => {
    setActionLoadingId(item.id);
    try {
      const data = await recycleBinApi.restore(item.id);
      if (data.success) {
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        setNotice({ text: `Restored "${item.title}" successfully.`, type: "success" });
        onRefreshWorkspace();
        setTimeout(() => setNotice(null), 3500);
      } else {
        setNotice({ text: "Failed to restore item.", type: "error" });
      }
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : "Failed to restore item.", type: "error" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePermanentDelete = async (item: RecycleBinItem) => {
    setActionLoadingId(item.id);
    try {
      const data = await recycleBinApi.permanentDelete(item.id);
      if (data.success) {
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        setNotice({ text: `Permanently deleted "${item.title}".`, type: "success" });
        setTimeout(() => setNotice(null), 3000);
      }
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : "Failed to delete item.", type: "error" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleEmptyRecycleBin = async () => {
    setEmptying(true);
    try {
      const data = await recycleBinApi.empty();
      if (data.success) {
        setItems([]);
        setShowEmptyConfirm(false);
        setNotice({ text: "Recycle bin emptied permanently.", type: "success" });
        setTimeout(() => setNotice(null), 3000);
      }
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : "Failed to empty recycle bin.", type: "error" });
    } finally {
      setEmptying(false);
    }
  };

  const filteredItems = React.useMemo(
    () =>
      items.filter((item) => {
        const matchesTab = activeTab === "all" || item.itemType === activeTab;
        const matchesSearch = !searchQuery.trim() || item.title.toLowerCase().includes(searchQuery.toLowerCase().trim());
        return matchesTab && matchesSearch;
      }),
    [items, activeTab, searchQuery]
  );

  const folderCount = items.filter((i) => i.itemType === "folder").length;
  const bookmarkCount = items.filter((i) => i.itemType === "bookmark").length;

  return (
    <div className="flex h-full flex-1 flex-col overflow-y-auto mk-scroll bg-background">
      <div className="sticky top-0 z-10 border-b border-border bg-background px-4 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <PageHeaderContent className="space-y-1.5">
            <div className="mk-eyebrow flex items-center gap-2 text-rose-600/80 dark:text-rose-400/80">
              <Trash2 className="h-3 w-3" />
              <span>Deleted items</span>
              <span className="h-1 w-1 rounded-full bg-border-strong" aria-hidden="true" />
              <span className="font-mono text-2xs normal-case tracking-normal text-muted-foreground">
                {items.length} item{items.length !== 1 ? "s" : ""}
              </span>
            </div>
            <PageTitle>Recycle bin</PageTitle>
            <PageDescription>Inspect or restore deleted folders and sites, or let the retention policy purge them.</PageDescription>
          </PageHeaderContent>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-1.5 p-1 rounded-md bg-card border border-border text-xs">
              <span className="text-xs font-mono text-muted-foreground px-2 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Save for:</span>
              </span>
              {[1, 7, 15, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => handleUpdateRetention(days)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-mono font-medium cursor-pointer transition-colors ${retentionDays === days ? "bg-rose-600 text-white font-medium" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                    }`}
                >
                  {days}d
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleUpdateRetention(0)}
                title="Select permanent retention so items are never automatically purged"
                className={`px-2.5 py-1 rounded-sm text-xs font-mono font-medium cursor-pointer transition-colors flex items-center gap-1 ${retentionDays === 0 ? "bg-emerald-600 text-white font-medium" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
              >
                <span>∞ Permanent</span>
              </button>
            </div>

            {items.length > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowEmptyConfirm(true)}
                className="h-8 px-3 text-xs font-medium cursor-pointer flex items-center gap-1.5 bg-destructive hover:bg-destructive/90 text-destructive-foreground transition-colors shrink-0 rounded-md"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Empty Bin</span>
              </Button>
            )}
          </div>
        </div>

        {notice && (
          <div className="max-w-5xl mx-auto mt-3">
            <div
              className={`p-2.5 rounded-md border text-xs flex items-center gap-2 ${notice.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono"
                : "bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400 font-mono"
                }`}
            >
              {notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              <span>{notice.text}</span>
            </div>
          </div>
        )}

        {showEmptyConfirm && (
          <div className="max-w-5xl mx-auto mt-3 p-3.5 rounded-md border border-rose-500/40 bg-rose-500/10 text-xs space-y-2">
            <div className="flex items-center gap-2 font-semibold text-rose-700 dark:text-rose-300 text-sm">
              <AlertTriangle className="h-4 w-4" />
              <span>Permanently empty Recycle Bin?</span>
            </div>
            <p className="text-muted-foreground text-xs">
              This will permanently delete all {items.length} items from your database. This action cannot be undone.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Button size="sm" variant="destructive" disabled={emptying} onClick={handleEmptyRecycleBin} className="h-7 px-3 text-xs font-medium cursor-pointer">
                {emptying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Yes, Empty Permanently"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShowEmptyConfirm(false)} className="h-7 px-3 text-xs cursor-pointer">
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="max-w-5xl mx-auto w-full px-6 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 rounded-md bg-muted border border-border w-fit text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer ${activeTab === "all" ? "bg-card text-foreground shadow-surface font-medium border border-border" : "text-muted-foreground hover:text-foreground"
                }`}
            >
              All Items ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("folder")}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer flex items-center gap-1.5 ${activeTab === "folder" ? "bg-card text-foreground shadow-surface font-medium border border-border" : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <FolderIcon className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Folders ({folderCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("bookmark")}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer flex items-center gap-1.5 ${activeTab === "bookmark" ? "bg-card text-foreground shadow-surface font-medium border border-border" : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Websites ({bookmarkCount})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search deleted items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 text-xs h-8.5 rounded-xl bg-card border-border text-foreground"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3" skullet-loading="true">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} data-skullet-bar="" className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-3.5 shadow-surface">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
                  <div className="max-w-sm flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-2.5 w-1/2" />
                  </div>
                </div>
                <div className="hidden shrink-0 items-center gap-2 sm:flex">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-7 w-16 rounded-lg" />
                  <Skeleton className="h-7 w-7 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <ErrorState
            title="Could not load recycle bin"
            description={loadError}
            action={
              <Button type="button" variant="outline" size="sm" onClick={fetchItems} className="h-8 text-xs">
                Retry
              </Button>
            }
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            icon={<Trash2 className="h-5 w-5" />}
            title="Recycle bin is empty"
            description={`Deleted folders and bookmarks stay protected here ${
              retentionDays === 0 ? "permanently" : `for ${retentionDays} days`
            } and can be restored anytime.`}
            action={
              <Button variant="outline" size="sm" onClick={() => onNavigateView("all")} className="text-xs h-8 cursor-pointer">
                Browse all bookmarks
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {filteredItems.map((item) => (
              <RecycleBinItemRow
                key={item.id}
                item={item}
                retentionDays={retentionDays}
                isOperating={actionLoadingId === item.id}
                isExpanded={expandedFolderId === item.id}
                onToggleExpand={() => setExpandedFolderId(expandedFolderId === item.id ? null : item.id)}
                onRestore={() => handleRestore(item)}
                onPermanentDelete={() => handlePermanentDelete(item)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
