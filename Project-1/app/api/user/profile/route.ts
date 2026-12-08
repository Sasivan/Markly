import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getRepository } from "@/server/db";
import { requireUser, handleAuthError } from "@/server/auth/require-user";
import { isUserAdmin } from "@/server/auth/admin";
import { SupabaseManager } from "@/server/supabase/supabase-client";
import { jsonPrivateWithETag } from "@/server/timing";
import { log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ProfileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .max(60, "Display name must be at most 60 characters")
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500, "Avatar URL must be at most 500 characters")
    .refine((url) => !url || url.startsWith("https://"), {
      message: "Avatar URL must use HTTPS",
    })
    .optional(),
});

export async function GET(req?: Request) {
  try {
    const user = await requireUser();
    const supabase = await createClient();

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      log.warn("Profiles fetch notice", { error });
    }

    const dbUser = await getRepository().getUserById(user.id);

    return jsonPrivateWithETag(req, {
      success: true,
      isAdmin: isUserAdmin(user),
      profile: profile || {
        id: user.id,
        username: dbUser?.username || user.user_metadata?.username,
        display_name:
          dbUser?.displayName || user.user_metadata?.display_name || "Markly User",
        avatar_url: dbUser?.avatarUrl || user.user_metadata?.avatar_url,
      },
    });
  } catch (err: unknown) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    log.error("Profile GET error", { error: err });
    return NextResponse.json({ success: false, error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const body = await req.json();

    const parseResult = ProfileUpdateSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid profile data",
        },
        { status: 400 }
      );
    }

    const { displayName, avatarUrl } = parseResult.data;

    const updates: Record<string, string> = {
      updated_at: new Date().toISOString(),
    };
    if (displayName !== undefined) updates.display_name = displayName;
    if (avatarUrl !== undefined) updates.avatar_url = avatarUrl;

    try {
      const supabase = await createClient();
      await supabase.from("profiles").update(updates).eq("id", user.id);
    } catch (e) {
      log.warn("Profiles update notice", { error: e });
    }

    const repo = getRepository();
    await repo.ensureUser(user.id, user.email || undefined, displayName, avatarUrl);
    await repo.updateUserProfile(user.id, { displayName, avatarUrl });

    return NextResponse.json({ success: true, avatarUrl, displayName });
  } catch (err: unknown) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    log.error("Profile update failed", { error: err });
    return NextResponse.json({ success: false, error: "Failed to update profile" }, { status: 500 });
  }
}

const DeleteAccountSchema = z.object({
  confirmDelete: z.literal("DELETE"),
});

export async function DELETE(req: Request) {
  const reqLog = log.forRequest(req);
  try {
    const user = await requireUser(req);
    const body = await req.json().catch(() => null);
    const parsed = DeleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Type DELETE to confirm account deletion" },
        { status: 400 }
      );
    }

    const repo = getRepository();
    const deleted = await repo.deleteUserAccount(user.id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Account deletion is not allowed for this user" },
        { status: 400 }
      );
    }

    // Best-effort cleanup of Supabase auxiliary tables & Auth identity (strictly limited to verified caller user.id)
    try {
      const supabase = await createClient();
      await Promise.allSettled([
        supabase.from("dashboard_widgets").delete().eq("user_id", user.id),
        supabase.from("presets").delete().eq("user_id", user.id),
        supabase.from("profiles").delete().eq("id", user.id),
      ]);
      await supabase.auth.signOut().catch(() => {});
    } catch (e) {
      reqLog.warn("Supabase auxiliary cleanup notice during account delete", { error: e });
    }

    const adminClient = SupabaseManager.getAdminServiceClient();
    if (adminClient) {
      const { error: adminDeleteError } = await adminClient.auth.admin.deleteUser(user.id);
      if (adminDeleteError) {
        reqLog.warn("Supabase Auth admin deleteUser returned warning", {
          error: adminDeleteError.message,
        });
      }
    }

    reqLog.info("User account deleted cleanly", { userId: user.id });
    return NextResponse.json({ success: true, deleted: true });
  } catch (err: unknown) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    reqLog.error("Account deletion failed", { error: err });
    return NextResponse.json({ success: false, error: "Failed to delete account" }, { status: 500 });
  }
}
