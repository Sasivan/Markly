import { NextResponse } from "next/server";
import { z } from "zod";
import { BookmarkRepository } from "@/server/db/repository";
import { sqlite } from "@/server/db/client";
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

    const currentFolder = BookmarkRepository.getFolderById(folderId, user.id);
    if (!currentFolder) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    // Cyclic check: cannot move folder into itself or its own descendants
    if (targetFolderId && targetFolderId !== "root" && targetFolderId !== "__ROOT__") {
      const descendants = BookmarkRepository.getDescendantFolderIds(folderId, user.id);
      if (descendants.includes(targetFolderId)) {
        return NextResponse.json(
          { success: false, error: "Cannot move a folder into itself or its own subfolder" },
          { status: 400 }
        );
      }
    }

    if (dropPosition === "root" || !targetFolderId || targetFolderId === "root" || targetFolderId === "__ROOT__") {
      await BookmarkRepository.updateFolder(folderId, user.id, {
        parentId: null,
      });
    } else if (dropPosition === "inside") {
      const targetFolder = BookmarkRepository.getFolderById(targetFolderId, user.id);
      if (!targetFolder) {
        return NextResponse.json({ success: false, error: "Target folder not found" }, { status: 404 });
      }
      await BookmarkRepository.updateFolder(folderId, user.id, {
        parentId: targetFolderId,
      });
    } else {
      const target = sqlite
        .prepare(`SELECT parent_id, position FROM folders WHERE id = ? AND user_id = ?`)
        .get(targetFolderId, user.id) as { parent_id: string | null; position: number } | undefined;

      if (target) {
        const newPos = dropPosition === "before" ? target.position : target.position + 1;

        sqlite.prepare(`
          UPDATE folders
          SET position = position + 1
          WHERE user_id = ? AND (parent_id = ? OR (? IS NULL AND parent_id IS NULL)) AND position >= ?
        `).run(user.id, target.parent_id, target.parent_id, newPos);

        await BookmarkRepository.updateFolder(folderId, user.id, {
          parentId: target.parent_id,
          position: newPos,
        });
      } else {
        return NextResponse.json({ success: false, error: "Target folder not found" }, { status: 404 });
      }
    }

    const updatedTree = BookmarkRepository.getFolderTree(user.id);
    const allFolders = BookmarkRepository.getAllFolders(user.id);

    return NextResponse.json({ success: true, tree: updatedTree, folders: allFolders });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/folders/reorder failed", { error });
    return NextResponse.json({ success: false, error: "Failed to reorder folders" }, { status: 500 });
  }
}
