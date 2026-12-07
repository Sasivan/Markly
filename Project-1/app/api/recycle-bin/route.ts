import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag } from "@/server/timing";
import { log } from "@/server/log";

const retentionSchema = z.object({
  retentionDays: z.coerce
    .number()
    .int()
    .refine((d) => [0, 1, 7, 15, 30].includes(d), {
      message: "Invalid retention days. Must be 0 (permanent), 1, 7, 15, or 30.",
    }),
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/recycle-bin - List deleted items & current retention
export async function GET(req: Request) {
  try {
    const user = await requireUser();

    const repo = getRepository();
    const [items, retentionDays] = await Promise.all([
      repo.getRecycleBinItems(user.id),
      repo.getRecycleBinRetentionDays(user.id),
    ]);

    return jsonPrivateWithETag(req, {
      success: true,
      items,
      retentionDays,
      totalCount: items.length,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/recycle-bin failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to fetch recycle bin" },
      { status: 500 }
    );
  }
}

// DELETE /api/recycle-bin - Empty entire recycle bin
export async function DELETE(req: Request) {
  try {
    const user = await requireUser(req);

    await getRepository().emptyRecycleBin(user.id);

    return NextResponse.json({ success: true, message: "Recycle bin emptied" });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("DELETE /api/recycle-bin failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to empty recycle bin" },
      { status: 500 }
    );
  }
}

// PATCH /api/recycle-bin - Update retention days (0 for permanent/never, 1, 7, 15, 30)
export async function PATCH(req: Request) {
  try {
    const user = await requireUser(req);
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request payload" }, { status: 400 });
    }
    const parsed = retentionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid retention days" },
        { status: 400 }
      );
    }

    const days = parsed.data.retentionDays;
    await getRepository().setRecycleBinRetentionDays(days, user.id);

    return NextResponse.json({ success: true, retentionDays: days });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("PATCH /api/recycle-bin failed", { error });
    return NextResponse.json(
      { success: false, error: "Failed to update retention" },
      { status: 500 }
    );
  }
}