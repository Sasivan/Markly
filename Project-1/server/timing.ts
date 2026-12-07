import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { log } from "@/server/log";

export async function withServerTiming<T>(
  route: string,
  req: Request | undefined,
  handler: () => Promise<NextResponse<T>>
): Promise<NextResponse<T>> {
  const start = performance.now();
  const res = await handler();
  const durationMs = Number((performance.now() - start).toFixed(2));

  res.headers.set("Server-Timing", `app;dur=${durationMs}`);
  res.headers.set("X-Response-Time", `${durationMs}ms`);

  if (process.env.NODE_ENV !== "test") {
    log.info(`route.timing ${route}`, {
      route,
      method: req?.method || "GET",
      status: res.status,
      durationMs,
    });
  }

  return res;
}

/**
 * Enforces strict private non-shared caching for authenticated user responses,
 * with weak ETag support to save bandwidth on unchanged polls.
 */
export function jsonPrivateWithETag<T>(
  req: Request | undefined,
  payload: T,
  status: number = 200
): NextResponse<T> {
  const body = JSON.stringify(payload);
  const etag = `W/"${createHash("sha1").update(body).digest("base64url")}"`;

  const ifNoneMatch = req?.headers?.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
        Vary: "Cookie, Authorization",
      },
    }) as NextResponse<T>;
  }

  return new NextResponse(body, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ETag: etag,
      "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      Vary: "Cookie, Authorization",
    },
  }) as NextResponse<T>;
}

export function setPrivateNoStore(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.headers.set("Vary", "Cookie, Authorization");
  return res;
}
