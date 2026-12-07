import { NextResponse } from "next/server";
import { z } from "zod";
import { BookmarkRepository } from "@/server/db/repository";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const bulkActionSchema = z.object({
  action: z.enum(["move", "favorite", "archive", "status", "tag", "delete"]),
  ids: z.array(z.string().min(1).max(128)).min(1, "ids must be a non-empty array").max(500),
  folderId: z.string().max(128).nullable().optional(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  status: z.enum(["alive", "dead"]).optional(),
  tagNames: z.array(z.string().max(64)).max(50).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request payload" }, { status: 400 });
    }

    const parsed = bulkActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid bulk action" },
        { status: 400 }
      );
    }

    const { action, ids, folderId, isFavorite, isArchived, status, tagNames } = parsed.data;

    switch (action) {
      case "move":
        if (folderId) {
          const folder = BookmarkRepository.getFolderById(folderId, user.id);
          if (!folder) {
            return NextResponse.json({ success: false, error: "Target folder not found" }, { status: 404 });
          }
        }
        await BookmarkRepository.bulkUpdate(ids, { folderId: folderId ?? null }, user.id);
        break;

      case "favorite":
        await BookmarkRepository.bulkUpdate(ids, { isFavorite: Boolean(isFavorite) }, user.id);
        break;

      case "archive":
        await BookmarkRepository.bulkUpdate(ids, { isArchived: Boolean(isArchived) }, user.id);
        break;

      case "status":
        await BookmarkRepository.bulkUpdate(ids, { status: status || "alive" }, user.id);
        break;

      case "tag":
        if (Array.isArray(tagNames)) {
          for (const id of ids) {
            BookmarkRepository.attachTagsToBookmark(id, tagNames, user.id);
          }
        }
        break;

      case "delete":
        await BookmarkRepository.bulkDelete(ids, user.id);
        break;
    }

    return NextResponse.json({ success: true, count: ids.length, action });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/bookmarks/bulk failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to perform bulk action" },
      { status: 500 }
    );
  }
}
