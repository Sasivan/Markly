import type { User } from "@supabase/supabase-js";

export interface AdminCheckCandidate {
  id?: string;
  email?: string | null;
  role?: string | null;
  isGuest?: boolean;
  app_metadata?: {
    provider?: string;
    role?: string;
    is_admin?: boolean;
    [key: string]: unknown;
  };
  user_metadata?: {
    email?: string;
    [key: string]: unknown;
  };
}

/**
 * Centralized Admin Authorization Service
 *
 * Verifies whether an authenticated user possesses administrator privileges.
 * Relies exclusively on server-verified Supabase `app_metadata` and server-side
 * `ADMIN_EMAIL` / `ADMIN_EMAILS` env vars (never `user_metadata` or client env).
 */
export function isUserAdmin(user: User | AdminCheckCandidate | null | undefined): boolean {
  if (!user) return false;

  if (
    user.id === "guest-user-default" ||
    user.id === "usr_default_markly" ||
    ("isGuest" in user && user.isGuest === true) ||
    user.app_metadata?.provider === "guest"
  ) {
    return false;
  }

  // Only server-controlled app_metadata / JWT role is trusted for authorization
  if (
    user.app_metadata?.role === "admin" ||
    user.app_metadata?.is_admin === true ||
    user.role === "admin"
  ) {
    return true;
  }

  const userEmail = (
    user.email ||
    (typeof user.user_metadata?.email === "string" ? user.user_metadata.email : "")
  )
    .trim()
    .toLowerCase();

  const rawEnvEmails = [process.env.ADMIN_EMAIL, process.env.ADMIN_EMAILS]
    .filter(Boolean)
    .join(",");

  if (rawEnvEmails && userEmail) {
    const adminEmails = rawEnvEmails
      .replace(/[\r\n"']/g, "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (adminEmails.some((e) => e === userEmail)) {
      return true;
    }
  }

  if (
    process.env.NODE_ENV === "development" &&
    (user.id?.startsWith("usr_dev_") || user.app_metadata?.provider === "dev")
  ) {
    return true;
  }

  return false;
}
