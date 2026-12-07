import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const bookmark = await getRepository().getBookmarkById(id, user.id);
    if (!bookmark) {
      return NextResponse.json({ success: false, error: "Bookmark not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, bookmark });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/bookmarks/[id] failed", { error });
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await params;
    const body = await req.json();
    const repo = getRepository();

    const updated = await repo.updateBookmark(id, user.id, {
      title: body.title?.trim(),
      description: body.description,
      url: body.url?.trim(),
      imageUrl: body.imageUrl !== undefined ? body.imageUrl : undefined,
      iconUrl: body.iconUrl !== undefined ? body.iconUrl : undefined,
      folderId: body.folderId !== undefined ? body.folderId : undefined,
      isFavorite: body.isFavorite,
      isArchived: body.isArchived,
      status: body.status,
      visitCount: body.visitCount,
      lastVisitedAt: body.lastVisitedAt,
      notes: body.notes !== undefined ? body.notes : undefined,
      cachedContent: body.cachedContent !== undefined ? body.cachedContent : undefined,
      tagNames:
        body.tagNames !== undefined
          ? body.tagNames
          : Array.isArray(body.tags)
          ? body.tags.map((t: string | { name: string }) =>
              typeof t === "string" ? t : t.name
            )
          : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: "Bookmark not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, bookmark: updated });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("PATCH /api/bookmarks/[id] failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to update bookmark" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await params;

    const deleted = await getRepository().deleteBookmark(id, user.id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Bookmark not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("DELETE /api/bookmarks/[id] failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to delete bookmark" },
      { status: 500 }
    );
  }
}
