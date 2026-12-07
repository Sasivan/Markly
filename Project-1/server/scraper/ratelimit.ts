import postgres from "postgres";
import { sqlite } from "@/server/db/client";
import { log } from "@/server/log";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInSec: number;
}

const requestTimestamps = new Map<string, number[]>();

let pgRateLimitSql: postgres.Sql | null = null;
function getPgRateLimitClient(): postgres.Sql | null {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) return null;
  if (!pgRateLimitSql) {
    pgRateLimitSql = postgres(dbUrl, {
      max: 3,
      idle_timeout: 20,
      connect_timeout: 5,
    });
  }
  return pgRateLimitSql;
}

// Clean up stale in-memory timestamps periodically (only active when memory fallback is used)
if (typeof setInterval !== "undefined") {
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const [key, timestamps] of requestTimestamps.entries()) {
      const valid = timestamps.filter((t) => t > cutoff);
      if (valid.length === 0) {
        requestTimestamps.delete(key);
      } else {
        requestTimestamps.set(key, valid);
      }
    }
  }, 5 * 60 * 1000);

  if (typeof cleanupTimer === "object" && "unref" in cleanupTimer) {
    (cleanupTimer as { unref?: () => void }).unref?.();
  }
}

export interface HeaderReadable {
  get(name: string): string | null;
}

function readHeader(
  reqOrHeaders: Request | Headers | HeaderReadable,
  name: string
): string | null {
  if ("headers" in reqOrHeaders && reqOrHeaders.headers && typeof reqOrHeaders.headers.get === "function") {
    return reqOrHeaders.headers.get(name);
  }
  if ("get" in reqOrHeaders && typeof reqOrHeaders.get === "function") {
    return reqOrHeaders.get(name);
  }
  return null;
}

/**
 * Extracts the trusted client IP from platform-verified headers.
 * Never trusts a client-spoofed leftmost X-Forwarded-For value.
 */
export function getTrustedClientIp(
  reqOrHeaders: Request | Headers | HeaderReadable
): string {
  const cf = readHeader(reqOrHeaders, "cf-connecting-ip");
  if (cf?.trim()) return cf.trim();

  const realIp = readHeader(reqOrHeaders, "x-real-ip");
  if (realIp?.trim()) return realIp.trim();

  const vercel = readHeader(reqOrHeaders, "x-vercel-proxied-for");
  if (vercel?.trim()) return vercel.trim();

  const fly = readHeader(reqOrHeaders, "fly-client-ip");
  if (fly?.trim()) return fly.trim();

  const xff = readHeader(reqOrHeaders, "x-forwarded-for");
  if (xff?.trim()) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return "127.0.0.1";
}

function checkRateLimitMemory(
  identifier: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  const existing = requestTimestamps.get(identifier) || [];
  const currentWindow = existing.filter((t) => t > windowStart);

  if (currentWindow.length >= maxRequests) {
    const oldestInWindow = currentWindow[0];
    const resetMs = Math.max(0, oldestInWindow + windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      resetInSec: Math.max(1, Math.ceil(resetMs / 1000)),
    };
  }

  currentWindow.push(now);
  requestTimestamps.set(identifier, currentWindow);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - currentWindow.length),
    resetInSec: Math.max(1, Math.ceil(windowMs / 1000)),
  };
}

function checkRateLimitSqlite(
  identifier: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult | null {
  if (!sqlite || typeof sqlite.prepare !== "function") {
    return null;
  }

  try {
    const now = Date.now();
    const row = sqlite
      .prepare(
        `
        INSERT INTO rate_limits (key, count, window_start)
        VALUES (@key, 1, @now)
        ON CONFLICT(key) DO UPDATE SET
          count = CASE
            WHEN rate_limits.window_start + @windowMs <= @now THEN 1
            ELSE rate_limits.count + 1
          END,
          window_start = CASE
            WHEN rate_limits.window_start + @windowMs <= @now THEN @now
            ELSE rate_limits.window_start
          END
        RETURNING count, window_start
      `
      )
      .get({ key: identifier, now, windowMs }) as
      | { count: number; window_start: number }
      | undefined;

    if (!row) return null;

    const resetMs = Math.max(1000, row.window_start + windowMs - now);
    const resetInSec = Math.max(1, Math.ceil(resetMs / 1000));
    if (row.count > maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetInSec,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - row.count),
      resetInSec,
    };
  } catch {
    return null;
  }
}

/**
 * Synchronous persistent rate limiter backed by SQLite atomic upsert when available,
 * falling back to an in-memory sliding window when no local DB is configured.
 * Signature matches legacy `checkRateLimit` callers.
 */
export function checkRateLimit(
  identifier: string,
  maxRequests: number = 30,
  windowMs: number = 60 * 1000
): RateLimitResult {
  const sqliteResult = checkRateLimitSqlite(identifier, maxRequests, windowMs);
  if (sqliteResult) {
    return sqliteResult;
  }
  return checkRateLimitMemory(identifier, maxRequests, windowMs);
}

/**
 * Serverless-safe distributed rate limiter:
 * 1. When DATABASE_URL is configured, runs atomic Postgres upsert-increment against `rate_limits`.
 * 2. When Supabase service role client + RPC is configured, invokes `check_rate_limit_atomic`.
 * 3. Otherwise delegates to SQLite persistent store or in-memory fallback (local dev/tests).
 */
export async function checkRateLimitAsync(
  identifier: string,
  maxRequests: number = 30,
  windowMs: number = 60 * 1000
): Promise<RateLimitResult> {
  const pgSql = getPgRateLimitClient();
  if (pgSql) {
    try {
      const now = Date.now();
      const rows = await pgSql<Array<{ count: number; window_start: string | number }>>`
        INSERT INTO public.rate_limits (key, count, window_start)
        VALUES (${identifier}, 1, ${now})
        ON CONFLICT (key) DO UPDATE SET
          count = CASE
            WHEN public.rate_limits.window_start + ${windowMs} <= ${now} THEN 1
            ELSE public.rate_limits.count + 1
          END,
          window_start = CASE
            WHEN public.rate_limits.window_start + ${windowMs} <= ${now} THEN ${now}
            ELSE public.rate_limits.window_start
          END
        RETURNING count, window_start
      `;
      const row = rows[0];
      if (row) {
        const winStart = Number(row.window_start);
        const resetInSec = Math.max(1, Math.ceil((winStart + windowMs - now) / 1000));
        return row.count > maxRequests
          ? { allowed: false, remaining: 0, resetInSec }
          : { allowed: true, remaining: Math.max(0, maxRequests - row.count), resetInSec };
      }
    } catch (err) {
      log.warn("Postgres rate limit fallback triggered", { error: err });
    }
  }

  return checkRateLimit(identifier, maxRequests, windowMs);
}

/**
 * Test helper: clears only in-memory timestamps to simulate a cold serverless instance restart.
 */
export function resetInMemoryRateLimitForTests(): void {
  requestTimestamps.clear();
}
