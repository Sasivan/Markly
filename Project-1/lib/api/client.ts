import { z } from "zod";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number = 500, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export interface ApiRequestOptions<TOutput> {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  cache?: RequestCache;
  keepalive?: boolean;
  schema?: z.ZodType<TOutput>;
}

/**
 * Central typed API request wrapper for all Markly client components.
 * Supports AbortSignal, JSON or FormData payloads, HTTP error normalization,
 * and Zod response parsing.
 */
export async function apiRequest<TOutput = unknown>(
  url: string,
  options: ApiRequestOptions<TOutput> = {}
): Promise<TOutput> {
  const {
    method = "GET",
    body,
    headers: customHeaders = {},
    signal,
    cache,
    keepalive,
    schema,
  } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers: Record<string, string> = { ...customHeaders };

  if (body !== undefined && !isFormData && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    method,
    headers,
    signal,
    cache,
    keepalive,
    body:
      body === undefined
        ? undefined
        : isFormData
        ? (body as FormData)
        : JSON.stringify(body),
  });

  const text = await res.text();
  let parsedJson: unknown = null;
  if (text) {
    try {
      parsedJson = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new ApiError(text || `HTTP ${res.status}`, res.status);
      }
      return text as unknown as TOutput;
    }
  }

  if (!res.ok) {
    const errMsg =
      (typeof parsedJson === "object" &&
        parsedJson !== null &&
        "error" in parsedJson &&
        typeof (parsedJson as { error?: unknown }).error === "string" &&
        (parsedJson as { error: string }).error) ||
      `Request failed (${res.status})`;
    throw new ApiError(errMsg, res.status, parsedJson);
  }

  if (
    typeof parsedJson === "object" &&
    parsedJson !== null &&
    "success" in parsedJson &&
    (parsedJson as { success?: unknown }).success === false
  ) {
    const errMsg =
      "error" in parsedJson && typeof (parsedJson as { error?: unknown }).error === "string"
        ? (parsedJson as { error: string }).error
        : "Operation failed";
    throw new ApiError(errMsg, res.status, parsedJson);
  }

  if (schema) {
    return schema.parse(parsedJson);
  }

  return parsedJson as TOutput;
}

export async function apiTextRequest(url: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new ApiError(`Failed to fetch resource (${res.status})`, res.status);
  }
  return res.text();
}
