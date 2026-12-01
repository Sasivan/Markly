"use client";

import * as React from "react";
import {
  Sparkles,
  Star,
  Clock,
  Inbox,
  Compass,
  Search,
  ExternalLink,
} from "lucide-react";
import type { Folder, BookmarkWithDetails } from "@/server/db/schema";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: Folder[];
  bookmarks: BookmarkWithDetails[];
  onSelectFolder: (folderId: string | null) => void;
  onSelectView: (view: "home" | "all" | "collections" | "favorites" | "recent" | "unsorted" | "archive") => void;
  onOpenAddModal: (prefilledUrl?: string) => void;
  onOpenSearchResults?: (query: string) => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  folders,
  bookmarks,
  onSelectFolder,
  onSelectView,
  onOpenAddModal,
  onOpenSearchResults,
}: CommandPaletteProps) {
  const [search, setSearch] = React.useState("");

  const filteredBookmarks = React.useMemo(() => {
    if (!search.trim()) return bookmarks.slice(0, 25);
    const searchTokens = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return bookmarks
      .filter((bm) => {
        const folder = bm.folderId ? folders.find((f) => f.id === bm.folderId) : null;
        const searchable = [
          bm.title || "",
          bm.domain || "",
          bm.url || "",
          bm.description || "",
          ...(bm.tags || []).map((t) => t.name),
          folder?.name || "",
        ]
          .join(" ")
          .toLowerCase();
        return searchTokens.every((token) => searchable.includes(token));
      })
      .slice(0, 25);
  }, [bookmarks, folders, search]);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search Bookmarks and Commands"
      description="Search bookmarks, folders, views, or quick actions"
      className="max-w-xl"
    >
      <Command className="w-full p-0">
        {/* Search Input */}
        <CommandInput
          value={search}
          onValueChange={setSearch}
          onKeyDown={(e) => {
            if (e.key === "Enter" && search.trim()) {
              e.preventDefault();
              onOpenChange(false);
              onOpenSearchResults?.(search.trim());
            }
          }}
          placeholder="Search bookmarks, folders, or press Enter to view all results..."
          autoFocus
        />

        {/* List Results */}
        <CommandList className="mk-scroll max-h-80 p-1.5 text-xs">
          {search.trim() && (
            <CommandGroup heading="Reference Results">
              <CommandItem
                onSelect={() => {
                  onOpenChange(false);
                  onOpenSearchResults?.(search.trim());
                }}
                className="gap-2.5 px-2.5 py-2 font-medium cursor-pointer"
              >
                <Search className="h-4 w-4 text-primary shrink-0" />
                <span className="flex-1 truncate">
                  Open full reference results for &quot;<strong className="text-primary">{search.trim()}</strong>&quot;
                </span>
                <CommandShortcut className="rounded bg-secondary px-1.5 py-0.5 text-3xs tracking-normal border border-border">
                  ↵ Enter
                </CommandShortcut>
              </CommandItem>
            </CommandGroup>
          )}
          <CommandEmpty className="py-6 text-center text-muted-foreground">
            {search.startsWith("http") || search.includes(".") ? (
              <div className="space-y-2">
                <p>Ready to bookmark this link:</p>
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenAddModal(search);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground font-medium text-xs hover:bg-primary/90 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Bookmark &quot;{search}&quot;
                </button>
              </div>
            ) : (
              "No results found."
            )}
          </CommandEmpty>

          {/* Quick Actions */}
          <CommandGroup heading="Actions">
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onOpenAddModal();
              }}
              className="gap-2 px-2.5 py-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-primary" />
              <span>Add new bookmark</span>
              <CommandShortcut className="font-mono tracking-normal">⌘N / N</CommandShortcut>
            </CommandItem>
          </CommandGroup>

          {/* System Views */}
          <CommandGroup heading="Views">
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onSelectFolder(null);
                onSelectView("home");
              }}
              className="gap-2 px-2.5 py-1.5 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Workspace Home</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onSelectFolder(null);
                onSelectView("all");
              }}
              className="gap-2 px-2.5 py-1.5 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Quick Access</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onSelectView("favorites");
              }}
              className="gap-2 px-2.5 py-1.5 cursor-pointer"
            >
              <Star className="h-3.5 w-3.5 text-amber-500" />
              <span>Favorites</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onSelectView("recent");
              }}
              className="gap-2 px-2.5 py-1.5 cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Recently Added</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onSelectView("unsorted");
              }}
              className="gap-2 px-2.5 py-1.5 cursor-pointer"
            >
              <Inbox className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Inbox / Needs Organization</span>
            </CommandItem>
          </CommandGroup>

          {/* Folders */}
          <CommandGroup heading="Folders">
            {folders.map((folder) => (
              <CommandItem
                key={folder.id}
                value={`folder ${folder.name}`}
                onSelect={() => {
                  onOpenChange(false);
                  onSelectFolder(folder.id);
                }}
                className="gap-2 px-2.5 py-1.5 cursor-pointer"
              >
                <FolderIconRenderer icon={folder.icon} className="h-4 w-4" color={folder.color} />
                <span className="truncate">{folder.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>

          {/* Bookmarks */}
          <CommandGroup heading="Bookmarks">
            {filteredBookmarks.map((bm) => {
              const folder = bm.folderId ? folders.find((f) => f.id === bm.folderId) : null;

              return (
                <CommandItem
                  key={bm.id}
                  value={`${bm.title} ${bm.domain} ${bm.url} ${folder?.name || "unsorted"} ${bm.tags?.map((t) => t.name).join(" ") || ""}`}
                  onSelect={() => {
                    if (bm.folderId) {
                      onSelectFolder(bm.folderId);
                      onSelectView("all");
                    } else {
                      onSelectFolder(null);
                      onSelectView("unsorted");
                    }
                    onOpenChange(false);
                  }}
                  className="gap-2.5 px-2.5 py-2 rounded-md cursor-pointer group"
                >
                  <div className="h-5 w-5 rounded bg-secondary flex items-center justify-center text-xs font-mono text-muted-foreground flex-shrink-0">
                    {bm.domain.charAt(0).toUpperCase()}
                  </div>

                  <div className="truncate flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(bm.url, "_blank");
                          onOpenChange(false);
                        }}
                        className="font-medium truncate hover:text-primary hover:underline cursor-pointer"
                        title={`Open site: ${bm.url}`}
                      >
                        {bm.title}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(bm.url, "_blank");
                          onOpenChange(false);
                        }}
                        className="text-muted-foreground hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                        title="Open site in new tab"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-xs text-muted-foreground truncate block font-mono">
                      {bm.domain}
                    </span>
                  </div>

                  {/* Exact folder location badge */}
                  <CommandShortcut className="flex items-center gap-1 tracking-normal">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono bg-secondary text-muted-foreground border border-border group-hover:border-primary/40 group-hover:text-foreground transition-colors"
                      title="Click row to open this folder location"
                    >
                      <FolderIconRenderer icon={folder?.icon || "inbox"} className="h-3 w-3" />
                      <span className="truncate max-w-24">{folder ? folder.name : "Unsorted"}</span>
                    </span>
                  </CommandShortcut>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

