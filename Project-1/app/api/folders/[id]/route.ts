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

    const folder = await getRepository().getFolderById(id, user.id);
    if (!folder) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, folder });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/folders/[id] failed", { error });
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

    if (body.parentId) {
      const parent = await repo.getFolderById(body.parentId, user.id);
      if (!parent) {
        return NextResponse.json({ success: false, error: "Parent folder not found" }, { status: 404 });
      }
    }

    const updated = await repo.updateFolder(id, user.id, {
      name: body.name?.trim(),
      parentId: body.parentId !== undefined ? body.parentId : undefined,
      icon: body.icon,
      color: body.color,
      position: body.position,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, folder: updated });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("PATCH /api/folders/[id] failed", { error });
    return NextResponse.json({ success: false, error: "Failed to update folder" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await params;

    if (id === "__UNSORTED__" || id.startsWith("fld_unsorted_")) {
      return NextResponse.json(
        { success: false, error: "The Unsorted system folder is permanent and cannot be deleted." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") || "move_up") as "move_up" | "delete_all";

    const deleted = await getRepository().deleteFolder(id, user.id, mode);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, deletedId: id, mode });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("DELETE /api/folders/[id] failed", { error });
    return NextResponse.json({ success: false, error: "Failed to delete folder" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await params;
    const repo = getRepository();

    const original = await repo.getFolderById(id, user.id);
    if (!original) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    const duplicated = await repo.copyFolder(
      original.id,
      original.parentId,
      user.id,
      `${original.name} (Copy)`
    );

    return NextResponse.json({ success: true, folder: duplicated });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/folders/[id] duplicate failed", { error });
    return NextResponse.json({ success: false, error: "Failed to duplicate folder" }, { status: 500 });
  }
}
