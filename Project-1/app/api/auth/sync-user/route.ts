import { NextResponse } from "next/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { isUserAdmin } from "@/server/auth/admin";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const repo = getRepository();

    await repo.ensureUser(user.id, user.email || undefined);
    await repo.recordUserLogin(user.id);

    if (isUserAdmin(user)) {
      await repo.ensureAdminStarterData(user.id);
    } else {
      await repo.ensureUserStarterData(user.id);
    }

    const { foldersCount, bookmarksCount } = await repo.getUserCounts(user.id);

    return NextResponse.json({
      success: true,
      foldersCount,
      bookmarksCount,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/auth/sync-user failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to initialize user workspace" },
      { status: 500 }
    );
  }
}
