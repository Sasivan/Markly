import { NextResponse } from "next/server";
import { z } from "zod";
import { BookmarkRepository } from "@/server/db/repository";
import { SupabaseManager } from "@/server/supabase/supabase-client";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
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

export async function GET(req: Request) {
  try {
    const user = await requireUser();

    // Coherently sync from Supabase if cache is stale or lambda instance is fresh
    try {
      const syncRes = await SupabaseManager.ensureUserSynced(user.id);
      if (syncRes.synced && syncRes.foldersCount === 0 && syncRes.bookmarksCount === 0) {
        BookmarkRepository.ensureUserStarterData(user.id);
      } else {
        BookmarkRepository.ensureUser(user.id);
      }
    } catch (err) {
      log.warn("Folder cache check warning", { error: err });
    }

    const tree = BookmarkRepository.getFolderTree(user.id);
    const flat = BookmarkRepository.getAllFolders(user.id);
    return NextResponse.json({ success: true, tree, folders: flat });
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

    const body = parsed.data;
    if (body.parentId) {
      const parent = BookmarkRepository.getFolderById(body.parentId, user.id);
      if (!parent) {
        return NextResponse.json({ success: false, error: "Parent folder not found" }, { status: 404 });
      }
    }

    const folder = BookmarkRepository.createFolder({
      id: body.id || undefined,
      name: body.name,
      parentId: body.parentId || null,
      icon: body.icon || "📁",
      color: body.color || "gray",
      userId: user.id,
    });

    SupabaseManager.invalidateUserSyncCache(user.id);

    return NextResponse.json({ success: true, folder });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/folders failed", { error });
    return NextResponse.json({ success: false, error: "Failed to create folder" }, { status: 500 });
  }
}