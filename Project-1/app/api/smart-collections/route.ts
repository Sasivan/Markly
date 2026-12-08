import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { jsonPrivateWithETag } from "@/server/timing";
import { log } from "@/server/log";
import { DEFAULT_FOLDER_COLOR } from "@/lib/theme/palettes";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const createCollectionSchema = z.object({
  name: z.string().trim().min(1, "name is required").max(80),
  icon: z.string().max(64).optional().default("Sparkles"),
  color: z.string().max(32).optional().default(DEFAULT_FOLDER_COLOR),
  rulesJson: z.union([
    z.string().min(1).max(8000),
    z.record(z.string(), z.unknown()),
    z.array(z.unknown()),
  ]),
});

export async function GET(req?: Request) {
  try {
    const user = await requireUser();
    const collections = await getRepository().getSmartCollections(user.id);
    return jsonPrivateWithETag(req, { success: true, collections });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/smart-collections failed", { error });
    return NextResponse.json({ success: false, error: "Failed to fetch smart collections" }, { status: 500 });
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

    const parsed = createCollectionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid smart collection payload" },
        { status: 400 }
      );
    }

    const { name, icon, color, rulesJson } = parsed.data;
    const serializedRules = typeof rulesJson === "string" ? rulesJson : JSON.stringify(rulesJson);
    if (serializedRules.length > 8000) {
      return NextResponse.json({ success: false, error: "rulesJson exceeds maximum length" }, { status: 400 });
    }

    const created = await getRepository().createSmartCollection(user.id, {
      name,
      icon,
      color,
      rulesJson: serializedRules,
    });
    return NextResponse.json({ success: true, collection: created });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/smart-collections failed", { error });
    return NextResponse.json({ success: false, error: "Failed to create smart collection" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(req);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id")?.trim();
    if (!id || id.length > 128) {
      return NextResponse.json({ success: false, error: "id is required" }, { status: 400 });
    }
    const deleted = await getRepository().deleteSmartCollection(id, user.id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Smart collection not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, deleted: true });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("DELETE /api/smart-collections failed", { error });
    return NextResponse.json({ success: false, error: "Failed to delete smart collection" }, { status: 500 });
  }
}
