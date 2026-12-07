/**
 * CSRF Defense utility for mutating HTTP endpoints (POST, PUT, PATCH, DELETE).
 *
 * Security rules:
 * 1. Safe idempotent methods (GET, HEAD, OPTIONS) are exempt.
 * 2. If `sec-fetch-site` is `"cross-site"`, block immediately.
 * 3. Browser requests (carrying `Cookie`, browser `User-Agent`, or `Sec-Fetch-*` headers)
 *    MUST include either a valid same-origin `Origin` or a non-cross-site `Sec-Fetch-Site`.
 *    Requests missing both `Origin` and `Sec-Fetch-Site` from a browser/cookie context are blocked.
 * 4. Chrome extensions (`chrome-extension://<id>`) are allowed only if extension ID is in
 *    `MARKLY_EXTENSION_IDS` or accompanied by an explicit `Authorization: Bearer` header +
 *    `x-markly-extension` header.
 * 5. Non-browser API/CLI/test calls without cookies/browser headers (or authenticated via
 *    explicit `Authorization: Bearer`) are allowed.
 */

export interface CsrfRequestLike {
  method?: string;
  headers?: { get(name: string): string | null };
  get?(name: string): string | null;
}

function readHeader(reqOrHeaders: Request | Headers | CsrfRequestLike, name: string): string | null {
  if ("headers" in reqOrHeaders && reqOrHeaders.headers && typeof reqOrHeaders.headers.get === "function") {
    return reqOrHeaders.headers.get(name);
  }
  if ("get" in reqOrHeaders && typeof reqOrHeaders.get === "function") {
    return reqOrHeaders.get(name);
  }
  return null;
}

function isOriginAllowedForHost(origin: string, hostHeader: string | null): boolean {
  try {
    const originUrl = new URL(origin);

    if (hostHeader) {
      const cleanHostHeader = hostHeader.toLowerCase().trim();
      const originHostWithPort = originUrl.host.toLowerCase();
      if (cleanHostHeader === originHostWithPort || cleanHostHeader === originUrl.hostname.toLowerCase()) {
        return true;
      }
    }

    if (process.env.NEXT_PUBLIC_APP_URL) {
      try {
        const appUrl = new URL(process.env.NEXT_PUBLIC_APP_URL);
        if (originUrl.origin.toLowerCase() === appUrl.origin.toLowerCase()) {
          return true;
        }
      } catch {
        // ignore invalid env URL
      }
    }

    if (["localhost", "127.0.0.1", "[::1]"].includes(originUrl.hostname.toLowerCase())) {
      if (!hostHeader || hostHeader.includes("localhost") || hostHeader.includes("127.0.0.1")) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

function isAllowedChromeExtension(
  origin: string,
  authHeader: string | null,
  extensionHeader: string | null
): boolean {
  if (!origin.startsWith("chrome-extension://")) return false;
  const extensionId = origin.slice("chrome-extension://".length).split("/")[0]?.trim();
  if (!extensionId) return false;

  const allowedIds = (process.env.MARKLY_EXTENSION_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (allowedIds.includes(extensionId)) {
    return true;
  }

  // Explicit bearer-authenticated extension call does not depend on ambient cookies
  if (extensionHeader === "1" && Boolean(authHeader?.startsWith("Bearer "))) {
    return true;
  }

  return false;
}

export function validateCsrfOrigin(
  reqOrHeaders: Request | Headers | CsrfRequestLike
): boolean {
  if ("method" in reqOrHeaders && typeof reqOrHeaders.method === "string") {
    const method = reqOrHeaders.method.toUpperCase();
    if (["GET", "HEAD", "OPTIONS"].includes(method)) {
      return true;
    }
  }

  const secFetchSite = readHeader(reqOrHeaders, "sec-fetch-site")?.toLowerCase().trim() || null;
  if (secFetchSite === "cross-site") {
    return false;
  }

  const origin = readHeader(reqOrHeaders, "origin")?.trim() || null;
  const hostHeader = readHeader(reqOrHeaders, "x-forwarded-host") || readHeader(reqOrHeaders, "host");
  const authHeader = readHeader(reqOrHeaders, "authorization");
  const extensionHeader = readHeader(reqOrHeaders, "x-markly-extension");

  if (origin) {
    if (isAllowedChromeExtension(origin, authHeader, extensionHeader)) {
      return true;
    }
    return isOriginAllowedForHost(origin, hostHeader);
  }

  // Allow explicit Chrome extension bearer requests when Origin is omitted
  if (extensionHeader === "1" && Boolean(authHeader?.startsWith("Bearer "))) {
    return true;
  }

  // Sec-Fetch-Site is present and trusted (same-origin / same-site / none)
  if (secFetchSite && ["same-origin", "same-site", "none"].includes(secFetchSite)) {
    return true;
  }

  // Detect browser / cookie-bearing calls: require Origin or Sec-Fetch-Site
  const cookieHeader = readHeader(reqOrHeaders, "cookie");
  const userAgent = readHeader(reqOrHeaders, "user-agent") || "";
  const referer = readHeader(reqOrHeaders, "referer");
  const looksLikeBrowser =
    Boolean(cookieHeader) ||
    Boolean(referer) ||
    /Mozilla\/|AppleWebKit\/|Chrome\/|Firefox\/|Safari\/|Edg\//i.test(userAgent);

  if (looksLikeBrowser) {
    // Reject browser mutations lacking both Origin and Sec-Fetch-Site
    return false;
  }

  // Non-browser server-side / CLI / unit test clients without ambient cookies
  return true;
}
