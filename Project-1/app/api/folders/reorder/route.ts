import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const reorderSchema = z.object({
  folderId: z.string().trim().min(1, "folderId is required").max(128),
  targetFolderId: z.string().max(128).nullable().optional(),
  dropPosition: z.enum(["inside", "before", "after", "root"]).optional(),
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

    const parsed = reorderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid reorder request" },
        { status: 400 }
      );
    }

    const { folderId, targetFolderId, dropPosition } = parsed.data;
    const repo = getRepository();

    const currentFolder = await repo.getFolderById(folderId, user.id);
    if (!currentFolder) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    if (targetFolderId && targetFolderId !== "root" && targetFolderId !== "__ROOT__") {
      const descendants = await repo.getDescendantFolderIds(folderId, user.id);
      if (descendants.includes(targetFolderId)) {
        return NextResponse.json(
          { success: false, error: "Cannot move a folder into itself or its own subfolder" },
          { status: 400 }
        );
      }
    }

    if (
      dropPosition === "root" ||
      !targetFolderId ||
      targetFolderId === "root" ||
      targetFolderId === "__ROOT__"
    ) {
      await repo.updateFolder(folderId, user.id, { parentId: null });
    } else if (dropPosition === "inside") {
      const targetFolder = await repo.getFolderById(targetFolderId, user.id);
      if (!targetFolder) {
        return NextResponse.json({ success: false, error: "Target folder not found" }, { status: 404 });
      }
      await repo.updateFolder(folderId, user.id, { parentId: targetFolderId });
    } else {
      const ok = await repo.reorderFolderRelative(
        folderId,
        targetFolderId,
        dropPosition === "before" ? "before" : "after",
        user.id
      );
      if (!ok) {
        return NextResponse.json({ success: false, error: "Target folder not found" }, { status: 404 });
      }
    }

    const [updatedTree, allFolders] = await Promise.all([
      repo.getFolderTree(user.id),
      repo.getAllFolders(user.id),
    ]);

    return NextResponse.json({ success: true, tree: updatedTree, folders: allFolders });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/folders/reorder failed", { error });
    return NextResponse.json({ success: false, error: "Failed to reorder folders" }, { status: 500 });
  }
}
