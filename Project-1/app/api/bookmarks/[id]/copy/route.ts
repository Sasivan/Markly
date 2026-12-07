import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const copyBookmarkSchema = z.object({
  targetFolderId: z.string().nullable().optional(),
  customTitle: z.string().optional(),
});

// POST /api/bookmarks/[id]/copy
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await params;

    let body = {};
    try {
      body = await req.json();
    } catch {}

    const parsed = copyBookmarkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { targetFolderId, customTitle } = parsed.data;

    const repo = getRepository();
    const sourceBm = await repo.getBookmarkById(id, user.id);
    if (!sourceBm) {
      return NextResponse.json(
        { success: false, error: "Bookmark not found" },
        { status: 404 }
      );
    }

    const copiedBookmark = await repo.copyBookmark(
      id,
      targetFolderId ?? null,
      user.id,
      customTitle
    );

    return NextResponse.json({
      success: true,
      bookmark: copiedBookmark,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/bookmarks/[id]/copy failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to copy bookmark" },
      { status: 500 }
    );
  }
}

