import { NextResponse } from "next/server";
import { z } from "zod";
import { BookmarkRepository } from "@/server/db/repository";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { checkRateLimitAsync } from "@/server/scraper/ratelimit";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const stashTabItemSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .refine((u) => u.startsWith("http://") || u.startsWith("https://"), {
      message: "Tab URL must use http:// or https://",
    }),
  title: z.string().max(300).optional(),
  favIconUrl: z.string().max(1024).optional(),
});

const stashTabsSchema = z.object({
  folderName: z.string().trim().max(100).optional(),
  tabs: z.array(stashTabItemSchema).min(1, "tabs array must not be empty").max(200),
  color: z.string().max(32).optional(),
  icon: z.string().max(64).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);

    const rateLimit = await checkRateLimitAsync(`stash-tabs:user:${user.id}`, 10, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many tab stash requests. Please wait a minute." },
        { status: 429 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request payload" }, { status: 400 });
    }

    const parsed = stashTabsSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid stash tabs request" },
        { status: 400 }
      );
    }

    const { folderName, tabs, color, icon } = parsed.data;

    const result = BookmarkRepository.stashOpenTabs(
      user.id,
      folderName || `Stashed Tabs (${new Date().toLocaleDateString()})`,
      tabs,
      { color, icon }
    );

    if (!result) {
      return NextResponse.json({ success: false, error: "Failed to stash tabs" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      folder: result.folder,
      bookmarksCount: result.bookmarksCount,
    });
  } catch (error: unknown) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    log.error("POST /api/bookmarks/stash-tabs failed", { error });
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
