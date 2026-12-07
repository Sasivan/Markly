import { NextResponse } from "next/server";
import { SupabaseManager } from "@/server/supabase/supabase-client";
import { sqlite } from "@/server/db/client";
import { BookmarkRepository } from "@/server/db/repository";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { isUserAdmin } from "@/server/auth/admin";
import { seedRichHierarchy } from "@/server/db/seed-rich-hierarchy";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface CountRow {
  c: number;
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const userId = user.id;

    // Record login timestamp
    BookmarkRepository.recordUserLogin(userId);

    // Sync remote Supabase user data to local cache
    const syncRes = await SupabaseManager.syncRemoteUserToLocal(userId);

    const isAdmin = isUserAdmin(user);

    if (isAdmin) {
      const existingHub = sqlite
        .prepare(`SELECT id FROM folders WHERE user_id = ? AND name = 'Core Engineering Hub'`)
        .get(userId);
      if (!existingHub) {
        seedRichHierarchy(userId);
      }
    }

    const localFolders = sqlite
      .prepare(`SELECT COUNT(*) as c FROM folders WHERE user_id = ?`)
      .get(userId) as CountRow | undefined;
    const localBms = sqlite
      .prepare(`SELECT COUNT(*) as c FROM bookmarks WHERE user_id = ?`)
      .get(userId) as CountRow | undefined;

    return NextResponse.json({
      success: true,
      foldersCount: syncRes.foldersCount || localFolders?.c || 0,
      bookmarksCount: syncRes.bookmarksCount || localBms?.c || 0,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/auth/sync-user failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to synchronize user library" },
      { status: 500 }
    );
  }
}
