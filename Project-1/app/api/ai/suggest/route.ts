import { NextResponse } from "next/server";
import { z } from "zod";
import { suggestWithAi } from "@/server/ai/suggest";
import { BookmarkRepository } from "@/server/db/repository";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { checkRateLimitAsync } from "@/server/scraper/ratelimit";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const aiSuggestSchema = z.object({
  url: z.string().trim().min(1, "URL is required").max(2048),
  title: z.string().max(500).optional(),
  description: z.string().max(4000).optional(),
  domain: z.string().max(255).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);

    // Rate limiting: 20 AI suggestions per minute per user
    const rateLimit = await checkRateLimitAsync(`ai-suggest:user:${user.id}`, 20, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many AI suggestions. Please wait a minute." },
        { status: 429 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request payload" }, { status: 400 });
    }

    const parsed = aiSuggestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "URL is required" },
        { status: 400 }
      );
    }

    const { title, description, domain, url } = parsed.data;

    // AI config comes ONLY from request header — never persisted or logged
    let aiConfig = req.headers.get("x-ai-config") || req.headers.get("x-gemini-api-key") || undefined;

    if (typeof aiConfig === "string" && aiConfig.startsWith("%7B")) {
      try {
        aiConfig = decodeURIComponent(aiConfig);
      } catch {}
    }

    const folders = BookmarkRepository.getAllFolders(user.id);

    const suggestions = await suggestWithAi(
      {
        title: title || "",
        description: description || "",
        domain: domain || "",
        url,
        folders: folders.map((f) => ({ id: f.id, name: f.name })),
      },
      aiConfig
    );

    return NextResponse.json({
      success: true,
      suggestions,
    });
  } catch (err: unknown) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    log.error("POST /api/ai/suggest failed", { error: err });
    return NextResponse.json(
      { success: false, error: "Failed to generate suggestions" },
      { status: 500 }
    );
  }
}
