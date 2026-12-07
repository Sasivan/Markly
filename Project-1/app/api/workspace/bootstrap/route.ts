import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { isUserAdmin } from "@/server/auth/admin";
import { setPrivateNoStore, withServerTiming } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req?: Request) {
  return withServerTiming("/api/workspace/bootstrap", req, async () => {
    try {
      const user = await requireUser();
      const isAdmin = isUserAdmin(user);
      const repo = getRepository();

      await repo.ensureUser(user.id, user.email || undefined);
      if (isAdmin) {
        await repo.ensureAdminStarterData(user.id);
      } else {
        await repo.ensureUserStarterData(user.id);
      }

      const [tree, flat, bookmarks, stats] = await Promise.all([
        repo.getFolderTree(user.id),
        repo.getAllFolders(user.id),
        repo.getBookmarks({ view: "all", includeArchived: true, userId: user.id }),
        repo.getDashboardStats(user.id),
      ]);

      const res = NextResponse.json({
        success: true,
        tree: tree || [],
        folders: flat || [],
        bookmarks: bookmarks || [],
        stats: stats || {
          totalBookmarks: 0,
          totalFolders: 0,
          addedThisWeek: 0,
          deadLinks: 0,
          topDomain: "None",
          topDomains: [],
          tagDistribution: [],
          timeline: [],
        },
        userId: user.id,
        isAdmin,
      });
      return setPrivateNoStore(res);
    } catch (error) {
      const authRes = handleAuthError(error);
      if (authRes) return authRes;
      log.error("GET /api/workspace/bootstrap failed", { error });
      return NextResponse.json(
        { success: false, error: "Failed to bootstrap workspace" },
        { status: 500 }
      );
    }
  });
}
