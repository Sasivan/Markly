import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { hashSharePassword } from "@/server/auth/share-password";
import { jsonPrivateWithETag } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const createShareSchema = z.object({
  folderId: z.string().trim().min(1, "folderId is required").max(128),
  password: z.string().max(200).optional(),
  expiresIn: z.enum(["never", "24h", "7d", "30d"]).optional(),
});

export async function GET(req?: Request) {
  try {
    const user = await requireUser();
    const shares = await getRepository().getUserShares(user.id);
    return jsonPrivateWithETag(req, { success: true, shares });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/shares failed", { error });
    return NextResponse.json({ success: false, error: "Failed to fetch shared links" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request payload" }, { status: 400 });
    }

    const parsed = createShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid share request" },
        { status: 400 }
      );
    }

    const { folderId, password, expiresIn } = parsed.data;

    const repo = getRepository();
    // Verify folder ownership
    const folder = await repo.getFolderById(folderId, user.id);
    if (!folder) {
      return NextResponse.json({ success: false, error: "Folder not found" }, { status: 404 });
    }

    let expiresAt: number | null = null;
    if (expiresIn === "24h") expiresAt = Date.now() + 24 * 3600 * 1000;
    else if (expiresIn === "7d") expiresAt = Date.now() + 7 * 24 * 3600 * 1000;
    else if (expiresIn === "30d") expiresAt = Date.now() + 30 * 24 * 3600 * 1000;

    let passwordHash: string | null = null;
    if (password && password.trim()) {
      passwordHash = hashSharePassword(password.trim());
    }

    const share = await repo.createOrUpdateShare(user.id, folderId, {
      passwordHash,
      expiresAt,
    });

    return NextResponse.json({
      success: true,
      share,
      shareUrl: `/share/${share.shareToken}`,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/shares failed", { error });
    return NextResponse.json({ success: false, error: "Failed to create share" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(req);
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token") || searchParams.get("folderId") || searchParams.get("id");

    if (!token || token.trim().length === 0 || token.length > 200) {
      return NextResponse.json({ success: false, error: "token or folderId is required" }, { status: 400 });
    }

    const revoked = await getRepository().revokeShare(user.id, token.trim());
    return NextResponse.json({ success: true, revoked });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("DELETE /api/shares failed", { error });
    return NextResponse.json({ success: false, error: "Failed to revoke share" }, { status: 500 });
  }
}
