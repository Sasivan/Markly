import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { isUserAdmin } from "@/server/auth/admin";
import { jsonPrivateWithETag } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const createFeedbackSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150, "Title cannot exceed 150 characters"),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(3000, "Message cannot exceed 3000 characters"),
  category: z.enum(["feature", "bug", "improvement", "general"]).default("general"),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const isAdmin = isUserAdmin(user);

    const repo = getRepository();
    const [myFeedback, allFeedback] = await Promise.all([
      repo.getFeedbacks(user.id),
      isAdmin ? repo.getFeedbacks() : Promise.resolve([]),
    ]);

    return jsonPrivateWithETag(req, {
      success: true,
      isAdmin,
      myFeedback,
      allFeedback,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("GET /api/feedback failed", { error });
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const body = await req.json();

    const parsed = createFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const feedback = await getRepository().createFeedback({
      userId: user.id,
      userEmail: user.email,
      userName: user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "User",
      userAvatar: user.user_metadata?.avatar_url || null,
      title: parsed.data.title,
      message: parsed.data.message,
      category: parsed.data.category,
    });

    return NextResponse.json({ success: true, feedback }, { status: 201 });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/feedback failed", { error });
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

