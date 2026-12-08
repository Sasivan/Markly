"use client";

import * as React from "react";
import { ArrowRight, ChevronDown, ChevronRight, Edit2, Layers, Share2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FolderIconRenderer } from "@/components/icons/folder-icon-renderer";
import type { WorkspaceView } from "@/components/workspace/workspace-types";
import type { Folder, FolderTreeNode } from "@/server/db/schema";

interface CollectionViewSharedProps {
  folderTree: FolderTreeNode[];
  unsortedFolder: Folder;
  unsortedCount: number;
  onSelectFolder: (folderId: string, isParent?: boolean) => void;
  onEditCollection: (folder: Folder) => void;
  onShareFolder?: (folder: Folder) => void;
  onSelectView?: (view: WorkspaceView) => void;
  onOpenAddBookmarkToFolder?: (folderId: string) => void;
  onNewSubfolder?: (parentId: string) => void;
}

function TreeFolderRow({
  node,
  depth,
  onSelectFolder,
  onEditCollection,
  onShareFolder,
  onOpenAddBookmarkToFolder,
  onNewSubfolder,
}: {
  node: FolderTreeNode;
  depth: number;
  onSelectFolder: (folderId: string, isParent?: boolean) => void;
  onEditCollection: (folder: Folder) => void;
  onShareFolder?: (folder: Folder) => void;
  onOpenAddBookmarkToFolder?: (folderId: string) => void;
  onNewSubfolder?: (parentId: string) => void;
}) {
  const [isOpen, setIsOpen] = React.useState(true);
  const childCount = node.children?.length || 0;
  const bookmarkCount = node.totalDescendantBookmarkCount || node.bookmarkCount || 0;

  return (
    <div className="select-none">
      <div
        className="relative group flex items-center justify-between py-2 px-3 rounded-lg hover:bg-accent transition-colors"
        style={{ paddingLeft: `${Math.max(12, depth * 22 + 12)}px` }}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {childCount > 0 ? (
            <button
              type="button"
              aria-label={isOpen ? `Collapse ${node.name}` : `Expand ${node.name}`}
              aria-expanded={isOpen}
              onClick={() => setIsOpen(!isOpen)}
              className="relative z-10 h-5 w-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer transition-colors"
            >
              {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-5" />
          )}

          <div
            className="h-7 w-7 rounded-lg flex items-center justify-center text-sm shadow-surface shrink-0"
            style={{ backgroundColor: `${node.color}20` }}
          >
            <FolderIconRenderer icon={node.icon} color={node.color} className="h-3.5 w-3.5" />
          </div>

          <button
            type="button"
            onClick={() => onSelectFolder(node.id, childCount > 0)}
            className="flex items-center gap-2 truncate flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-xs font-medium text-foreground group-hover:text-primary truncate">{node.name}</span>
            <Badge variant="secondary" className="text-xs font-mono tabular-nums px-1.5 py-0 bg-secondary text-foreground border border-border">
              {bookmarkCount} {bookmarkCount === 1 ? "site" : "sites"}
            </Badge>
            {childCount > 0 && (
              <span className="text-xs text-muted-foreground font-mono tabular-nums hidden sm:inline">
                ({childCount} {childCount === 1 ? "subfolder" : "subfolders"})
              </span>
            )}
          </button>
        </div>

        <div className="relative z-10 flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
          {onShareFolder && (
            <button
              type="button"
              aria-label={`Share ${node.name}`}
              onClick={() => onShareFolder(node)}
              className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-secondary cursor-pointer transition-colors"
              title="Share Public Collection"
            >
              <Share2 className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            aria-label={`Edit ${node.name}`}
            onClick={() => onEditCollection(node)}
            className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
            title="Edit"
          >
            <Edit2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onSelectFolder(node.id, childCount > 0)}
            className="h-7 px-2 rounded-md border border-border text-xs font-medium flex items-center gap-1 text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
          >
            <span>Open</span>
            <ArrowRight className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      {isOpen && childCount > 0 && (
        <div className="space-y-0.5 border-l border-border ml-4 my-0.5">
          {node.children.map((child) => (
            <TreeFolderRow
              key={child.id}
              node={child}
              depth={depth + 1}
              onSelectFolder={onSelectFolder}
              onEditCollection={onEditCollection}
              onShareFolder={onShareFolder}
              onOpenAddBookmarkToFolder={onOpenAddBookmarkToFolder}
              onNewSubfolder={onNewSubfolder}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CollectionCardsView({
  folderTree,
  unsortedFolder,
  unsortedCount,
  onSelectFolder,
  onEditCollection,
  onShareFolder,
  onSelectView,
}: CollectionViewSharedProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div
        key={unsortedFolder.id}
        onClick={() => onSelectView?.("unsorted")}
        className="group relative flex cursor-pointer flex-col justify-between rounded-xl border border-dashed border-border-strong bg-card p-4 transition-colors hover:border-primary/50"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-9 w-9 rounded-lg flex items-center justify-center text-xl border border-border/60" style={{ backgroundColor: `${unsortedFolder.color}20` }}>
              <FolderIconRenderer icon={unsortedFolder.icon} color={unsortedFolder.color} className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary" className="text-xs font-mono tabular-nums px-2 py-0.5 bg-secondary text-foreground border border-border">
                {unsortedCount} {unsortedCount === 1 ? "site" : "sites"}
              </Badge>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditCollection(unsortedFolder);
                }}
                className="h-7 px-2 rounded-lg flex items-center gap-1 bg-secondary hover:bg-muted text-foreground text-xs font-medium cursor-pointer transition-colors border border-border/40"
                title="Edit collection details"
              >
                <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Edit</span>
              </button>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{unsortedFolder.name}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Permanent system folder for all uncategorized bookmarks</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            Open Unsorted Collection
            <ArrowRight className="h-3 w-3" />
          </span>
          <span className="text-xs text-muted-foreground font-mono">permanent</span>
        </div>
      </div>

      {folderTree.map((rootNode) => {
        const childCount = rootNode.children?.length || 0;
        const bookmarkCount = rootNode.totalDescendantBookmarkCount || rootNode.bookmarkCount || 0;
        return (
          <div
            key={rootNode.id}
            onClick={() => onSelectFolder(rootNode.id, childCount > 0)}
            className="group relative flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-border-strong hover:shadow-surface"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-9 w-9 rounded-lg flex items-center justify-center text-xl border border-border/60" style={{ backgroundColor: `${rootNode.color}20` }}>
                  <FolderIconRenderer icon={rootNode.icon} color={rootNode.color} className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary" className="text-xs font-mono tabular-nums px-2 py-0.5 bg-secondary text-foreground border border-border">
                    {bookmarkCount} {bookmarkCount === 1 ? "site" : "sites"}
                  </Badge>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditCollection(rootNode);
                    }}
                    className="h-6 px-1.5 rounded-sm flex items-center gap-1 text-muted-foreground hover:bg-accent hover:text-foreground text-2xs font-medium cursor-pointer transition-colors"
                    title="Edit collection details"
                  >
                    <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Edit</span>
                  </button>
                  {onShareFolder && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onShareFolder(rootNode);
                      }}
                      className="h-6 px-1.5 rounded-sm flex items-center gap-1 text-muted-foreground hover:bg-accent hover:text-foreground text-2xs font-medium cursor-pointer transition-colors"
                      title="Share public collection link"
                    >
                      <Share2 className="h-3.5 w-3.5 text-primary" />
                      <span>Share</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{rootNode.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {childCount > 0 ? `Contains ${childCount} nested ${childCount === 1 ? "subfolder" : "subfolders"}` : "Direct standalone collection"}
                </p>
              </div>

              {childCount > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {rootNode.children.slice(0, 3).map((child) => (
                    <span
                      key={child.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectFolder(child.id, (child.children?.length || 0) > 0);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-secondary text-foreground hover:bg-muted transition-colors border border-border/40"
                    >
                      <FolderIconRenderer icon={child.icon} color={child.color} className="h-3 w-3" />
                      <span>{child.name}</span>
                    </span>
                  ))}
                  {childCount > 3 && <span className="text-xs font-mono tabular-nums text-muted-foreground">+{childCount - 3}</span>}
                </div>
              )}
            </div>

            <div className="pt-3 mt-4 border-t border-border flex items-center justify-between text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
              <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                Open Folder &amp; Analytics
                <ArrowRight className="h-3 w-3" />
              </span>
              <Layers className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CollectionTreeView({
  folderTree,
  unsortedFolder,
  unsortedCount,
  onSelectFolder,
  onEditCollection,
  onShareFolder,
  onSelectView,
  onOpenAddBookmarkToFolder,
  onNewSubfolder,
}: CollectionViewSharedProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-surface space-y-1">
      <div className="relative group flex items-center justify-between py-2 px-3 rounded-lg hover:bg-accent transition-colors">
        <button
          type="button"
          onClick={() => onSelectView?.("unsorted")}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="w-5" />
          <span className="h-7 w-7 rounded-lg flex items-center justify-center text-sm shadow-surface shrink-0" style={{ backgroundColor: `${unsortedFolder.color}20` }}>
            <FolderIconRenderer icon={unsortedFolder.icon} color={unsortedFolder.color} className="h-3.5 w-3.5" />
          </span>
          <span className="flex items-center gap-2 truncate">
            <span className="text-xs font-semibold text-foreground truncate">{unsortedFolder.name}</span>
            <Badge variant="outline" className="text-xs px-1.5 py-0 border-border text-muted-foreground">Inbox</Badge>
            <Badge variant="secondary" className="text-xs font-mono tabular-nums px-1.5 py-0 bg-secondary text-foreground border border-border">
              {unsortedCount} {unsortedCount === 1 ? "site" : "sites"}
            </Badge>
          </span>
        </button>
        <div className="relative z-10 flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
          <button type="button" aria-label={`Edit ${unsortedFolder.name}`} onClick={() => onEditCollection(unsortedFolder)} className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer" title="Edit">
            <Edit2 className="h-3 w-3" />
          </button>
          <button type="button" onClick={() => onSelectView?.("unsorted")} className="h-7 px-2 rounded-md border border-border text-xs font-medium flex items-center gap-1 text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer">
            <span>Open</span>
            <ArrowRight className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      <div className="border-t border-border my-1.5" />

      {folderTree.map((rootNode) => (
        <TreeFolderRow
          key={rootNode.id}
          node={rootNode}
          depth={0}
          onSelectFolder={onSelectFolder}
          onEditCollection={onEditCollection}
          onShareFolder={onShareFolder}
          onOpenAddBookmarkToFolder={onOpenAddBookmarkToFolder}
          onNewSubfolder={onNewSubfolder}
        />
      ))}
    </div>
  );
}

export function CollectionTableView({
  folderTree,
  unsortedFolder,
  unsortedCount,
  onSelectFolder,
  onEditCollection,
  onShareFolder,
  onSelectView,
}: CollectionViewSharedProps) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-surface">
      <table className="w-full text-xs text-left">
        <thead className="bg-muted/40 border-b border-border text-muted-foreground font-medium">
          <tr>
            <th className="py-3 px-4">Collection</th>
            <th className="py-3 px-4">Subfolders</th>
            <th className="py-3 px-4">Bookmarks</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          <tr onClick={() => onSelectView?.("unsorted")} className="hover:bg-muted/40 cursor-pointer transition-colors">
            <td className="py-3 px-4">
              <div className="flex items-center gap-2.5 font-medium text-foreground">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center text-sm border border-border/40" style={{ backgroundColor: `${unsortedFolder.color}20` }}>
                  <FolderIconRenderer icon={unsortedFolder.icon} color={unsortedFolder.color} className="h-4 w-4" />
                </div>
                <span>{unsortedFolder.name}</span>
                <Badge variant="outline" className="text-xs px-1.5 py-0 border-border text-muted-foreground">Inbox</Badge>
              </div>
            </td>
            <td className="py-3 px-4 text-muted-foreground font-mono">0</td>
            <td className="py-3 px-4">
              <Badge variant="secondary" className="text-xs font-mono tabular-nums px-2 py-0.5 bg-secondary text-foreground border border-border">
                {unsortedCount} {unsortedCount === 1 ? "site" : "sites"}
              </Badge>
            </td>
            <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-end gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => onEditCollection(unsortedFolder)} className="h-7 w-7 p-0 cursor-pointer hover:bg-secondary" title="Edit collection">
                  <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => onSelectView?.("unsorted")} className="h-7 px-2 text-xs cursor-pointer border-border">
                  <span>Open</span>
                  <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </td>
          </tr>

          {folderTree.map((rootNode) => {
            const childCount = rootNode.children?.length || 0;
            const bookmarkCount = rootNode.totalDescendantBookmarkCount || rootNode.bookmarkCount || 0;
            return (
              <tr key={rootNode.id} onClick={() => onSelectFolder(rootNode.id, childCount > 0)} className="hover:bg-muted/40 cursor-pointer transition-colors">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2.5 font-medium text-foreground">
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center text-sm border border-border/40" style={{ backgroundColor: `${rootNode.color}20` }}>
                      <FolderIconRenderer icon={rootNode.icon} color={rootNode.color} className="h-4 w-4" />
                    </div>
                    <span className="hover:text-primary transition-colors">{rootNode.name}</span>
                  </div>
                </td>
                <td className="py-3 px-4 text-muted-foreground font-mono tabular-nums">
                  {childCount} {childCount === 1 ? "subfolder" : "subfolders"}
                </td>
                <td className="py-3 px-4">
                  <Badge variant="secondary" className="text-xs font-mono tabular-nums px-2 py-0.5 bg-secondary text-foreground border border-border">
                    {bookmarkCount} {bookmarkCount === 1 ? "site" : "sites"}
                  </Badge>
                </td>
                <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1.5">
                    {onShareFolder && (
                      <Button size="sm" variant="ghost" onClick={() => onShareFolder(rootNode)} className="h-7 w-7 p-0 cursor-pointer hover:bg-secondary text-primary" title="Share collection link">
                        <Share2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => onEditCollection(rootNode)} className="h-7 w-7 p-0 cursor-pointer hover:bg-secondary" title="Edit collection">
                      <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onSelectFolder(rootNode.id, childCount > 0)} className="h-7 px-2 text-xs cursor-pointer border-border">
                      <span>Open</span>
                      <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function CollectionCompactView({
  folderTree,
  unsortedFolder,
  unsortedCount,
  onSelectFolder,
  onEditCollection,
  onShareFolder,
  onSelectView,
}: CollectionViewSharedProps) {
  return (
    <div className="rounded-lg border border-border bg-card divide-y divide-border/60 overflow-hidden">
      <div className="relative p-3 flex items-center justify-between gap-3 hover:bg-secondary/50 transition-colors">
        <button
          type="button"
          onClick={() => onSelectView?.("unsorted")}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="h-8 w-8 rounded-md flex items-center justify-center text-sm shrink-0" style={{ backgroundColor: `${unsortedFolder.color}20` }}>
            <FolderIconRenderer icon={unsortedFolder.icon} color={unsortedFolder.color} className="h-4 w-4" />
          </span>
          <span className="block truncate">
            <span className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground truncate">{unsortedFolder.name}</span>
              <Badge variant="outline" className="text-xs px-1.5 py-0 border-border text-muted-foreground font-mono">Inbox</Badge>
            </span>
            <span className="block text-xs text-muted-foreground font-mono mt-0.5">
              {unsortedCount} {unsortedCount === 1 ? "site" : "sites"}
            </span>
          </span>
        </button>
        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          <button type="button" aria-label={`Edit ${unsortedFolder.name}`} onClick={() => onEditCollection(unsortedFolder)} className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors" title="Edit">
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => onSelectView?.("unsorted")} className="h-7 px-2.5 rounded-md border border-border text-xs font-medium flex items-center gap-1 text-foreground hover:bg-secondary cursor-pointer transition-colors">
            <span>Open</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {folderTree.map((rootNode) => {
        const childCount = rootNode.children?.length || 0;
        const bookmarkCount = rootNode.totalDescendantBookmarkCount || rootNode.bookmarkCount || 0;
        return (
          <div
            key={rootNode.id}
            className="relative p-3 flex items-center justify-between gap-3 hover:bg-secondary/50 transition-colors"
          >
            <button
              type="button"
              onClick={() => onSelectFolder(rootNode.id, childCount > 0)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="h-8 w-8 rounded-md flex items-center justify-center text-sm shrink-0" style={{ backgroundColor: `${rootNode.color}20` }}>
                <FolderIconRenderer icon={rootNode.icon} color={rootNode.color} className="h-4 w-4" />
              </span>
              <span className="block truncate">
                <span className="block text-xs font-semibold text-foreground truncate hover:text-primary transition-colors">{rootNode.name}</span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground font-mono mt-0.5">
                  <span>{bookmarkCount} {bookmarkCount === 1 ? "site" : "sites"}</span>
                  {childCount > 0 && (
                    <>
                      <span>•</span>
                      <span>{childCount} {childCount === 1 ? "subfolder" : "subfolders"}</span>
                    </>
                  )}
                </span>
              </span>
            </button>
            <div className="relative z-10 flex items-center gap-1.5 shrink-0">
              {onShareFolder && (
                <button type="button" aria-label={`Share ${rootNode.name}`} onClick={() => onShareFolder(rootNode)} className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-secondary cursor-pointer transition-colors" title="Share public collection link">
                  <Share2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button type="button" aria-label={`Edit ${rootNode.name}`} onClick={() => onEditCollection(rootNode)} className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors" title="Edit">
                <Edit2 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => onSelectFolder(rootNode.id, childCount > 0)} className="h-7 px-2.5 rounded-md border border-border text-xs font-medium flex items-center gap-1 text-foreground hover:bg-secondary cursor-pointer transition-colors">
                <span>Open</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
