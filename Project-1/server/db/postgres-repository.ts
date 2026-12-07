import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { getPgDb } from "./pg-client";
import * as pgSchema from "./pg-schema";
import {
  pgBookmarks,
  pgBookmarkTags,
  pgDeletedBookmarks,
  pgDeletedFolders,
  pgFeedbackReplies,
  pgFeedbacks,
  pgFolders,
  pgRecycleBin,
  pgShares,
  pgSmartCollections,
  pgTags,
  pgUsers,
  pgUserSettings,
} from "./pg-schema";
import {
  buildFolderTreeFromFlat,
  buildGraphData,
  collectDescendantFolderIds,
  computeFolderPathFromList,
  decodeBookmarkCursor,
  encodeBookmarkCursor,
} from "./analytics-helpers";
import type {
  Bookmark,
  BookmarkWithDetails,
  Feedback,
  FeedbackReply,
  FeedbackWithReplies,
  Folder,
  Tag,
  User,
} from "./schema";
import type {
  BulkUpdateBookmarkInput,
  CreateBookmarkInput,
  CreateFolderInput,
  DashboardStatsResult,
  DomainStatsResult,
  GetBookmarksOptions,
  GraphDataResult,
  ImportBatchBookmarkItem,
  ImportBatchResult,
  IRepository,
  RecycleBinEntry,
  RestoreRecycleBinResult,
  ShareLookupResult,
  ShareRecordDTO,
  SmartCollectionRecord,
  StashTabsResult,
  UpdateBookmarkInput,
  UpdateFolderInput,
} from "./types";
import { generateShareId, generateShareToken } from "@/server/auth/share-password";
import { normalizeUrl } from "@/server/scraper/url";
import { log } from "@/server/log";

type PgDb = PostgresJsDatabase<typeof pgSchema>;
type PgTx = Parameters<Parameters<PgDb["transaction"]>[0]>[0];
type PgExecutor = PgDb | PgTx;

const DEFAULT_USER_ID = "usr_default_markly";
const TAG_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4"];

export class PostgresRepository implements IRepository {
  private readonly overrideDb?: PgDb;

  constructor(customDb?: PgDb) {
    this.overrideDb = customDb;
  }

  private get db(): PgDb {
    return this.overrideDb ?? getPgDb();
  }

  private mapBookmarkRow(
    r: typeof pgBookmarks.$inferSelect,
    folderName: string | null,
    tagList: Tag[]
  ): BookmarkWithDetails {
    return {
      id: r.id,
      userId: r.userId,
      folderId: r.folderId ?? null,
      url: r.url,
      canonicalUrl: r.canonicalUrl,
      title: r.title,
      description: r.description ?? null,
      iconUrl: r.iconUrl ?? null,
      imageUrl: r.imageUrl ?? null,
      domain: r.domain,
      isFavorite: Boolean(r.isFavorite),
      isArchived: Boolean(r.isArchived),
      status: r.status,
      visitCount: r.visitCount,
      lastVisitedAt: r.lastVisitedAt ?? null,
      lastClickedAt: r.lastClickedAt ?? r.lastVisitedAt ?? null,
      createdAt: r.createdAt,
      searchText: r.searchText ?? null,
      notes: r.notes ?? null,
      cachedContent: r.cachedContent ?? null,
      folderName,
      tags: tagList,
    };
  }

  private async loadTagMapForBookmarks(
    exec: PgExecutor,
    bookmarkIds: string[],
    userId: string
  ): Promise<Map<string, Tag[]>> {
    const tagMap = new Map<string, Tag[]>();
    if (bookmarkIds.length === 0) return tagMap;

    const rows = await exec
      .select({
        bookmarkId: pgBookmarkTags.bookmarkId,
        id: pgTags.id,
        userId: pgTags.userId,
        name: pgTags.name,
        color: pgTags.color,
        createdAt: pgTags.createdAt,
      })
      .from(pgBookmarkTags)
      .innerJoin(pgTags, eq(pgBookmarkTags.tagId, pgTags.id))
      .where(
        and(
          inArray(pgBookmarkTags.bookmarkId, bookmarkIds),
          eq(pgTags.userId, userId)
        )
      );

    for (const r of rows) {
      const list = tagMap.get(r.bookmarkId) || [];
      list.push({
        id: r.id,
        userId: r.userId,
        name: r.name,
        color: r.color,
        createdAt: r.createdAt,
      });
      tagMap.set(r.bookmarkId, list);
    }

    return tagMap;
  }

  private async attachTagsWithExec(
    exec: PgExecutor,
    bookmarkId: string,
    tagNames: string[],
    userId: string
  ): Promise<void> {
    for (let i = 0; i < tagNames.length; i++) {
      const rawName = tagNames[i].trim().toLowerCase();
      if (!rawName) continue;

      const existing = await exec
        .select()
        .from(pgTags)
        .where(and(eq(pgTags.userId, userId), eq(pgTags.name, rawName)))
        .limit(1);

      let tagId = existing[0]?.id;
      if (!tagId) {
        tagId = `tag_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        await exec
          .insert(pgTags)
          .values({
            id: tagId,
            userId,
            name: rawName,
            color: TAG_COLORS[i % TAG_COLORS.length],
            createdAt: Date.now(),
          })
          .onConflictDoNothing();

        const refetch = await exec
          .select({ id: pgTags.id })
          .from(pgTags)
          .where(and(eq(pgTags.userId, userId), eq(pgTags.name, rawName)))
          .limit(1);
        tagId = refetch[0]?.id;
      }

      if (tagId) {
        await exec
          .insert(pgBookmarkTags)
          .values({ bookmarkId, tagId })
          .onConflictDoNothing();
      }
    }
  }

  private async createBookmarkWithExec(
    exec: PgExecutor,
    data: CreateBookmarkInput
  ): Promise<BookmarkWithDetails> {
    const userId = data.userId;
    if (!userId) throw new Error("userId is required for createBookmark");

    let resolvedFolderId: string | null = null;
    if (data.folderId && typeof data.folderId === "string") {
      const cleanFid = data.folderId.trim();
      if (cleanFid !== "" && cleanFid !== "null" && cleanFid !== "undefined") {
        const found = await exec
          .select({ id: pgFolders.id })
          .from(pgFolders)
          .where(and(eq(pgFolders.id, cleanFid), eq(pgFolders.userId, userId)))
          .limit(1);
        resolvedFolderId = found[0]?.id ?? null;
      }
    }

    const id = `bm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = Date.now();
    const tagStr = (data.tagNames || []).join(" ");
    const combinedSearch = [data.title, data.url, data.description || "", tagStr]
      .join(" ")
      .toLowerCase();

    await exec.insert(pgBookmarks).values({
      id,
      userId,
      folderId: resolvedFolderId,
      url: data.url,
      canonicalUrl: data.canonicalUrl || data.url,
      title: data.title,
      description: data.description || null,
      iconUrl: data.iconUrl || null,
      imageUrl: data.imageUrl || null,
      domain: data.domain,
      isFavorite: Boolean(data.isFavorite),
      isArchived: Boolean(data.isArchived),
      status: data.status || "alive",
      visitCount: 0,
      lastVisitedAt: null,
      lastClickedAt: null,
      createdAt: now,
      searchText: combinedSearch,
      notes: data.notes ?? null,
      cachedContent: data.cachedContent ?? null,
    });

    await exec
      .delete(pgDeletedBookmarks)
      .where(and(eq(pgDeletedBookmarks.id, id), eq(pgDeletedBookmarks.userId, userId)));

    if (data.tagNames && data.tagNames.length > 0) {
      await this.attachTagsWithExec(exec, id, data.tagNames, userId);
    }

    const rows = await exec
      .select()
      .from(pgBookmarks)
      .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
      .limit(1);
    const bm = rows[0];
    let folderName: string | null = null;
    if (bm?.folderId) {
      const f = await exec
        .select({ name: pgFolders.name })
        .from(pgFolders)
        .where(and(eq(pgFolders.id, bm.folderId), eq(pgFolders.userId, userId)))
        .limit(1);
      folderName = f[0]?.name ?? null;
    }
    const tagsMap = await this.loadTagMapForBookmarks(exec, [id], userId);
    return this.mapBookmarkRow(bm, folderName, tagsMap.get(id) || []);
  }

  private async createFolderWithExec(
    exec: PgExecutor,
    data: CreateFolderInput
  ): Promise<Folder> {
    const userId = data.userId;
    const id = data.id || `fld_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = Date.now();

    let position = data.position;
    if (position === undefined) {
      const maxRes = await exec
        .select({ maxPos: sql<number>`coalesce(max(${pgFolders.position}), -1)` })
        .from(pgFolders)
        .where(
          and(
            eq(pgFolders.userId, userId),
            data.parentId ? eq(pgFolders.parentId, data.parentId) : isNull(pgFolders.parentId)
          )
        );
      position = Number(maxRes[0]?.maxPos ?? -1) + 1;
    }

    await exec.insert(pgFolders).values({
      id,
      userId,
      parentId: data.parentId || null,
      name: data.name,
      icon: data.icon || "📁",
      color: data.color || "gray",
      position,
      createdAt: now,
      updatedAt: now,
    });

    await exec
      .delete(pgDeletedFolders)
      .where(and(eq(pgDeletedFolders.id, id), eq(pgDeletedFolders.userId, userId)));

    const created = await exec
      .select()
      .from(pgFolders)
      .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)))
      .limit(1);
    return created[0];
  }

  async ensureDefaultUser() {
    const existing = await this.db
      .select()
      .from(pgUsers)
      .where(eq(pgUsers.id, DEFAULT_USER_ID))
      .limit(1);
    if (!existing[0]) {
      await this.db
        .insert(pgUsers)
        .values({
          id: DEFAULT_USER_ID,
          email: "demo@markly.app",
          displayName: "Markly Explorer",
          avatarUrl: "https://api.dicebear.com/7.x/bottts/svg?seed=Markly",
          createdAt: Date.now(),
        })
        .onConflictDoNothing();
    }
    await this.ensureUserStarterData(DEFAULT_USER_ID);
  }

  async ensureUser(
    userId: string,
    email?: string,
    displayName?: string,
    avatarUrl?: string,
    username?: string
  ) {
    const now = Date.now();
    const existing = await this.db
      .select()
      .from(pgUsers)
      .where(eq(pgUsers.id, userId))
      .limit(1);

    if (!existing[0]) {
      await this.db
        .insert(pgUsers)
        .values({
          id: userId,
          email: email || `${userId}@markly.internal`,
          username: username ? username.trim().toLowerCase() : null,
          displayName: displayName || "Markly User",
          avatarUrl:
            avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${userId}`,
          lastLoginAt: now,
          createdAt: now,
        })
        .onConflictDoNothing();
    } else if (username && !existing[0].username) {
      await this.db
        .update(pgUsers)
        .set({ username: username.trim().toLowerCase() })
        .where(eq(pgUsers.id, userId));
    }
  }

  async getUserByUsername(username: string): Promise<User | null> {
    const rows = await this.db
      .select()
      .from(pgUsers)
      .where(sql`lower(${pgUsers.username}) = lower(${username.trim()})`)
      .limit(1);
    return rows[0] ?? null;
  }

  async getUserById(id: string): Promise<User | null> {
    const rows = await this.db
      .select()
      .from(pgUsers)
      .where(eq(pgUsers.id, id.trim()))
      .limit(1);
    return rows[0] ?? null;
  }

  async recordUserLogin(userId: string) {
    await this.db
      .update(pgUsers)
      .set({ lastLoginAt: Date.now() })
      .where(eq(pgUsers.id, userId));
  }

  async isUsernameTaken(username: string, excludeUserId?: string) {
    const clean = username.trim().toLowerCase();
    const rows = await this.db
      .select({ id: pgUsers.id })
      .from(pgUsers)
      .where(sql`lower(${pgUsers.username}) = ${clean}`)
      .limit(1);
    if (!rows[0]) return false;
    return !excludeUserId || rows[0].id !== excludeUserId;
  }

  async updateUserProfile(
    userId: string,
    updates: {
      username?: string;
      email?: string;
      displayName?: string;
      avatarUrl?: string;
    }
  ) {
    const patch: Partial<typeof pgUsers.$inferInsert> = {};
    if (updates.username !== undefined) patch.username = updates.username.trim().toLowerCase();
    if (updates.email !== undefined) patch.email = updates.email.trim().toLowerCase();
    if (updates.displayName !== undefined) patch.displayName = updates.displayName.trim();
    if (updates.avatarUrl !== undefined) patch.avatarUrl = updates.avatarUrl.trim();
    if (Object.keys(patch).length > 0) {
      await this.db.update(pgUsers).set(patch).where(eq(pgUsers.id, userId));
    }
  }

  async getUserCounts(userId: string) {
    const [fRow, bRow] = await Promise.all([
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(pgFolders)
        .where(eq(pgFolders.userId, userId)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(pgBookmarks)
        .where(eq(pgBookmarks.userId, userId)),
    ]);
    return {
      foldersCount: Number(fRow[0]?.count ?? 0),
      bookmarksCount: Number(bRow[0]?.count ?? 0),
    };
  }

  async ensureUserStarterData(userId: string) {
    await this.db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: pgFolders.id })
        .from(pgFolders)
        .where(eq(pgFolders.userId, userId))
        .limit(1);
      if (existing.length > 0) return;

      const root = await this.createFolderWithExec(tx, {
        name: "Folder",
        icon: "📁",
        color: "#3b82f6",
        userId,
      });
      const dev = await this.createFolderWithExec(tx, {
        name: "Development",
        parentId: root.id,
        icon: "💻",
        color: "#6366f1",
        userId,
      });
      const res = await this.createFolderWithExec(tx, {
        name: "Resources",
        parentId: root.id,
        icon: "🎨",
        color: "#10b981",
        userId,
      });

      const starter = [
        {
          folderId: dev.id,
          url: "https://github.com",
          title: "GitHub",
          domain: "github.com",
          description: "Where the world builds software",
          tags: ["git", "code", "dev"],
        },
        {
          folderId: dev.id,
          url: "https://nextjs.org",
          title: "Next.js by Vercel",
          domain: "nextjs.org",
          description: "The React Framework for the Web",
          tags: ["react", "framework", "web"],
        },
        {
          folderId: dev.id,
          url: "https://developer.mozilla.org",
          title: "MDN Web Docs",
          domain: "developer.mozilla.org",
          description: "Resources for developers, by developers",
          tags: ["docs", "web", "javascript"],
        },
        {
          folderId: res.id,
          url: "https://tailwindcss.com",
          title: "Tailwind CSS",
          domain: "tailwindcss.com",
          description: "Rapidly build modern websites without leaving HTML",
          tags: ["css", "design", "ui"],
        },
        {
          folderId: res.id,
          url: "https://lucide.dev",
          title: "Lucide Icons",
          domain: "lucide.dev",
          description: "Beautiful and consistent icon toolkit",
          tags: ["icons", "svg", "ui"],
        },
        {
          folderId: res.id,
          url: "https://vercel.com",
          title: "Vercel",
          domain: "vercel.com",
          description: "Frontend Cloud for deploying modern web apps",
          tags: ["hosting", "cloud", "deploy"],
        },
      ];

      for (const item of starter) {
        await this.createBookmarkWithExec(tx, {
          userId,
          folderId: item.folderId,
          url: item.url,
          canonicalUrl: item.url,
          title: item.title,
          description: item.description,
          domain: item.domain,
          iconUrl: `https://www.google.com/s2/favicons?domain=${item.domain}&sz=64`,
          isFavorite: true,
          tagNames: item.tags,
        });
      }
    });
  }

  async ensureAdminStarterData(userId: string) {
    const existingHub = await this.db
      .select({ id: pgFolders.id })
      .from(pgFolders)
      .where(
        and(eq(pgFolders.userId, userId), eq(pgFolders.name, "Core Engineering Hub"))
      )
      .limit(1);
    if (existingHub.length === 0) {
      await this.ensureUserStarterData(userId);
    }
  }

  async ensureUnsortedFolder(userId: string): Promise<Folder> {
    const unsortedId = `fld_unsorted_${userId}`;
    const existing = await this.db
      .select()
      .from(pgFolders)
      .where(and(eq(pgFolders.id, unsortedId), eq(pgFolders.userId, userId)))
      .limit(1);
    if (existing[0]) return existing[0];

    const now = Date.now();
    await this.db
      .insert(pgFolders)
      .values({
        id: unsortedId,
        userId,
        parentId: null,
        name: "Unsorted",
        icon: "📥",
        color: "#6b7280",
        position: -999,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();

    const rows = await this.db
      .select()
      .from(pgFolders)
      .where(and(eq(pgFolders.id, unsortedId), eq(pgFolders.userId, userId)))
      .limit(1);
    return rows[0];
  }

  async getAllFolders(userId: string): Promise<Folder[]> {
    return this.db
      .select()
      .from(pgFolders)
      .where(
        and(
          eq(pgFolders.userId, userId),
          ne(pgFolders.id, "__UNSORTED__"),
          sql`${pgFolders.id} NOT LIKE 'fld_unsorted_%'`
        )
      )
      .orderBy(asc(pgFolders.position), asc(pgFolders.createdAt));
  }

  async getFolderById(id: string, userId: string): Promise<Folder | null> {
    const rows = await this.db
      .select()
      .from(pgFolders)
      .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async getDescendantFolderIds(folderId: string, userId: string): Promise<string[]> {
    const allFolders = await this.db
      .select({ id: pgFolders.id, parentId: pgFolders.parentId })
      .from(pgFolders)
      .where(eq(pgFolders.userId, userId));
    return collectDescendantFolderIds(folderId, allFolders);
  }

  async getFolderPath(folderId: string | null, userId: string): Promise<string> {
    if (!folderId) return "Unsorted";
    const allFolders = await this.db
      .select({ id: pgFolders.id, name: pgFolders.name, parentId: pgFolders.parentId })
      .from(pgFolders)
      .where(eq(pgFolders.userId, userId));
    return computeFolderPathFromList(folderId, allFolders);
  }

  async getFolderTree(userId: string) {
    const [allFolders, counts] = await Promise.all([
      this.getAllFolders(userId),
      this.db
        .select({
          folderId: pgBookmarks.folderId,
          count: sql<number>`count(*)::int`,
        })
        .from(pgBookmarks)
        .where(
          and(
            eq(pgBookmarks.userId, userId),
            eq(pgBookmarks.isArchived, false),
            sql`${pgBookmarks.status} != 'trash'`
          )
        )
        .groupBy(pgBookmarks.folderId),
    ]);

    return buildFolderTreeFromFlat(allFolders, counts);
  }

  async createFolder(data: CreateFolderInput): Promise<Folder> {
    return this.createFolderWithExec(this.db, data);
  }

  async updateFolder(
    id: string,
    userId: string,
    updates: UpdateFolderInput
  ): Promise<Folder | null> {
    const existing = await this.getFolderById(id, userId);
    if (!existing) return null;

    await this.db
      .update(pgFolders)
      .set({ ...updates, updatedAt: Date.now() })
      .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)));

    return this.getFolderById(id, userId);
  }

  async reorderFolderRelative(
    folderId: string,
    targetFolderId: string,
    dropPosition: "before" | "after",
    userId: string
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const targetRows = await tx
        .select({ parentId: pgFolders.parentId, position: pgFolders.position })
        .from(pgFolders)
        .where(and(eq(pgFolders.id, targetFolderId), eq(pgFolders.userId, userId)))
        .limit(1);
      const target = targetRows[0];
      if (!target) return false;

      const newPos = dropPosition === "before" ? target.position : target.position + 1;
      await tx
        .update(pgFolders)
        .set({ position: sql`${pgFolders.position} + 1` })
        .where(
          and(
            eq(pgFolders.userId, userId),
            target.parentId
              ? eq(pgFolders.parentId, target.parentId)
              : isNull(pgFolders.parentId),
            gte(pgFolders.position, newPos)
          )
        );

      await tx
        .update(pgFolders)
        .set({
          parentId: target.parentId,
          position: newPos,
          updatedAt: Date.now(),
        })
        .where(and(eq(pgFolders.id, folderId), eq(pgFolders.userId, userId)));

      return true;
    });
  }

  async copyFolder(
    folderId: string,
    targetParentId: string | null,
    userId: string,
    customName?: string
  ): Promise<Folder> {
    const sourceFolder = await this.getFolderById(folderId, userId);
    if (!sourceFolder) {
      throw new Error("Source folder not found or unauthorized");
    }

    if (targetParentId) {
      const targetFolder = await this.getFolderById(targetParentId, userId);
      if (!targetFolder) {
        throw new Error("Target destination folder not found");
      }
      const descendantIds = await this.getDescendantFolderIds(folderId, userId);
      if (targetParentId === folderId || descendantIds.includes(targetParentId)) {
        throw new Error("Cannot copy a folder inside itself or one of its subfolders");
      }
    }

    let newName = customName?.trim();
    if (!newName) {
      newName =
        sourceFolder.parentId === targetParentId
          ? `${sourceFolder.name} (Copy)`
          : sourceFolder.name;
    }

    return this.db.transaction(async (tx) => {
      const copiedRoot = await this.createFolderWithExec(tx, {
        name: newName,
        parentId: targetParentId,
        icon: sourceFolder.icon,
        color: sourceFolder.color,
        userId,
      });

      const copyDirectBookmarks = async (srcFolderId: string, destFolderId: string) => {
        const bms = await tx
          .select()
          .from(pgBookmarks)
          .where(
            and(
              eq(pgBookmarks.folderId, srcFolderId),
              eq(pgBookmarks.userId, userId),
              eq(pgBookmarks.isArchived, false)
            )
          );
        const tagMap = await this.loadTagMapForBookmarks(
          tx,
          bms.map((b) => b.id),
          userId
        );
        for (const bm of bms) {
          const tags = tagMap.get(bm.id) || [];
          await this.createBookmarkWithExec(tx, {
            userId,
            folderId: destFolderId,
            url: bm.url,
            title: bm.title,
            description: bm.description || undefined,
            iconUrl: bm.iconUrl || undefined,
            imageUrl: bm.imageUrl || undefined,
            domain: bm.domain,
            isFavorite: bm.isFavorite,
            status: bm.status,
            tagNames: tags.map((t) => t.name),
          });
        }
      };

      const copySubfolders = async (srcParentId: string, destParentId: string) => {
        const children = await tx
          .select()
          .from(pgFolders)
          .where(and(eq(pgFolders.parentId, srcParentId), eq(pgFolders.userId, userId)))
          .orderBy(asc(pgFolders.position), asc(pgFolders.createdAt));

        for (const child of children) {
          const childCopy = await this.createFolderWithExec(tx, {
            name: child.name,
            parentId: destParentId,
            icon: child.icon,
            color: child.color,
            userId,
          });
          await copyDirectBookmarks(child.id, childCopy.id);
          await copySubfolders(child.id, childCopy.id);
        }
      };

      await copyDirectBookmarks(sourceFolder.id, copiedRoot.id);
      await copySubfolders(sourceFolder.id, copiedRoot.id);
      return copiedRoot;
    });
  }

  async deleteFolder(
    id: string,
    userId: string,
    mode: "move_up" | "delete_all" = "move_up"
  ): Promise<boolean> {
    if (id === "__UNSORTED__" || id.startsWith("fld_unsorted_")) {
      throw new Error("The Unsorted system folder is permanent and cannot be deleted.");
    }

    const folder = await this.getFolderById(id, userId);
    if (!folder) return false;

    const retentionDays = await this.getRecycleBinRetentionDays(userId);
    const allFolderIdsToDelete =
      mode === "move_up" ? [id] : await this.getDescendantFolderIds(id, userId);

    return this.db.transaction(async (tx) => {
      if (mode === "move_up") {
        await tx
          .update(pgFolders)
          .set({ parentId: folder.parentId })
          .where(and(eq(pgFolders.parentId, id), eq(pgFolders.userId, userId)));
        await tx
          .update(pgBookmarks)
          .set({ folderId: folder.parentId })
          .where(and(eq(pgBookmarks.folderId, id), eq(pgBookmarks.userId, userId)));
        await tx
          .delete(pgFolders)
          .where(and(eq(pgFolders.id, id), eq(pgFolders.userId, userId)));
        return true;
      }

      const bmsInside = await tx
        .select()
        .from(pgBookmarks)
        .where(
          and(
            inArray(pgBookmarks.folderId, allFolderIdsToDelete),
            eq(pgBookmarks.userId, userId)
          )
        );
      const bmTagMap = await this.loadTagMapForBookmarks(
        tx,
        bmsInside.map((b) => b.id),
        userId
      );

      for (const bm of bmsInside) {
        const rbId = `rb_bm_${bm.id}`;
        await tx
          .insert(pgRecycleBin)
          .values({
            id: rbId,
            userId,
            itemType: "bookmark",
            itemId: bm.id,
            title: bm.title,
            originalFolderId: bm.folderId,
            icon: bm.iconUrl,
            color: null,
            itemData: JSON.stringify({ ...bm, tags: bmTagMap.get(bm.id) || [] }),
            deletedAt: Date.now(),
            retentionDays,
          })
          .onConflictDoUpdate({
            target: pgRecycleBin.id,
            set: {
              deletedAt: Date.now(),
              retentionDays,
              itemData: JSON.stringify({ ...bm, tags: bmTagMap.get(bm.id) || [] }),
            },
          });
      }

      if (bmsInside.length > 0) {
        await tx
          .delete(pgBookmarks)
          .where(
            and(
              inArray(pgBookmarks.folderId, allFolderIdsToDelete),
              eq(pgBookmarks.userId, userId)
            )
          );
      }

      const folderRows = await tx
        .select()
        .from(pgFolders)
        .where(
          and(inArray(pgFolders.id, allFolderIdsToDelete), eq(pgFolders.userId, userId))
        );

      for (const f of folderRows) {
        const folderBookmarks = bmsInside.filter((b) => b.folderId === f.id);
        await tx
          .insert(pgRecycleBin)
          .values({
            id: `rb_fld_${f.id}`,
            userId,
            itemType: "folder",
            itemId: f.id,
            title: f.name,
            originalFolderId: f.parentId,
            icon: f.icon,
            color: f.color,
            itemData: JSON.stringify({ ...f, bookmarks: folderBookmarks }),
            deletedAt: Date.now(),
            retentionDays,
          })
          .onConflictDoUpdate({
            target: pgRecycleBin.id,
            set: {
              deletedAt: Date.now(),
              retentionDays,
              itemData: JSON.stringify({ ...f, bookmarks: folderBookmarks }),
            },
          });
      }

      await tx
        .delete(pgFolders)
        .where(
          and(inArray(pgFolders.id, allFolderIdsToDelete), eq(pgFolders.userId, userId))
        );

      return true;
    });
  }

  async findDuplicate(
    canonicalUrl: string,
    userId: string
  ): Promise<(Bookmark & { folderName?: string }) | null> {
    const rows = await this.db
      .select()
      .from(pgBookmarks)
      .where(
        and(eq(pgBookmarks.userId, userId), eq(pgBookmarks.canonicalUrl, canonicalUrl))
      )
      .limit(1);
    const item = rows[0];
    if (!item) return null;

    let folderName = "Unsorted";
    if (item.folderId) {
      const f = await this.getFolderById(item.folderId, userId);
      if (f) folderName = f.name;
    }

    return {
      ...item,
      folderName,
    };
  }

  async checkDuplicateUrl(
    rawUrl: string,
    userId: string
  ): Promise<{ exists: boolean; bookmark?: BookmarkWithDetails }> {
    try {
      const u = new URL(rawUrl.trim().startsWith("http") ? rawUrl : `https://${rawUrl}`);
      const canonical = `${u.origin}${u.pathname}`.replace(/\/$/, "");
      const existing = await this.db
        .select({ id: pgBookmarks.id })
        .from(pgBookmarks)
        .where(
          and(
            eq(pgBookmarks.userId, userId),
            or(eq(pgBookmarks.url, rawUrl), eq(pgBookmarks.canonicalUrl, canonical))
          )
        )
        .limit(1);

      if (existing[0]) {
        const bm = await this.getBookmarkById(existing[0].id, userId);
        return { exists: true, bookmark: bm };
      }
      return { exists: false };
    } catch {
      return { exists: false };
    }
  }

  private async buildBookmarkConditions(options: GetBookmarksOptions) {
    const userId = options.userId;
    if (!userId) throw new Error("userId is required");

    const conditions = [
      eq(pgBookmarks.userId, userId),
      sql`${pgBookmarks.status} != 'trash'`,
    ];

    if (options.view === "favorites") {
      conditions.push(eq(pgBookmarks.isFavorite, true), eq(pgBookmarks.isArchived, false));
    } else if (options.view === "recent") {
      conditions.push(eq(pgBookmarks.isArchived, false));
    } else if (options.view === "unsorted") {
      conditions.push(
        eq(pgBookmarks.isArchived, false),
        or(
          isNull(pgBookmarks.folderId),
          eq(pgBookmarks.folderId, ""),
          eq(pgBookmarks.folderId, "__UNSORTED__"),
          sql`${pgBookmarks.folderId} LIKE 'fld_unsorted_%'`
        )!
      );
    } else if (options.view === "archive") {
      conditions.push(eq(pgBookmarks.isArchived, true));
    } else if (!options.includeArchived) {
      conditions.push(eq(pgBookmarks.isArchived, false));
    }

    if (options.folderId !== undefined && options.folderId !== null && options.folderId !== "") {
      if (
        options.folderId === "__UNSORTED__" ||
        options.folderId.startsWith("fld_unsorted_")
      ) {
        conditions.push(
          or(
            eq(pgBookmarks.folderId, options.folderId),
            eq(pgBookmarks.folderId, "__UNSORTED__"),
            isNull(pgBookmarks.folderId),
            eq(pgBookmarks.folderId, "")
          )!
        );
      } else {
        const hasChildren = await this.db
          .select({ id: pgFolders.id })
          .from(pgFolders)
          .where(and(eq(pgFolders.parentId, options.folderId), eq(pgFolders.userId, userId)))
          .limit(1);

        if (options.includeSubfolders || hasChildren.length > 0) {
          const folderIds = await this.getDescendantFolderIds(options.folderId, userId);
          if (folderIds.length > 0) {
            conditions.push(inArray(pgBookmarks.folderId, folderIds));
          } else {
            conditions.push(eq(pgBookmarks.folderId, options.folderId));
          }
        } else {
          conditions.push(eq(pgBookmarks.folderId, options.folderId));
        }
      }
    }

    if (options.domain) {
      conditions.push(eq(pgBookmarks.domain, options.domain));
    }

    if (options.status) {
      conditions.push(eq(pgBookmarks.status, options.status));
    }

    if (options.tag) {
      const tagMatches = await this.db
        .select({ bookmarkId: pgBookmarkTags.bookmarkId })
        .from(pgBookmarkTags)
        .innerJoin(pgTags, eq(pgBookmarkTags.tagId, pgTags.id))
        .where(and(eq(pgTags.name, options.tag), eq(pgTags.userId, userId)));
      const matchedIds = tagMatches.map((m) => m.bookmarkId);
      if (matchedIds.length === 0) return { conditions: null };
      conditions.push(inArray(pgBookmarks.id, matchedIds));
    }

    if (options.search && options.search.trim() !== "") {
      const cleanTerm = options.search.trim();
      const pattern = `%${cleanTerm}%`;
      conditions.push(
        or(
          sql`search_vector @@ websearch_to_tsquery('english', ${cleanTerm})`,
          ilike(pgBookmarks.title, pattern),
          ilike(pgBookmarks.description, pattern),
          ilike(pgBookmarks.domain, pattern),
          ilike(pgBookmarks.url, pattern),
          ilike(pgBookmarks.searchText, pattern)
        )!
      );
    }

    return { conditions };
  }

  async getBookmarks(options: GetBookmarksOptions): Promise<BookmarkWithDetails[]> {
    const userId = options.userId;
    const { conditions } = await this.buildBookmarkConditions(options);
    if (!conditions) return [];

    const baseQuery = this.db
      .select({
        bookmark: pgBookmarks,
        folderName: pgFolders.name,
      })
      .from(pgBookmarks)
      .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
      .where(and(...conditions));

    const rows =
      options.view === "recent"
        ? await baseQuery
            .orderBy(
              desc(
                sql`coalesce(${pgBookmarks.lastClickedAt}, ${pgBookmarks.lastVisitedAt}, ${pgBookmarks.createdAt})`
              ),
              desc(pgBookmarks.id)
            )
            .limit(50)
        : await baseQuery.orderBy(desc(pgBookmarks.createdAt), desc(pgBookmarks.id));

    const tagMap = await this.loadTagMapForBookmarks(
      this.db,
      rows.map((r) => r.bookmark.id),
      userId
    );

    return rows.map((r) =>
      this.mapBookmarkRow(
        r.bookmark,
        r.folderName ?? null,
        tagMap.get(r.bookmark.id) || []
      )
    );
  }

  async getBookmarksPaginated(options: GetBookmarksOptions) {
    const userId = options.userId;
    const limit = Math.min(200, Math.max(1, options.limit || 50));
    const { conditions } = await this.buildBookmarkConditions(options);
    if (!conditions) {
      return { bookmarks: [], totalCount: 0, nextCursor: null, hasMore: false };
    }

    const baseWhere = and(...conditions);
    const countRows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(pgBookmarks)
      .where(baseWhere);
    const totalCount = Number(countRows[0]?.count ?? 0);

    const decoded = decodeBookmarkCursor(options.cursor);
    const sortExpr =
      options.view === "recent"
        ? sql`coalesce(${pgBookmarks.lastClickedAt}, ${pgBookmarks.lastVisitedAt}, ${pgBookmarks.createdAt})`
        : pgBookmarks.createdAt;

    const pagedConditions = [...conditions];
    if (decoded) {
      pagedConditions.push(
        or(
          sql`${sortExpr} < ${decoded.c}`,
          and(sql`${sortExpr} = ${decoded.c}`, sql`${pgBookmarks.id} < ${decoded.id}`)
        )!
      );
    }

    const rawRows = await this.db
      .select({
        bookmark: pgBookmarks,
        folderName: pgFolders.name,
      })
      .from(pgBookmarks)
      .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
      .where(and(...pagedConditions))
      .orderBy(desc(sortExpr), desc(pgBookmarks.id))
      .limit(limit + 1);

    const hasMore = rawRows.length > limit;
    const pageRows = hasMore ? rawRows.slice(0, limit) : rawRows;

    const tagMap = await this.loadTagMapForBookmarks(
      this.db,
      pageRows.map((r) => r.bookmark.id),
      userId
    );

    const bookmarks = pageRows.map((r) =>
      this.mapBookmarkRow(
        r.bookmark,
        r.folderName ?? null,
        tagMap.get(r.bookmark.id) || []
      )
    );

    const lastItem = pageRows[pageRows.length - 1]?.bookmark;
    const lastSortKey = lastItem
      ? options.view === "recent"
        ? lastItem.lastClickedAt ?? lastItem.lastVisitedAt ?? lastItem.createdAt
        : lastItem.createdAt
      : 0;
    const nextCursor =
      hasMore && lastItem ? encodeBookmarkCursor(lastSortKey, lastItem.id) : null;

    return {
      bookmarks,
      totalCount,
      nextCursor,
      hasMore,
    };
  }

  async getBookmarkById(
    bookmarkId: string,
    userId: string
  ): Promise<BookmarkWithDetails | undefined> {
    const rows = await this.db
      .select({
        bookmark: pgBookmarks,
        folderName: pgFolders.name,
      })
      .from(pgBookmarks)
      .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
      .where(and(eq(pgBookmarks.id, bookmarkId), eq(pgBookmarks.userId, userId)))
      .limit(1);

    if (!rows[0]) return undefined;
    const tagMap = await this.loadTagMapForBookmarks(this.db, [bookmarkId], userId);
    return this.mapBookmarkRow(
      rows[0].bookmark,
      rows[0].folderName ?? null,
      tagMap.get(bookmarkId) || []
    );
  }

  async createBookmark(data: CreateBookmarkInput): Promise<BookmarkWithDetails> {
    return this.createBookmarkWithExec(this.db, data);
  }

  async updateBookmark(
    id: string,
    userId: string,
    updates: UpdateBookmarkInput
  ): Promise<BookmarkWithDetails | null> {
    const existing = await this.db
      .select({ id: pgBookmarks.id })
      .from(pgBookmarks)
      .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
      .limit(1);
    if (!existing[0]) return null;

    const { tagNames, ...rest } = updates;
    const patch: Partial<typeof pgBookmarks.$inferInsert> = { ...rest };

    if (patch.url) {
      try {
        let fullUrl = patch.url.trim();
        if (!/^https?:\/\//i.test(fullUrl)) {
          fullUrl = `https://${fullUrl}`;
        }
        patch.url = fullUrl;
        const u = new URL(fullUrl);
        patch.domain = u.hostname.replace(/^www\./, "");
        patch.canonicalUrl = `${u.origin}${u.pathname}`.replace(/\/$/, "");
      } catch {}
    }

    if (patch.folderId !== undefined) {
      if (patch.folderId && typeof patch.folderId === "string") {
        const cleanFid = patch.folderId.trim();
        if (cleanFid !== "" && cleanFid !== "null" && cleanFid !== "undefined") {
          const found = await this.getFolderById(cleanFid, userId);
          patch.folderId = found ? found.id : null;
        } else {
          patch.folderId = null;
        }
      } else {
        patch.folderId = null;
      }
    }

    await this.db.transaction(async (tx) => {
      if (Object.keys(patch).length > 0) {
        await tx
          .update(pgBookmarks)
          .set(patch)
          .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)));
      }

      if (tagNames !== undefined) {
        await tx.delete(pgBookmarkTags).where(eq(pgBookmarkTags.bookmarkId, id));
        if (tagNames.length > 0) {
          await this.attachTagsWithExec(tx, id, tagNames, userId);
        }
      }
    });

    const updated = await this.getBookmarkById(id, userId);
    if (updated) {
      const tagStr = (updated.tags || []).map((t) => t.name).join(" ");
      const combinedSearch = [updated.title, updated.url, updated.description || "", tagStr]
        .join(" ")
        .toLowerCase();
      await this.db
        .update(pgBookmarks)
        .set({ searchText: combinedSearch })
        .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)));
      updated.searchText = combinedSearch;
    }

    return updated ?? null;
  }

  async deleteBookmark(id: string, userId: string): Promise<boolean> {
    try {
      const retentionDays = await this.getRecycleBinRetentionDays(userId);
      return await this.db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(pgBookmarks)
          .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
          .limit(1);
        const bm = rows[0];
        if (!bm) return false;

        const tagMap = await this.loadTagMapForBookmarks(tx, [id], userId);
        const tags = tagMap.get(id) || [];

        await tx
          .insert(pgRecycleBin)
          .values({
            id: `rb_bm_${id}`,
            userId,
            itemType: "bookmark",
            itemId: id,
            title: bm.title,
            originalFolderId: bm.folderId,
            icon: bm.iconUrl,
            color: null,
            itemData: JSON.stringify({ ...bm, tags }),
            deletedAt: Date.now(),
            retentionDays,
          })
          .onConflictDoUpdate({
            target: pgRecycleBin.id,
            set: {
              deletedAt: Date.now(),
              retentionDays,
              itemData: JSON.stringify({ ...bm, tags }),
            },
          });

        await tx
          .delete(pgBookmarks)
          .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)));
        return true;
      });
    } catch (e) {
      log.error("Postgres deleteBookmark failed", { error: e });
      return false;
    }
  }

  async attachTagsToBookmark(
    bookmarkId: string,
    tagNames: string[],
    userId: string
  ) {
    const owned = await this.db
      .select({ id: pgBookmarks.id })
      .from(pgBookmarks)
      .where(and(eq(pgBookmarks.id, bookmarkId), eq(pgBookmarks.userId, userId)))
      .limit(1);
    if (!owned[0]) return;
    await this.attachTagsWithExec(this.db, bookmarkId, tagNames, userId);
  }

  async copyBookmark(
    bookmarkId: string,
    targetFolderId: string | null,
    userId: string,
    customTitle?: string
  ): Promise<BookmarkWithDetails> {
    const sourceBm = await this.getBookmarkById(bookmarkId, userId);
    if (!sourceBm) {
      throw new Error("Bookmark not found or unauthorized");
    }

    if (targetFolderId) {
      const targetFolder = await this.getFolderById(targetFolderId, userId);
      if (!targetFolder) {
        throw new Error("Target folder not found");
      }
    }

    return this.createBookmark({
      userId,
      folderId: targetFolderId,
      url: sourceBm.url,
      title: customTitle?.trim() || sourceBm.title,
      description: sourceBm.description || undefined,
      iconUrl: sourceBm.iconUrl || undefined,
      imageUrl: sourceBm.imageUrl || undefined,
      domain: sourceBm.domain,
      isFavorite: sourceBm.isFavorite,
      status: sourceBm.status,
      tagNames: sourceBm.tags.map((t) => t.name),
    });
  }

  async bulkCopyBookmarks(
    bookmarkIds: string[],
    targetFolderId: string | null,
    userId: string
  ): Promise<{ copiedCount: number }> {
    if (targetFolderId) {
      const targetFolder = await this.getFolderById(targetFolderId, userId);
      if (!targetFolder) {
        throw new Error("Target folder not found");
      }
    }

    return this.db.transaction(async (tx) => {
      let copiedCount = 0;
      for (const id of bookmarkIds) {
        const rows = await tx
          .select()
          .from(pgBookmarks)
          .where(and(eq(pgBookmarks.id, id), eq(pgBookmarks.userId, userId)))
          .limit(1);
        const bm = rows[0];
        if (!bm) continue;
        const tagMap = await this.loadTagMapForBookmarks(tx, [id], userId);
        await this.createBookmarkWithExec(tx, {
          userId,
          folderId: targetFolderId,
          url: bm.url,
          title: bm.title,
          description: bm.description || undefined,
          iconUrl: bm.iconUrl || undefined,
          imageUrl: bm.imageUrl || undefined,
          domain: bm.domain,
          isFavorite: bm.isFavorite,
          status: bm.status,
          tagNames: (tagMap.get(id) || []).map((t) => t.name),
        });
        copiedCount++;
      }
      return { copiedCount };
    });
  }

  async bulkUpdate(
    ids: string[],
    updates: BulkUpdateBookmarkInput,
    userId: string
  ): Promise<void> {
    if (ids.length === 0) return;
    const patch: Partial<typeof pgBookmarks.$inferInsert> = {};
    if (updates.folderId !== undefined) patch.folderId = updates.folderId;
    if (updates.isFavorite !== undefined) patch.isFavorite = updates.isFavorite;
    if (updates.isArchived !== undefined) patch.isArchived = updates.isArchived;
    if (updates.status !== undefined) patch.status = updates.status;
    if (Object.keys(patch).length === 0) return;

    await this.db.transaction(async (tx) => {
      await tx
        .update(pgBookmarks)
        .set(patch)
        .where(and(inArray(pgBookmarks.id, ids), eq(pgBookmarks.userId, userId)));
    });
  }

  async bulkDelete(ids: string[], userId: string): Promise<void> {
    if (ids.length === 0) return;
    const retentionDays = await this.getRecycleBinRetentionDays(userId);
    await this.db.transaction(async (tx) => {
      const targetBms = await tx
        .select()
        .from(pgBookmarks)
        .where(and(inArray(pgBookmarks.id, ids), eq(pgBookmarks.userId, userId)));

      if (targetBms.length === 0) return;
      const tagMap = await this.loadTagMapForBookmarks(
        tx,
        targetBms.map((b) => b.id),
        userId
      );

      for (const bm of targetBms) {
        const snapshot = JSON.stringify({ ...bm, tags: tagMap.get(bm.id) || [] });
        await tx
          .insert(pgRecycleBin)
          .values({
            id: `rb_bm_${bm.id}`,
            userId,
            itemType: "bookmark",
            itemId: bm.id,
            title: bm.title,
            originalFolderId: bm.folderId,
            icon: bm.iconUrl,
            color: null,
            itemData: snapshot,
            deletedAt: Date.now(),
            retentionDays,
          })
          .onConflictDoUpdate({
            target: pgRecycleBin.id,
            set: { deletedAt: Date.now(), retentionDays, itemData: snapshot },
          });
      }

      await tx
        .delete(pgBookmarks)
        .where(and(inArray(pgBookmarks.id, ids), eq(pgBookmarks.userId, userId)));
    });
  }

  async recordVisit(bookmarkId: string, userId: string): Promise<boolean> {
    const now = Date.now();
    const updated = await this.db
      .update(pgBookmarks)
      .set({
        visitCount: sql`coalesce(${pgBookmarks.visitCount}, 0) + 1`,
        lastVisitedAt: now,
        lastClickedAt: now,
      })
      .where(and(eq(pgBookmarks.id, bookmarkId), eq(pgBookmarks.userId, userId)))
      .returning({ id: pgBookmarks.id });
    return updated.length > 0;
  }

  async stashOpenTabs(
    userId: string,
    folderName: string,
    tabs: Array<{ title?: string; url: string }>,
    options?: { color?: string; icon?: string }
  ): Promise<StashTabsResult | null> {
    if (!userId || !Array.isArray(tabs) || tabs.length === 0) return null;
    return this.db.transaction(async (tx) => {
      const folder = await this.createFolderWithExec(tx, {
        userId,
        name: folderName || `Stashed Tabs (${new Date().toLocaleDateString()})`,
        icon: options?.icon || "Layers",
        color: options?.color || "#3b82f6",
      });

      let count = 0;
      for (const tab of tabs) {
        if (!tab.url) continue;
        let domain = "example.com";
        try {
          domain = new URL(tab.url).hostname.replace(/^www\./, "");
        } catch {}
        await this.createBookmarkWithExec(tx, {
          userId,
          title: tab.title || domain,
          url: tab.url,
          domain,
          folderId: folder.id,
        });
        count++;
      }

      return { folder, bookmarksCount: count };
    });
  }

  async importBatch(
    userId: string,
    items: ImportBatchBookmarkItem[],
    folderNamesToEnsure: string[] = []
  ): Promise<ImportBatchResult> {
    return this.db.transaction(async (tx) => {
      let importedCount = 0;
      let createdFoldersCount = 0;

      const existingFolders = await tx
        .select()
        .from(pgFolders)
        .where(eq(pgFolders.userId, userId));
      const folderMap = new Map<string, string>();
      const folderIdSet = new Set<string>();
      for (const f of existingFolders) {
        folderMap.set(f.name.toLowerCase(), f.id);
        folderIdSet.add(f.id);
      }

      for (const fName of folderNamesToEnsure) {
        const key = fName.trim().toLowerCase();
        if (key && !folderMap.has(key)) {
          const newFolder = await this.createFolderWithExec(tx, {
            name: fName.trim(),
            userId,
          });
          folderMap.set(key, newFolder.id);
          folderIdSet.add(newFolder.id);
          createdFoldersCount++;
        }
      }

      for (const item of items) {
        const normalized = item.canonicalUrl
          ? { url: item.url, canonicalUrl: item.canonicalUrl, domain: item.domain }
          : normalizeUrl(item.url);

        const existingDup = await tx
          .select({ id: pgBookmarks.id })
          .from(pgBookmarks)
          .where(
            and(
              eq(pgBookmarks.userId, userId),
              eq(pgBookmarks.canonicalUrl, normalized.canonicalUrl)
            )
          )
          .limit(1);
        if (existingDup.length > 0) continue;

        let resolvedFolderId: string | null = null;
        if (item.folderId && folderIdSet.has(item.folderId)) {
          resolvedFolderId = item.folderId;
        } else if (item.folderName) {
          const key = item.folderName.trim().toLowerCase();
          if (key) {
            if (folderMap.has(key)) {
              resolvedFolderId = folderMap.get(key) || null;
            } else {
              const newFolder = await this.createFolderWithExec(tx, {
                name: item.folderName.trim(),
                userId,
              });
              folderMap.set(key, newFolder.id);
              folderIdSet.add(newFolder.id);
              resolvedFolderId = newFolder.id;
              createdFoldersCount++;
            }
          }
        }

        await this.createBookmarkWithExec(tx, {
          url: normalized.url,
          canonicalUrl: normalized.canonicalUrl,
          title: item.title || normalized.domain,
          description: item.description,
          domain: normalized.domain,
          iconUrl: item.iconUrl,
          folderId: resolvedFolderId,
          isFavorite: Boolean(item.isFavorite),
          tagNames: item.tagNames || [],
          userId,
        });
        importedCount++;
      }

      return { importedCount, createdFoldersCount };
    });
  }

  async getRecycleBinRetentionDays(userId?: string): Promise<number> {
    const key = userId
      ? `recycle_bin_retention_days_${userId}`
      : "recycle_bin_retention_days";
    const rows = await this.db
      .select()
      .from(pgUserSettings)
      .where(eq(pgUserSettings.key, key))
      .limit(1);
    if (rows[0]) {
      const parsed = parseInt(rows[0].value, 10);
      if (!isNaN(parsed) && [0, 1, 7, 15, 30].includes(parsed)) return parsed;
    }
    return 30;
  }

  async setRecycleBinRetentionDays(days: number, userId?: string): Promise<void> {
    if (![0, 1, 7, 15, 30].includes(days)) {
      throw new Error("Invalid retention period");
    }
    const key = userId
      ? `recycle_bin_retention_days_${userId}`
      : "recycle_bin_retention_days";
    await this.db
      .insert(pgUserSettings)
      .values({ key, value: String(days) })
      .onConflictDoUpdate({
        target: pgUserSettings.key,
        set: { value: String(days) },
      });
  }

  async getRecycleBinItems(userId: string): Promise<RecycleBinEntry[]> {
    const retentionDays = await this.getRecycleBinRetentionDays(userId);
    if (retentionDays > 0) {
      const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
      await this.db
        .delete(pgRecycleBin)
        .where(
          and(eq(pgRecycleBin.userId, userId), sql`${pgRecycleBin.deletedAt} < ${cutoff}`)
        );
    }

    const rows = await this.db
      .select()
      .from(pgRecycleBin)
      .where(eq(pgRecycleBin.userId, userId))
      .orderBy(desc(pgRecycleBin.deletedAt));

    const now = Date.now();
    return rows.map((r) => {
      let expiresInDays = 9999;
      let expiresInHours = 99999;
      if (retentionDays > 0) {
        const expiresAt = r.deletedAt + retentionDays * 24 * 60 * 60 * 1000;
        const remainingMs = Math.max(0, expiresAt - now);
        expiresInDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
        expiresInHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
      }
      return {
        id: r.id,
        userId: r.userId,
        itemType: r.itemType,
        itemId: r.itemId,
        title: r.title,
        originalFolderId: r.originalFolderId ?? null,
        originalFolderName: r.originalFolderName ?? null,
        icon: r.icon ?? null,
        color: r.color ?? null,
        itemData: r.itemData,
        deletedAt: r.deletedAt,
        retentionDays,
        expiresInDays,
        expiresInHours,
      };
    });
  }

  async restoreRecycleBinItem(
    id: string,
    userId: string
  ): Promise<RestoreRecycleBinResult> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(pgRecycleBin)
        .where(
          and(
            eq(pgRecycleBin.userId, userId),
            or(eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, id))
          )
        )
        .limit(1);
      const item = rows[0];
      if (!item) return { success: false, error: "Item not found in Recycle Bin" };

      const data = JSON.parse(item.itemData) as Record<string, unknown>;

      if (item.itemType === "folder") {
        let parentId = (data.parentId as string | null | undefined) ??
          (data.parent_id as string | null | undefined) ??
          null;
        if (parentId) {
          const p = await tx
            .select({ id: pgFolders.id })
            .from(pgFolders)
            .where(and(eq(pgFolders.id, parentId), eq(pgFolders.userId, userId)))
            .limit(1);
          if (!p[0]) parentId = null;
        }

        const folderId = String(data.id);
        await tx
          .insert(pgFolders)
          .values({
            id: folderId,
            userId,
            parentId,
            name: String(data.name || item.title),
            icon: String(data.icon || "📁"),
            color: String(data.color || "gray"),
            position: Number(data.position || 0),
            createdAt: Number(data.createdAt || data.created_at || Date.now()),
            updatedAt: Date.now(),
          })
          .onConflictDoUpdate({
            target: pgFolders.id,
            set: { parentId, name: String(data.name || item.title), updatedAt: Date.now() },
          });

        const childBookmarks = Array.isArray(data.bookmarks)
          ? (data.bookmarks as Array<Record<string, unknown>>)
          : [];
        for (const b of childBookmarks) {
          const bId = String(b.id);
          await tx
            .insert(pgBookmarks)
            .values({
              id: bId,
              userId,
              folderId,
              url: String(b.url),
              canonicalUrl: String(b.canonical_url || b.canonicalUrl || b.url),
              title: String(b.title || "Untitled"),
              description: (b.description as string) || null,
              iconUrl: (b.icon_url || b.iconUrl || null) as string | null,
              imageUrl: (b.image_url || b.imageUrl || null) as string | null,
              domain: String(b.domain || "example.com"),
              isFavorite: Boolean(b.is_favorite ?? b.isFavorite),
              isArchived: Boolean(b.is_archived ?? b.isArchived),
              status: "alive",
              visitCount: Number(b.visit_count ?? b.visitCount ?? 0),
              lastVisitedAt: (b.last_visited_at ?? b.lastVisitedAt ?? null) as number | null,
              lastClickedAt: (b.last_clicked_at ?? b.lastClickedAt ?? null) as number | null,
              createdAt: Number(b.created_at ?? b.createdAt ?? Date.now()),
              searchText: (b.search_text ?? b.searchText ?? null) as string | null,
            })
            .onConflictDoNothing();

          await tx
            .delete(pgDeletedBookmarks)
            .where(and(eq(pgDeletedBookmarks.id, bId), eq(pgDeletedBookmarks.userId, userId)));
          await tx
            .delete(pgRecycleBin)
            .where(
              and(
                eq(pgRecycleBin.itemId, bId),
                eq(pgRecycleBin.itemType, "bookmark"),
                eq(pgRecycleBin.userId, userId)
              )
            );
        }

        await tx
          .delete(pgDeletedFolders)
          .where(and(eq(pgDeletedFolders.id, folderId), eq(pgDeletedFolders.userId, userId)));
        await tx
          .delete(pgRecycleBin)
          .where(and(eq(pgRecycleBin.id, item.id), eq(pgRecycleBin.userId, userId)));

        const restoredFolder = await tx
          .select()
          .from(pgFolders)
          .where(and(eq(pgFolders.id, folderId), eq(pgFolders.userId, userId)))
          .limit(1);
        return { success: true, item: restoredFolder[0] ?? null, type: "folder" };
      }

      let targetFolderId = (data.folderId ?? data.folder_id ?? null) as string | null;
      if (targetFolderId) {
        const f = await tx
          .select({ id: pgFolders.id })
          .from(pgFolders)
          .where(and(eq(pgFolders.id, targetFolderId), eq(pgFolders.userId, userId)))
          .limit(1);
        if (!f[0]) targetFolderId = null;
      }

      const bmId = String(data.id);
      await tx
        .insert(pgBookmarks)
        .values({
          id: bmId,
          userId,
          folderId: targetFolderId,
          url: String(data.url),
          canonicalUrl: String(data.canonicalUrl || data.canonical_url || data.url),
          title: String(data.title || item.title),
          description: (data.description as string) || null,
          iconUrl: (data.iconUrl ?? data.icon_url ?? null) as string | null,
          imageUrl: (data.imageUrl ?? data.image_url ?? null) as string | null,
          domain: String(data.domain || "example.com"),
          isFavorite: Boolean(data.isFavorite ?? data.is_favorite),
          isArchived: Boolean(data.isArchived ?? data.is_archived),
          status: "alive",
          visitCount: Number(data.visitCount ?? data.visit_count ?? 0),
          lastVisitedAt: (data.lastVisitedAt ?? data.last_visited_at ?? null) as number | null,
          lastClickedAt: (data.lastClickedAt ?? data.last_clicked_at ?? null) as number | null,
          createdAt: Number(data.createdAt ?? data.created_at ?? Date.now()),
          searchText: (data.searchText ?? data.search_text ?? null) as string | null,
        })
        .onConflictDoNothing();

      if (Array.isArray(data.tags)) {
        for (const t of data.tags as Array<{ id: string; name: string; color?: string }>) {
          await tx
            .insert(pgTags)
            .values({
              id: t.id,
              userId,
              name: t.name,
              color: t.color || "#3b82f6",
              createdAt: Date.now(),
            })
            .onConflictDoNothing();
          await tx
            .insert(pgBookmarkTags)
            .values({ bookmarkId: bmId, tagId: t.id })
            .onConflictDoNothing();
        }
      }

      await tx
        .delete(pgDeletedBookmarks)
        .where(and(eq(pgDeletedBookmarks.id, bmId), eq(pgDeletedBookmarks.userId, userId)));
      await tx
        .delete(pgRecycleBin)
        .where(and(eq(pgRecycleBin.id, item.id), eq(pgRecycleBin.userId, userId)));

      const restoredBm = await tx
        .select()
        .from(pgBookmarks)
        .where(and(eq(pgBookmarks.id, bmId), eq(pgBookmarks.userId, userId)))
        .limit(1);
      return { success: true, item: restoredBm[0] ?? null, type: "bookmark" };
    });
  }

  async permanentlyDeleteRecycleBinItem(id: string, userId: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(pgRecycleBin)
        .where(
          and(
            eq(pgRecycleBin.userId, userId),
            or(eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, id))
          )
        )
        .limit(1);
      const item = rows[0];
      if (!item) return false;

      const rawId = item.itemId || id.replace(/^rb_(bm|fld)_/, "");
      if (item.itemType === "folder") {
        await tx
          .insert(pgDeletedFolders)
          .values({ id: rawId, userId, deletedAt: Date.now() })
          .onConflictDoNothing();
        await tx
          .delete(pgRecycleBin)
          .where(
            and(
              eq(pgRecycleBin.userId, userId),
              or(
                eq(pgRecycleBin.originalFolderId, rawId),
                eq(pgRecycleBin.id, id),
                eq(pgRecycleBin.itemId, rawId)
              )
            )
          );
      } else {
        await tx
          .insert(pgDeletedBookmarks)
          .values({ id: rawId, userId, deletedAt: Date.now() })
          .onConflictDoNothing();
        await tx
          .delete(pgRecycleBin)
          .where(
            and(
              eq(pgRecycleBin.userId, userId),
              or(eq(pgRecycleBin.id, id), eq(pgRecycleBin.itemId, rawId))
            )
          );
      }

      return true;
    });
  }

  async emptyRecycleBin(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const items = await tx
        .select()
        .from(pgRecycleBin)
        .where(eq(pgRecycleBin.userId, userId));
      for (const item of items) {
        if (item.itemType === "folder") {
          await tx
            .insert(pgDeletedFolders)
            .values({ id: item.itemId, userId, deletedAt: Date.now() })
            .onConflictDoNothing();
        } else {
          await tx
            .insert(pgDeletedBookmarks)
            .values({ id: item.itemId, userId, deletedAt: Date.now() })
            .onConflictDoNothing();
        }
      }
      await tx.delete(pgRecycleBin).where(eq(pgRecycleBin.userId, userId));
    });
  }

  async getDashboardStats(
    userId: string,
    folderId?: string | null,
    includeSubfolders: boolean = false
  ): Promise<DashboardStatsResult> {
    let folderIds: string[] = [];
    if (folderId) {
      folderIds = includeSubfolders
        ? await this.getDescendantFolderIds(folderId, userId)
        : [folderId];
    }

    const baseConds = [
      eq(pgBookmarks.userId, userId),
      eq(pgBookmarks.isArchived, false),
      sql`${pgBookmarks.status} != 'trash'`,
    ];
    if (folderIds.length > 0) {
      baseConds.push(inArray(pgBookmarks.folderId, folderIds));
    }
    const baseWhere = and(...baseConds);
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const [
      totalRows,
      folderRows,
      weekRows,
      deadRows,
      topDomains,
      folderBreakdownRows,
      timelineRows,
      tagDistRows,
    ] = await Promise.all([
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(pgBookmarks)
        .where(baseWhere),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(pgFolders)
        .where(eq(pgFolders.userId, userId)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(pgBookmarks)
        .where(and(baseWhere, gte(pgBookmarks.createdAt, sevenDaysAgo))),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(pgBookmarks)
        .where(and(baseWhere, eq(pgBookmarks.status, "dead"))),
      this.db
        .select({
          domain: pgBookmarks.domain,
          count: sql<number>`count(*)::int`,
        })
        .from(pgBookmarks)
        .where(baseWhere)
        .groupBy(pgBookmarks.domain)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
      this.db
        .select({
          id: pgFolders.id,
          name: pgFolders.name,
          parent_id: pgFolders.parentId,
          count: sql<number>`count(${pgBookmarks.id})::int`,
        })
        .from(pgFolders)
        .leftJoin(
          pgBookmarks,
          and(
            eq(pgFolders.id, pgBookmarks.folderId),
            eq(pgBookmarks.isArchived, false),
            sql`${pgBookmarks.status} != 'trash'`
          )
        )
        .where(eq(pgFolders.userId, userId))
        .groupBy(pgFolders.id, pgFolders.name, pgFolders.parentId),
      this.db
        .select({
          date: sql<string>`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(pgBookmarks)
        .where(baseWhere)
        .groupBy(
          sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`
        )
        .orderBy(
          asc(
            sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`
          )
        ),
      this.db
        .select({
          name: pgTags.name,
          color: pgTags.color,
          count: sql<number>`count(${pgBookmarkTags.bookmarkId})::int`,
        })
        .from(pgTags)
        .innerJoin(pgBookmarkTags, eq(pgTags.id, pgBookmarkTags.tagId))
        .innerJoin(pgBookmarks, eq(pgBookmarkTags.bookmarkId, pgBookmarks.id))
        .where(and(eq(pgTags.userId, userId), baseWhere))
        .groupBy(pgTags.id, pgTags.name, pgTags.color)
        .orderBy(desc(sql`count(${pgBookmarkTags.bookmarkId})`))
        .limit(8),
    ]);

    return {
      totalBookmarks: Number(totalRows[0]?.count ?? 0),
      totalFolders: Number(folderRows[0]?.count ?? 0),
      addedThisWeek: Number(weekRows[0]?.count ?? 0),
      deadLinks: Number(deadRows[0]?.count ?? 0),
      topDomain: topDomains[0]?.domain || "N/A",
      topDomains: topDomains.map((d) => ({ domain: d.domain, count: Number(d.count) })),
      folderBreakdown: folderBreakdownRows.map((f) => ({
        id: f.id,
        name: f.name,
        parent_id: f.parent_id ?? null,
        count: Number(f.count),
      })),
      timeline: timelineRows.map((t) => ({ date: t.date, count: Number(t.count) })),
      tagDistribution: tagDistRows.map((t) => ({
        name: t.name,
        color: t.color,
        count: Number(t.count),
      })),
    };
  }

  async getDomainStats(domain: string, userId: string): Promise<DomainStatsResult> {
    const cleanDomain = domain.toLowerCase().replace(/^www\./, "");
    const domainWhere = and(
      eq(pgBookmarks.userId, userId),
      eq(pgBookmarks.domain, cleanDomain),
      eq(pgBookmarks.isArchived, false),
      sql`${pgBookmarks.status} != 'trash'`
    );

    const [
      summaryRows,
      folderDistRows,
      tagDistRows,
      timelineRows,
      recentRows,
      mostRows,
    ] = await Promise.all([
      this.db
        .select({
          totalBookmarks: sql<number>`count(*)::int`,
          totalVisits: sql<number>`coalesce(sum(coalesce(${pgBookmarks.visitCount}, 0)), 0)::int`,
          lastVisitedAt: sql<number | null>`max(${pgBookmarks.lastVisitedAt})`,
          aliveCount: sql<number>`sum(case when ${pgBookmarks.status} = 'alive' then 1 else 0 end)::int`,
          deadCount: sql<number>`sum(case when ${pgBookmarks.status} = 'dead' then 1 else 0 end)::int`,
          pendingCount: sql<number>`sum(case when ${pgBookmarks.status} = 'pending' then 1 else 0 end)::int`,
          iconUrl: sql<string | null>`max(${pgBookmarks.iconUrl})`,
        })
        .from(pgBookmarks)
        .where(domainWhere),
      this.db
        .select({
          id: sql<string>`coalesce(${pgBookmarks.folderId}, 'unsorted')`,
          name: sql<string>`coalesce(${pgFolders.name}, 'Unsorted')`,
          count: sql<number>`count(*)::int`,
        })
        .from(pgBookmarks)
        .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
        .where(domainWhere)
        .groupBy(
          sql`coalesce(${pgBookmarks.folderId}, 'unsorted')`,
          sql`coalesce(${pgFolders.name}, 'Unsorted')`
        )
        .orderBy(desc(sql`count(*)`)),
      this.db
        .select({
          name: pgTags.name,
          color: pgTags.color,
          count: sql<number>`count(${pgBookmarkTags.bookmarkId})::int`,
        })
        .from(pgTags)
        .innerJoin(pgBookmarkTags, eq(pgTags.id, pgBookmarkTags.tagId))
        .innerJoin(pgBookmarks, eq(pgBookmarkTags.bookmarkId, pgBookmarks.id))
        .where(and(eq(pgTags.userId, userId), domainWhere))
        .groupBy(pgTags.id, pgTags.name, pgTags.color)
        .orderBy(desc(sql`count(${pgBookmarkTags.bookmarkId})`))
        .limit(15),
      this.db
        .select({
          date: sql<string>`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(pgBookmarks)
        .where(domainWhere)
        .groupBy(
          sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`
        )
        .orderBy(
          asc(
            sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`
          )
        ),
      this.db
        .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
        .from(pgBookmarks)
        .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
        .where(domainWhere)
        .orderBy(desc(pgBookmarks.createdAt))
        .limit(100),
      this.db
        .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
        .from(pgBookmarks)
        .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
        .where(domainWhere)
        .orderBy(desc(pgBookmarks.visitCount), desc(pgBookmarks.createdAt))
        .limit(10),
    ]);

    const combinedIds = Array.from(
      new Set([
        ...recentRows.map((r) => r.bookmark.id),
        ...mostRows.map((r) => r.bookmark.id),
      ])
    );
    const tagMap = await this.loadTagMapForBookmarks(this.db, combinedIds, userId);

    const recentBookmarks = recentRows.map((r) =>
      this.mapBookmarkRow(r.bookmark, r.folderName ?? null, tagMap.get(r.bookmark.id) || [])
    );
    const mostAccessed = mostRows.map((r) =>
      this.mapBookmarkRow(r.bookmark, r.folderName ?? null, tagMap.get(r.bookmark.id) || [])
    );
    const sum = summaryRows[0];

    return {
      domain: cleanDomain,
      iconUrl: sum?.iconUrl ?? null,
      totalBookmarks: Number(sum?.totalBookmarks ?? 0),
      totalVisits: Number(sum?.totalVisits ?? 0),
      lastVisitedAt: sum?.lastVisitedAt && Number(sum.lastVisitedAt) > 0 ? Number(sum.lastVisitedAt) : null,
      foldersCount: folderDistRows.length,
      folderDistribution: folderDistRows.map((f) => ({
        id: f.id,
        name: f.name,
        count: Number(f.count),
      })),
      healthCounts: {
        alive: Number(sum?.aliveCount ?? 0),
        dead: Number(sum?.deadCount ?? 0),
        pending: Number(sum?.pendingCount ?? 0),
      },
      tagDistribution: tagDistRows.map((t) => ({
        name: t.name,
        color: t.color,
        count: Number(t.count),
      })),
      mostAccessed,
      recentlyAdded: recentBookmarks.slice(0, 10),
      timeline: timelineRows.map((t) => ({ date: t.date, count: Number(t.count) })),
      bookmarks: recentBookmarks,
    };
  }

  async getGraphData(options: {
    mode: "global" | "folder" | "domain";
    folderId?: string | null;
    domain?: string | null;
    depth?: number;
    userId: string;
  }): Promise<GraphDataResult> {
    const [flatFolders, allBookmarks] = await Promise.all([
      this.getAllFolders(options.userId),
      this.getBookmarks({ userId: options.userId }),
    ]);
    return buildGraphData(options, flatFolders, allBookmarks);
  }

  async getTags(userId: string): Promise<Tag[]> {
    return this.db
      .select()
      .from(pgTags)
      .where(eq(pgTags.userId, userId))
      .orderBy(asc(pgTags.name));
  }

  async createFeedback(data: {
    userId: string;
    userEmail?: string;
    userName?: string;
    userAvatar?: string | null;
    title: string;
    message: string;
    category: string;
  }): Promise<Feedback> {
    const id = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = Date.now();
    const category = ["feature", "bug", "improvement", "general", "feedback"].includes(
      data.category
    )
      ? data.category
      : "general";

    await this.db.insert(pgFeedbacks).values({
      id,
      userId: data.userId,
      userEmail: data.userEmail || null,
      userName: data.userName || null,
      userAvatar: data.userAvatar || null,
      title: data.title.trim(),
      message: data.message.trim(),
      category,
      status: "received",
      createdAt: now,
      updatedAt: now,
    });

    return {
      id,
      userId: data.userId,
      userEmail: data.userEmail || null,
      userName: data.userName || null,
      userAvatar: data.userAvatar || null,
      title: data.title.trim(),
      message: data.message.trim(),
      category,
      status: "received",
      createdAt: now,
      updatedAt: now,
    };
  }

  async getFeedbacks(userId?: string): Promise<FeedbackWithReplies[]> {
    const rows = userId
      ? await this.db
          .select()
          .from(pgFeedbacks)
          .where(eq(pgFeedbacks.userId, userId))
          .orderBy(desc(pgFeedbacks.createdAt))
      : await this.db
          .select()
          .from(pgFeedbacks)
          .orderBy(desc(pgFeedbacks.createdAt));

    if (rows.length === 0) return [];
    const replyRows = await this.db
      .select()
      .from(pgFeedbackReplies)
      .where(inArray(pgFeedbackReplies.feedbackId, rows.map((r) => r.id)))
      .orderBy(asc(pgFeedbackReplies.createdAt));

    const replyMap = new Map<string, FeedbackReply[]>();
    for (const r of replyRows) {
      const list = replyMap.get(r.feedbackId) || [];
      list.push(r);
      replyMap.set(r.feedbackId, list);
    }

    return rows.map((r) => ({
      ...r,
      replies: replyMap.get(r.id) || [],
    }));
  }

  async addFeedbackReply(data: {
    feedbackId: string;
    userId: string;
    userEmail?: string;
    userName?: string;
    userAvatar?: string | null;
    isAdmin: boolean;
    message: string;
  }): Promise<FeedbackReply | null> {
    return this.db.transaction(async (tx) => {
      const fb = await tx
        .select({ id: pgFeedbacks.id })
        .from(pgFeedbacks)
        .where(eq(pgFeedbacks.id, data.feedbackId))
        .limit(1);
      if (!fb[0]) return null;

      const id = `fbr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const now = Date.now();
      const row = {
        id,
        feedbackId: data.feedbackId,
        userId: data.userId,
        userEmail: data.userEmail || null,
        userName: data.userName || null,
        userAvatar: data.userAvatar || null,
        isAdmin: data.isAdmin,
        message: data.message.trim(),
        createdAt: now,
      };
      await tx.insert(pgFeedbackReplies).values(row);
      await tx
        .update(pgFeedbacks)
        .set({ updatedAt: now })
        .where(eq(pgFeedbacks.id, data.feedbackId));
      return row;
    });
  }

  async updateFeedbackStatus(feedbackId: string, status: string): Promise<boolean> {
    const valid = ["received", "under_review", "processing", "fixed", "planned", "closed"];
    if (!valid.includes(status)) return false;
    const res = await this.db
      .update(pgFeedbacks)
      .set({ status, updatedAt: Date.now() })
      .where(eq(pgFeedbacks.id, feedbackId))
      .returning({ id: pgFeedbacks.id });
    return res.length > 0;
  }

  async deleteFeedback(feedbackId: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      await tx
        .delete(pgFeedbackReplies)
        .where(eq(pgFeedbackReplies.feedbackId, feedbackId));
      const res = await tx
        .delete(pgFeedbacks)
        .where(eq(pgFeedbacks.id, feedbackId))
        .returning({ id: pgFeedbacks.id });
      return res.length > 0;
    });
  }

  async getSmartCollections(userId: string): Promise<SmartCollectionRecord[]> {
    const rows = await this.db
      .select()
      .from(pgSmartCollections)
      .where(eq(pgSmartCollections.userId, userId))
      .orderBy(desc(pgSmartCollections.createdAt));

    return rows.map((r) => ({
      id: r.id,
      user_id: r.userId,
      name: r.name,
      icon: r.icon,
      color: r.color,
      rules_json: r.rulesJson,
      created_at: r.createdAt,
    }));
  }

  async createSmartCollection(
    userId: string,
    data: { name: string; icon?: string; color?: string; rulesJson: string }
  ): Promise<SmartCollectionRecord> {
    const id = `sc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = Date.now();
    await this.db.insert(pgSmartCollections).values({
      id,
      userId,
      name: data.name,
      icon: data.icon || "Sparkles",
      color: data.color || "#3b82f6",
      rulesJson: data.rulesJson,
      createdAt: now,
    });
    return {
      id,
      userId,
      name: data.name,
      icon: data.icon || "Sparkles",
      color: data.color || "#3b82f6",
      rules_json: data.rulesJson,
      created_at: now,
    };
  }

  async deleteSmartCollection(id: string, userId: string): Promise<boolean> {
    const res = await this.db
      .delete(pgSmartCollections)
      .where(and(eq(pgSmartCollections.id, id), eq(pgSmartCollections.userId, userId)))
      .returning({ id: pgSmartCollections.id });
    return res.length > 0;
  }

  async createOrUpdateShare(
    userId: string,
    folderId: string,
    options?: { passwordHash?: string | null; expiresAt?: number | null }
  ): Promise<ShareRecordDTO> {
    const existing = await this.db
      .select()
      .from(pgShares)
      .where(and(eq(pgShares.userId, userId), eq(pgShares.folderId, folderId)))
      .limit(1);

    const now = Date.now();
    if (existing[0]) {
      await this.db
        .update(pgShares)
        .set({
          passwordHash: options?.passwordHash || null,
          expiresAt: options?.expiresAt || null,
          updatedAt: now,
        })
        .where(and(eq(pgShares.id, existing[0].id), eq(pgShares.userId, userId)));

      return {
        id: existing[0].id,
        userId: existing[0].userId,
        folderId: existing[0].folderId,
        shareToken: existing[0].shareToken,
        hasPassword: Boolean(options?.passwordHash),
        expiresAt: options?.expiresAt || null,
        viewCount: existing[0].viewCount,
        createdAt: existing[0].createdAt,
        updatedAt: now,
      };
    }

    const id = generateShareId();
    const shareToken = generateShareToken();

    await this.db.insert(pgShares).values({
      id,
      userId,
      folderId,
      shareToken,
      passwordHash: options?.passwordHash || null,
      expiresAt: options?.expiresAt || null,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    });

    return {
      id,
      userId,
      folderId,
      shareToken,
      hasPassword: Boolean(options?.passwordHash),
      expiresAt: options?.expiresAt || null,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  async upgradeSharePasswordHash(shareId: string, newPasswordHash: string) {
    const res = await this.db
      .update(pgShares)
      .set({ passwordHash: newPasswordHash, updatedAt: Date.now() })
      .where(eq(pgShares.id, shareId))
      .returning({ id: pgShares.id });
    return res.length > 0;
  }

  async getUserShares(userId: string): Promise<ShareRecordDTO[]> {
    const rows = await this.db
      .select({
        share: pgShares,
        folderName: pgFolders.name,
        folderIcon: pgFolders.icon,
        folderColor: pgFolders.color,
      })
      .from(pgShares)
      .innerJoin(pgFolders, eq(pgShares.folderId, pgFolders.id))
      .where(eq(pgShares.userId, userId))
      .orderBy(desc(pgShares.createdAt));

    const folderIds = rows.map((r) => r.share.folderId);
    const countRows =
      folderIds.length > 0
        ? await this.db
            .select({
              folderId: pgBookmarks.folderId,
              count: sql<number>`count(*)::int`,
            })
            .from(pgBookmarks)
            .where(
              and(
                inArray(pgBookmarks.folderId, folderIds),
                eq(pgBookmarks.userId, userId),
                eq(pgBookmarks.isArchived, false)
              )
            )
            .groupBy(pgBookmarks.folderId)
        : [];

    const countMap = new Map<string, number>();
    for (const c of countRows) {
      if (c.folderId) countMap.set(c.folderId, Number(c.count));
    }

    return rows.map((r) => ({
      id: r.share.id,
      userId: r.share.userId,
      folderId: r.share.folderId,
      shareToken: r.share.shareToken,
      hasPassword: Boolean(r.share.passwordHash),
      isPasswordProtected: Boolean(r.share.passwordHash),
      expiresAt: r.share.expiresAt ?? null,
      viewCount: r.share.viewCount,
      createdAt: r.share.createdAt,
      updatedAt: r.share.updatedAt,
      folderName: r.folderName,
      folderIcon: r.folderIcon,
      folderColor: r.folderColor,
      itemsCount: countMap.get(r.share.folderId) || 0,
    }));
  }

  async getShareByToken(shareToken: string): Promise<ShareLookupResult | null> {
    const rows = await this.db
      .select()
      .from(pgShares)
      .where(eq(pgShares.shareToken, shareToken))
      .limit(1);
    const share = rows[0];
    if (!share) return null;

    const folder = await this.getFolderById(share.folderId, share.userId);
    if (!folder) return null;

    const bookmarks = await this.getBookmarks({
      folderId: share.folderId,
      userId: share.userId,
      includeArchived: false,
      view: "all",
    });

    return {
      share: {
        id: share.id,
        userId: share.userId,
        folderId: share.folderId,
        shareToken: share.shareToken,
        passwordHash: share.passwordHash ?? null,
        expiresAt: share.expiresAt ?? null,
        viewCount: share.viewCount,
        createdAt: share.createdAt,
        updatedAt: share.updatedAt,
      },
      folder: {
        id: folder.id,
        name: folder.name,
        icon: folder.icon,
        color: folder.color,
      },
      bookmarks,
    };
  }

  async revokeShare(userId: string, folderIdOrToken: string): Promise<boolean> {
    const res = await this.db
      .delete(pgShares)
      .where(
        and(
          eq(pgShares.userId, userId),
          or(
            eq(pgShares.folderId, folderIdOrToken),
            eq(pgShares.shareToken, folderIdOrToken),
            eq(pgShares.id, folderIdOrToken)
          )
        )
      )
      .returning({ id: pgShares.id });
    return res.length > 0;
  }

  async incrementShareView(shareToken: string): Promise<void> {
    await this.db
      .update(pgShares)
      .set({ viewCount: sql`${pgShares.viewCount} + 1` })
      .where(eq(pgShares.shareToken, shareToken));
  }
}
