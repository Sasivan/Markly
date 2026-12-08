import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const createFolderSchema = z.object({
  id: z.string().max(128).optional(),
  name: z.string().trim().min(1, "Folder name is required").max(120),
  parentId: z.string().max(128).nullable().optional(),
  icon: z.string().max(64).optional(),
  color: z.string().max(32).optional(),
});

export async function GET(req?: Request) {
  try {
    const user = await requireUser();
    const repo = getRepository();
    await repo.ensureUser(user.id, user.email || undefined);

    const [tree, flat] = await Promise.all([
      repo.getFolderTree(user.id),
      repo.getAllFolders(user.id),
    ]);
    return jsonPrivateWithETag(req, { success: true, tree, folders: flat });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/folders failed", { error });
    return NextResponse.json({ success: false, error: "Failed to fetch folders" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request payload" }, { status: 400 });
    }
    const parsed = createFolderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Folder name is required" },
        { status: 400 }
      );
    }

    const repo = getRepository();
    const body = parsed.data;
    if (body.parentId) {
      const parent = await repo.getFolderById(body.parentId, user.id);
      if (!parent) {
        return NextResponse.json({ success: false, error: "Parent folder not found" }, { status: 404 });
      }
    }

    const folder = await repo.createFolder({
      id: body.id || undefined,
      name: body.name,
      parentId: body.parentId || null,
      icon: body.icon || "folder",
      color: body.color || "gray",
      userId: user.id,
    });

    return NextResponse.json({ success: true, folder });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/folders failed", { error });
    return NextResponse.json({ success: false, error: "Failed to create folder" }, { status: 500 });
  }
}
