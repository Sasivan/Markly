import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await params;
    const repo = getRepository();
    const success = await repo.recordVisit(id, user.id);
    if (!success) {
      return NextResponse.json({ success: false, error: "Bookmark not found" }, { status: 404 });
    }

    const updated = await repo.getBookmarkById(id, user.id);
    return NextResponse.json({
      success: true,
      visitCount: updated?.visitCount || 0,
      lastVisitedAt: updated?.lastVisitedAt || Date.now(),
      lastClickedAt: updated?.lastClickedAt || Date.now(),
    });
  } catch (err: unknown) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    log.error("POST /api/bookmarks/[id]/visit failed", { error: err });
    return NextResponse.json({ success: false, error: "Failed to record visit" }, { status: 500 });
  }
}