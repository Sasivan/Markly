import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { pgBookmarks, pgBookmarkTags, pgFolders, pgTags } from "../pg-schema";
import { buildGraphData } from "../analytics-helpers";
import type { DashboardStatsResult, DomainStatsResult, GraphDataResult } from "../types";
import { getPgDescendantFolderIds, loadTagMapForBookmarks, mapBookmarkRow, type PgDb } from "./pg-helpers";
import { pgGetAllFolders } from "./pg-folders";
import { pgGetBookmarks } from "./pg-bookmark-queries";

export async function pgGetDashboardStats(
  db: PgDb,
  userId: string,
  folderId?: string | null,
  includeSubfolders: boolean = false
): Promise<DashboardStatsResult> {
  let folderIds: string[] = [];
  if (folderId) {
    folderIds = includeSubfolders ? await getPgDescendantFolderIds(db, folderId, userId) : [folderId];
  }

  const baseConds = [eq(pgBookmarks.userId, userId), eq(pgBookmarks.isArchived, false), sql`${pgBookmarks.status} != 'trash'`];
  if (folderIds.length > 0) baseConds.push(inArray(pgBookmarks.folderId, folderIds));
  const baseWhere = and(...baseConds);
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const [totalRows, folderRows, weekRows, deadRows, topDomains, folderBreakdownRows, timelineRows, tagDistRows] =
    await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(pgBookmarks).where(baseWhere),
      db.select({ count: sql<number>`count(*)::int` }).from(pgFolders).where(eq(pgFolders.userId, userId)),
      db.select({ count: sql<number>`count(*)::int` }).from(pgBookmarks).where(and(baseWhere, gte(pgBookmarks.createdAt, sevenDaysAgo))),
      db.select({ count: sql<number>`count(*)::int` }).from(pgBookmarks).where(and(baseWhere, eq(pgBookmarks.status, "dead"))),
      db
        .select({ domain: pgBookmarks.domain, count: sql<number>`count(*)::int` })
        .from(pgBookmarks)
        .where(baseWhere)
        .groupBy(pgBookmarks.domain)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
      db
        .select({
          id: pgFolders.id,
          name: pgFolders.name,
          parent_id: pgFolders.parentId,
          count: sql<number>`count(${pgBookmarks.id})::int`,
        })
        .from(pgFolders)
        .leftJoin(
          pgBookmarks,
          and(eq(pgFolders.id, pgBookmarks.folderId), eq(pgBookmarks.isArchived, false), sql`${pgBookmarks.status} != 'trash'`)
        )
        .where(eq(pgFolders.userId, userId))
        .groupBy(pgFolders.id, pgFolders.name, pgFolders.parentId),
      db
        .select({
          date: sql<string>`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(pgBookmarks)
        .where(baseWhere)
        .groupBy(sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`)
        .orderBy(asc(sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`)),
      db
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
    tagDistribution: tagDistRows.map((t) => ({ name: t.name, color: t.color, count: Number(t.count) })),
  };
}

export async function pgGetDomainStats(
  db: PgDb,
  domain: string,
  userId: string
): Promise<DomainStatsResult> {
  const cleanDomain = domain.toLowerCase().replace(/^www\./, "");
  const domainWhere = and(
    eq(pgBookmarks.userId, userId),
    eq(pgBookmarks.domain, cleanDomain),
    eq(pgBookmarks.isArchived, false),
    sql`${pgBookmarks.status} != 'trash'`
  );

  const [summaryRows, folderDistRows, tagDistRows, timelineRows, recentRows, mostRows] = await Promise.all([
    db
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
    db
      .select({
        id: sql<string>`coalesce(${pgBookmarks.folderId}, 'unsorted')`,
        name: sql<string>`coalesce(${pgFolders.name}, 'Unsorted')`,
        count: sql<number>`count(*)::int`,
      })
      .from(pgBookmarks)
      .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
      .where(domainWhere)
      .groupBy(sql`coalesce(${pgBookmarks.folderId}, 'unsorted')`, sql`coalesce(${pgFolders.name}, 'Unsorted')`)
      .orderBy(desc(sql`count(*)`)),
    db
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
    db
      .select({
        date: sql<string>`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`,
        count: sql<number>`count(*)::int`,
      })
      .from(pgBookmarks)
      .where(domainWhere)
      .groupBy(sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`)
      .orderBy(asc(sql`to_char(to_timestamp(${pgBookmarks.createdAt} / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD')`)),
    db
      .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
      .from(pgBookmarks)
      .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
      .where(domainWhere)
      .orderBy(desc(pgBookmarks.createdAt))
      .limit(100),
    db
      .select({ bookmark: pgBookmarks, folderName: pgFolders.name })
      .from(pgBookmarks)
      .leftJoin(pgFolders, eq(pgBookmarks.folderId, pgFolders.id))
      .where(domainWhere)
      .orderBy(desc(pgBookmarks.visitCount), desc(pgBookmarks.createdAt))
      .limit(10),
  ]);

  const combinedIds = Array.from(new Set([...recentRows.map((r) => r.bookmark.id), ...mostRows.map((r) => r.bookmark.id)]));
  const tagMap = await loadTagMapForBookmarks(db, combinedIds, userId);

  const recentBookmarks = recentRows.map((r) =>
    mapBookmarkRow(r.bookmark, r.folderName ?? null, tagMap.get(r.bookmark.id) || [])
  );
  const mostAccessed = mostRows.map((r) =>
    mapBookmarkRow(r.bookmark, r.folderName ?? null, tagMap.get(r.bookmark.id) || [])
  );
  const sum = summaryRows[0];

  return {
    domain: cleanDomain,
    iconUrl: sum?.iconUrl ?? null,
    totalBookmarks: Number(sum?.totalBookmarks ?? 0),
    totalVisits: Number(sum?.totalVisits ?? 0),
    lastVisitedAt: sum?.lastVisitedAt && Number(sum.lastVisitedAt) > 0 ? Number(sum.lastVisitedAt) : null,
    foldersCount: folderDistRows.length,
    folderDistribution: folderDistRows.map((f) => ({ id: f.id, name: f.name, count: Number(f.count) })),
    healthCounts: {
      alive: Number(sum?.aliveCount ?? 0),
      dead: Number(sum?.deadCount ?? 0),
      pending: Number(sum?.pendingCount ?? 0),
    },
    tagDistribution: tagDistRows.map((t) => ({ name: t.name, color: t.color, count: Number(t.count) })),
    mostAccessed,
    recentlyAdded: recentBookmarks.slice(0, 10),
    timeline: timelineRows.map((t) => ({ date: t.date, count: Number(t.count) })),
    bookmarks: recentBookmarks,
  };
}

export async function pgGetGraphData(
  db: PgDb,
  options: { mode: "global" | "folder" | "domain"; folderId?: string | null; domain?: string | null; depth?: number; userId: string }
): Promise<GraphDataResult> {
  const [flatFolders, allBookmarks] = await Promise.all([
    pgGetAllFolders(db, options.userId),
    pgGetBookmarks(db, { userId: options.userId }),
  ]);
  return buildGraphData(options, flatFolders, allBookmarks);
}
