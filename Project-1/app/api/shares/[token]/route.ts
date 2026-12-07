import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepository } from "@/server/db";
import { hashSharePassword, verifySharePassword } from "@/server/auth/share-password";
import { checkRateLimitAsync, getTrustedClientIp } from "@/server/scraper/ratelimit";
import { setPrivateNoStore } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const unlockSchema = z.object({
  password: z.string().min(1, "Password is required").max(200),
});

function extractHeaderPassword(req: Request): string {
  const explicitHeader = req.headers.get("x-share-password");
  if (explicitHeader) return explicitHeader;

  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("sharepassword ")) {
    return authHeader.slice("sharepassword ".length);
  }
  return "";
}

async function resolveSharePayload(token: string, providedPassword: string, clientIp: string, isExplicitUnlockAttempt: boolean) {
  const repo = getRepository();
  const data = await repo.getShareByToken(token);
  if (!data) {
    return NextResponse.json(
      { success: false, error: "Share not found or has been revoked" },
      { status: 404 }
    );
  }

  const { share, folder, bookmarks } = data;

  if (share.expiresAt && Date.now() > share.expiresAt) {
    return NextResponse.json(
      { success: false, error: "This share link has expired", isExpired: true },
      { status: 410 }
    );
  }

  if (share.passwordHash) {
    if (!providedPassword.trim()) {
      return setPrivateNoStore(
        NextResponse.json({
          success: true,
          isPasswordProtected: true,
          folder: {
            name: folder.name,
            icon: folder.icon,
            color: folder.color,
          },
          itemsCount: bookmarks.length,
          items: [],
        })
      );
    }

    const rateLimit = await checkRateLimitAsync(
      `share-unlock:${token}:${clientIp}`,
      10,
      60 * 1000
    );
    if (!rateLimit.allowed) {
      return setPrivateNoStore(
        NextResponse.json(
          {
            success: false,
            isPasswordProtected: true,
            error: `Too many unlock attempts. Try again in ${rateLimit.resetInSec}s.`,
          },
          { status: 429 }
        )
      );
    }

    const verification = verifySharePassword(providedPassword, share.passwordHash);
    if (!verification.valid) {
      return setPrivateNoStore(
        NextResponse.json(
          {
            success: isExplicitUnlockAttempt ? false : true,
            isPasswordProtected: true,
            error: "Incorrect password",
            folder: {
              name: folder.name,
              icon: folder.icon,
              color: folder.color,
            },
            itemsCount: bookmarks.length,
            items: [],
          },
          { status: isExplicitUnlockAttempt ? 401 : 200 }
        )
      );
    }

    // Transparently upgrade legacy base64 hashes to salted scrypt on first valid unlock
    if (verification.needsUpgrade) {
      const upgradedHash = hashSharePassword(providedPassword);
      await repo.upgradeSharePasswordHash(share.id, upgradedHash);
    }
  }

  await repo.incrementShareView(token);

  const sanitizedItems = bookmarks.map((b) => ({
    id: b.id,
    title: b.title,
    url: b.url,
    domain: b.domain,
    description: b.description || "",
    iconUrl: b.iconUrl,
    tags: b.tags?.map((t) => (typeof t === "string" ? t : t.name)) || [],
  }));

  return NextResponse.json(
    {
      success: true,
      share: {
        token: share.shareToken,
        viewCount: share.viewCount + 1,
        expiresAt: share.expiresAt,
        isPasswordProtected: Boolean(share.passwordHash),
      },
      folder: {
        id: folder.id,
        name: folder.name,
        icon: folder.icon,
        color: folder.color,
      },
      items: sanitizedItems,
    },
    {
      headers:
        !share.passwordHash && !isExplicitUnlockAttempt
          ? { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" }
          : { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
    }
  );
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const clientIp = getTrustedClientIp(req);
    const headerPassword = extractHeaderPassword(req);
    // Never read share passwords from req.url query parameters
    return await resolveSharePayload(token, headerPassword, clientIp, Boolean(headerPassword));
  } catch (error: unknown) {
    log.error("GET /api/shares/[token] failed", { error });
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const clientIp = getTrustedClientIp(req);

    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 });
    }

    const headerPassword = extractHeaderPassword(req);
    const parsed = unlockSchema.safeParse(body);
    const password = parsed.success ? parsed.data.password : headerPassword;

    if (!password) {
      return NextResponse.json(
        { success: false, error: parsed.error?.issues[0]?.message || "Password is required" },
        { status: 400 }
      );
    }

    return await resolveSharePayload(token, password, clientIp, true);
  } catch (error: unknown) {
    log.error("POST /api/shares/[token] failed", { error });
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
