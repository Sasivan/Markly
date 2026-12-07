import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag, withServerTiming } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  return withServerTiming("/api/graph", req, async () => {
    try {
      const user = await requireUser();
      const { searchParams } = new URL(req.url);
      const mode = (searchParams.get("mode") as "global" | "folder" | "domain") || "global";
      const folderId = searchParams.get("folderId");
      const domain = searchParams.get("domain");
      const depth = parseInt(searchParams.get("depth") || "1", 10);

      const repo = getRepository();
      const cleanFolderId = folderId === "null" || !folderId ? null : folderId;
      if (cleanFolderId) {
        const folder = await repo.getFolderById(cleanFolderId, user.id);
        if (!folder) {
          return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
        }
      }

      const graphData = await repo.getGraphData({
        mode,
        folderId: cleanFolderId,
        domain: domain === "null" || !domain ? null : domain,
        depth,
        userId: user.id,
      });

      return jsonPrivateWithETag(req, { success: true, graph: graphData });
    } catch (error) {
      const authRes = handleAuthError(error);
      if (authRes) return authRes;
      log.error("GET /api/graph failed", { error });
      return NextResponse.json({ success: false, error: "Failed to generate graph data" }, { status: 500 });
    }
  });
}