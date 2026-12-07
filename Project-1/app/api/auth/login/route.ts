import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SupabaseManager } from "@/server/supabase/supabase-client";
import { getRepository } from "@/server/db";
import { checkRateLimitAsync, getTrustedClientIp } from "@/server/scraper/ratelimit";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Username/email and password are required.").max(255),
  password: z.string().min(1, "Username/email and password are required.").max(256),
});

export async function POST(req: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Username/email and password are required." },
        { status: 400 }
      );
    }

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Username/email and password are required." },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;

    // Rate limiting: 10 attempts per minute per IP and per identifier
    const clientIp = getTrustedClientIp(req);
    const ipLimit = await checkRateLimitAsync(`login:ip:${clientIp}`, 10, 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many login attempts. Please wait 60 seconds." },
        { status: 429 }
      );
    }

    const idLimit = await checkRateLimitAsync(`login:id:${identifier.toLowerCase()}`, 10, 60 * 1000);
    if (!idLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many login attempts for this account. Please wait 60 seconds." },
        { status: 429 }
      );
    }

    let emailToUse = identifier;
    const cleanId = identifier.startsWith("@") ? identifier.slice(1).trim() : identifier;
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);

    if (!isEmail) {
      const cleanUsername = cleanId.toLowerCase();

      // 1. Resolve username to email via primary DB first
      const repo = getRepository();
      let resolvedEmail: string | null = null;
      const dbUser = await repo.getUserByUsername(cleanUsername);
      if (
        dbUser?.email &&
        !dbUser.email.endsWith("@markly.app") &&
        !dbUser.email.endsWith("@markly.internal")
      ) {
        resolvedEmail = dbUser.email;
      }

      // 2. Maintenance fallback: look up Auth user email via explicitly scoped admin helper
      if (!resolvedEmail) {
        const adminClient = SupabaseManager.getAdminServiceClient();
        if (adminClient) {
          try {
            const { data: profile } = await adminClient
              .from("profiles")
              .select("id")
              .eq("username", cleanUsername)
              .maybeSingle();

            if (profile?.id) {
              const { data: userData } = await adminClient.auth.admin.getUserById(profile.id);
              if (userData?.user?.email) {
                resolvedEmail = userData.user.email;
              }
            }
          } catch (e) {
            log.warn("Profiles lookup notice", { error: e });
          }
        }
      }

      if (!resolvedEmail) {
        // Return generic invalid credentials without leaking whether username exists
        return NextResponse.json(
          {
            success: false,
            error: "Invalid username/email or password.",
          },
          { status: 401 }
        );
      }

      emailToUse = resolvedEmail;
    }

    // 3. Authenticate with Supabase using server client (sets session cookies automatically)
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid username/email or password.",
        },
        { status: 401 }
      );
    }

    // Ensure user exists in primary repository
    try {
      await getRepository().ensureUser(
        data.user.id,
        data.user.email,
        data.user.user_metadata?.display_name || data.user.user_metadata?.full_name,
        data.user.user_metadata?.avatar_url,
        data.user.user_metadata?.username
      );
    } catch {}

    // NEVER return email to caller if they logged in with username
    return NextResponse.json({
      success: true,
      user: {
        id: data.user.id,
        user_metadata: data.user.user_metadata,
      },
    });
  } catch (error) {
    log.error("POST /api/auth/login failed", { error });
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
