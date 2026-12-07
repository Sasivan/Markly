import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag, withServerTiming } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ domain: string }> }
) {
  return withServerTiming("/api/domain/[domain]", req, async () => {
    try {
      const user = await requireUser();
      const { domain } = await params;
      if (!domain) {
        return NextResponse.json({ success: false, error: "Domain parameter required" }, { status: 400 });
      }

      const decodedDomain = decodeURIComponent(domain);
      const domainStats = await getRepository().getDomainStats(decodedDomain, user.id);

      return jsonPrivateWithETag(req, { success: true, domainStats });
    } catch (error) {
      const authRes = handleAuthError(error);
      if (authRes) return authRes;
      log.error("GET /api/domain/[domain] failed", { error });
      return NextResponse.json({ success: false, error: "Failed to fetch domain stats" }, { status: 500 });
    }
  });
}