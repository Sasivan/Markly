import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import type { BookmarkViewFilter } from "@/server/db/types";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag, withServerTiming } from "@/server/timing";
import { log } from "@/server/log";

const createBookmarkSchema = z.object({
  url: z.string().max(2048).optional().default(""),
  title: z.string().max(500).optional(),
  description: z.string().max(10000).optional(),
  folderId: z.string().max(128).nullable().optional(),
  imageUrl: z.string().max(2048).nullable().optional(),
  isFavorite: z.boolean().optional(),
  tagNames: z.array(z.string().max(64)).max(50).optional(),
  notes: z.string().max(50000).nullable().optional(),
  cachedContent: z.string().max(200000).nullable().optional(),
  checkDuplicateOnly: z.boolean().optional(),
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  return withServerTiming("/api/bookmarks", req, async () => {
    try {
      const user = await requireUser();
      const { searchParams } = new URL(req.url);
      const folderId = searchParams.get("folderId");
      const includeSubfolders = searchParams.get("includeSubfolders") === "true";
      const includeArchived = searchParams.get("includeArchived") === "true";
      const rawView = searchParams.get("view") || "all";
      const view = (
        rawView === "home" || rawView === "database" || rawView === "collections"
          ? "all"
          : rawView
      ) as BookmarkViewFilter;
      const domain = searchParams.get("domain") || undefined;
      const status = (searchParams.get("status") || undefined) as
        | "alive"
        | "dead"
        | "pending"
        | undefined;
      const tag = searchParams.get("tag") || undefined;
      const search = searchParams.get("search") || undefined;
      const fetchAll = searchParams.get("all") === "true";
      const rawLimit = parseInt(searchParams.get("limit") || "50", 10);
      const limit = Math.min(200, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 50));
      const cursor = searchParams.get("cursor") || null;

      const repo = getRepository();
      await repo.ensureUser(user.id, user.email || undefined);

      if (fetchAll) {
        const bookmarks = await repo.getBookmarks({
          folderId: folderId === "null" ? null : folderId,
          includeSubfolders,
          includeArchived,
          view,
          domain,
          status,
          tag,
          search,
          userId: user.id,
        });
        return jsonPrivateWithETag(req, {
          success: true,
          count: bookmarks.length,
          totalCount: bookmarks.length,
          nextCursor: null,
          hasMore: false,
          bookmarks,
        });
      }

      const paged = await repo.getBookmarksPaginated({
        folderId: folderId === "null" ? null : folderId,
        includeSubfolders,
        includeArchived,
        view,
        domain,
        status,
        tag,
        search,
        userId: user.id,
        limit,
        cursor,
      });

      return jsonPrivateWithETag(req, {
        success: true,
        count: paged.bookmarks.length,
        totalCount: paged.totalCount,
        nextCursor: paged.nextCursor,
        hasMore: paged.hasMore,
        bookmarks: paged.bookmarks,
      });
    } catch (error) {
      const authRes = handleAuthError(error);
      if (authRes) return authRes;
      log.error("GET /api/bookmarks failed", { error });
      return NextResponse.json(
        { success: false, error: "Failed to fetch bookmarks" },
        { status: 500 }
      );
    }
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request payload" },
        { status: 400 }
      );
    }
    const parsed = createBookmarkSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid bookmark payload",
        },
        { status: 400 }
      );
    }
    const body = parsed.data;
    let rawUrl = (body.url || "").trim();
    if (!rawUrl || rawUrl === "https://" || rawUrl === "http://") {
      rawUrl = `https://example.com/item-${Date.now().toString(36)}`;
    } else if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
      rawUrl = `https://${rawUrl}`;
    }

    let domain = "example.com";
    try {
      domain = new URL(rawUrl).hostname.replace(/^www\./, "");
    } catch {}

    const repo = getRepository();
    if (body.checkDuplicateOnly) {
      const dup = await repo.checkDuplicateUrl(rawUrl, user.id);
      return NextResponse.json({ success: true, ...dup });
    }

    const title = (body.title || "New Bookmark").trim();
    const folderId = body.folderId === "null" || !body.folderId ? null : body.folderId;
    const tagNames = Array.isArray(body.tagNames) ? body.tagNames : [];

    const bookmark = await repo.createBookmark({
      url: rawUrl,
      canonicalUrl: rawUrl,
      title,
      description: body.description || "",
      iconUrl: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
      imageUrl: body.imageUrl || undefined,
      domain,
      folderId,
      isFavorite: Boolean(body.isFavorite),
      tagNames,
      notes: body.notes || undefined,
      cachedContent: body.cachedContent || undefined,
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      bookmark,
      id: bookmark.id,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/bookmarks failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to create bookmark" },
      { status: 500 }
    );
  }
}
