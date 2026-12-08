import { z } from "zod";

const OptionalHttpUrl = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === "http:" || u.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid http:// or https:// URL" }
  )
  .optional();

const OptionalPostgresUrl = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      return val.startsWith("postgres://") || val.startsWith("postgresql://");
    },
    { message: "DATABASE_URL must begin with postgres:// or postgresql://" }
  )
  .optional();

const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional().default("development"),
  DATABASE_MODE: z.enum(["sqlite", "postgres"]).optional(),
  DATABASE_SQLITE_PATH: z.string().trim().min(1).optional(),
  DATABASE_URL: OptionalPostgresUrl,
  PG_POOL_MAX: z
    .string()
    .trim()
    .refine((val) => !val || (/^\d+$/.test(val) && Number(val) >= 1 && Number(val) <= 100), {
      message: "PG_POOL_MAX must be an integer between 1 and 100",
    })
    .optional(),
  NEXT_PUBLIC_APP_URL: OptionalHttpUrl,
  NEXT_PUBLIC_SUPABASE_URL: OptionalHttpUrl,
  SUPABASE_URL: OptionalHttpUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional(),
  ADMIN_EMAIL: z
    .string()
    .trim()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "ADMIN_EMAIL must be a valid email address",
    })
    .optional(),
  MARKLY_EXTENSION_IDS: z.string().trim().optional(),
  MARKLY_ALLOW_SQLITE_IN_PROD: z.enum(["0", "1"]).optional(),
});

export type ValidatedServerEnv = z.infer<typeof ServerEnvSchema>;

let lastValidatedHash: string | null = null;

function formatEnvFailure(issues: Array<{ path: (string | number)[]; message: string }>): string {
  const details = issues
    .map((issue) => `${issue.path.join(".") || "ENV"}: ${issue.message}`)
    .join("; ");
  return `Environment configuration error: ${details}`;
}

/**
 * Validates runtime environment variables using Zod without leaking secret values.
 * Enforces strict production runtime requirements unless executing Next build or explicit SQLite override.
 */
export function validateServerEnv(force = false): ValidatedServerEnv {
  const snapshotHash = [
    process.env.NODE_ENV || "",
    process.env.NEXT_PHASE || "",
    process.env.DATABASE_MODE || "",
    process.env.DATABASE_URL ? "1" : "0",
    process.env.DATABASE_URL?.slice(0, 14) || "",
    process.env.MARKLY_ALLOW_SQLITE_IN_PROD || "",
    process.env.NEXT_PUBLIC_APP_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.SUPABASE_URL || "",
    process.env.PG_POOL_MAX || "",
    process.env.ADMIN_EMAIL || "",
  ].join("|");

  if (!force && lastValidatedHash === snapshotHash) {
    return ServerEnvSchema.parse(process.env);
  }

  const parsed = ServerEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      formatEnvFailure(
        parsed.error.issues.map((i) => ({
          path: i.path.filter((p): p is string | number => typeof p === "string" || typeof p === "number"),
          message: i.message,
        }))
      )
    );
  }

  const env = parsed.data;
  const isProdRuntime =
    env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    env.MARKLY_ALLOW_SQLITE_IN_PROD !== "1";

  if (isProdRuntime) {
    if (!env.DATABASE_URL) {
      throw new Error(
        "FATAL: DATABASE_URL is required in production. Ephemeral SQLite fallback is disabled."
      );
    }
    const missing: string[] = [];
    if (!env.NEXT_PUBLIC_SUPABASE_URL && !env.SUPABASE_URL) {
      missing.push("NEXT_PUBLIC_SUPABASE_URL");
    }
    if (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !env.SUPABASE_PUBLISHABLE_KEY) {
      missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    }
    if (missing.length > 0) {
      throw new Error(`FATAL: Missing required production environment variables: ${missing.join(", ")}`);
    }
  }

  lastValidatedHash = snapshotHash;
  return env;
}

/**
 * Returns non-secret environment health indicators for /api/health.
 */
export function getEnvDiagnostics(): {
  nodeEnv: string;
  valid: boolean;
  supabaseConfigured: boolean;
} {
  try {
    const env = validateServerEnv(true);
    return {
      nodeEnv: env.NODE_ENV,
      valid: true,
      supabaseConfigured: Boolean(
        (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL) &&
          (env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY)
      ),
    };
  } catch {
    return {
      nodeEnv: process.env.NODE_ENV || "development",
      valid: false,
      supabaseConfigured: false,
    };
  }
}
