import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag, withServerTiming } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  return withServerTiming("/api/stats", req, async () => {
    try {
      const user = await requireUser();
      const { searchParams } = new URL(req.url);
      const folderId = searchParams.get("folderId");
      const includeSubfolders = searchParams.get("includeSubfolders") === "true";

      const repo = getRepository();
      const cleanFolderId = folderId === "null" || folderId === "" ? null : folderId;
      if (cleanFolderId) {
        const folder = await repo.getFolderById(cleanFolderId, user.id);
        if (!folder) {
          return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
        }
      }

      const stats = await repo.getDashboardStats(
        user.id,
        cleanFolderId,
        includeSubfolders
      );

      return jsonPrivateWithETag(req, { success: true, stats });
    } catch (error: unknown) {
      const authRes = handleAuthError(error);
      if (authRes) return authRes;
      log.error("GET /api/stats failed", { error });
      return NextResponse.json({ success: false, error: "Failed to fetch dashboard stats" }, { status: 500 });
    }
  });
}
