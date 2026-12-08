type LogLevel = "debug" | "info" | "warn" | "error";

const SENSITIVE_KEY_PATTERN =
  /(password|passphrase|secret|token|api[-_]?key|apikey|authorization|cookie|gemini|x-ai-config|x-gemini-api-key|service[-_]?role|private[-_]?key|passwordhash)/i;

const EMAIL_PATTERN = /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const GEMINI_KEY_PATTERN = /\bAIza[0-9A-Za-z_-]{16,}\b/g;
const BEARER_PATTERN = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}\b/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const SCRYPT_OR_HASH_PATTERN = /\bscrypt:[0-9a-f]+:[0-9a-f]+\b/gi;

/**
 * Redacts emails, API keys (e.g. AIza...), JWTs, bearer tokens, and secret strings.
 */
export function redactSensitiveString(input: string): string {
  return input
    .replace(GEMINI_KEY_PATTERN, "[REDACTED_API_KEY]")
    .replace(BEARER_PATTERN, "$1[REDACTED_TOKEN]")
    .replace(JWT_PATTERN, "[REDACTED_JWT]")
    .replace(SCRYPT_OR_HASH_PATTERN, "[REDACTED_HASH]")
    .replace(EMAIL_PATTERN, "$1***$2");
}

function redactValue(value: unknown, keyHint = "", depth = 0): unknown {
  if (depth > 5) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;

  if (SENSITIVE_KEY_PATTERN.test(keyHint)) {
    return "[REDACTED]";
  }

  if (typeof value === "string") {
    return redactSensitiveString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactSensitiveString(value.message || ""),
    };
  }

  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactValue(item, "", depth + 1));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactValue(v, k, depth + 1);
    }
    return out;
  }

  return redactSensitiveString(String(value));
}

function emit(level: LogLevel, message: string, context?: unknown): void {
  if (level === "debug" && process.env.NODE_ENV === "production") {
    return;
  }

  const cleanMessage = redactSensitiveString(message);
  const payload =
    context !== undefined ? redactValue(context) : undefined;

  const entry =
    payload !== undefined
      ? JSON.stringify({
          level,
          ts: new Date().toISOString(),
          msg: cleanMessage,
          ctx: payload,
        })
      : JSON.stringify({
          level,
          ts: new Date().toISOString(),
          msg: cleanMessage,
        });

  if (level === "error") {
    console.error(entry);
  } else if (level === "warn") {
    console.warn(entry);
  } else if (level === "debug") {
    console.debug(entry);
  } else {
    console.info(entry);
  }
}

export function getRequestId(req?: { headers?: { get(name: string): string | null } } | null): string {
  const headerId = req?.headers?.get("x-request-id")?.trim();
  if (headerId) return headerId.slice(0, 64);
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `req_${Date.now().toString(36)}`;
}

export const log = {
  debug: (message: string, context?: unknown) => emit("debug", message, context),
  info: (message: string, context?: unknown) => emit("info", message, context),
  warn: (message: string, context?: unknown) => emit("warn", message, context),
  error: (message: string, context?: unknown) => emit("error", message, context),
  forRequest: (req?: { headers?: { get(name: string): string | null } } | null) => {
    const requestId = getRequestId(req);
    const wrap = (ctx?: unknown) =>
      ctx && typeof ctx === "object" && !Array.isArray(ctx)
        ? { requestId, ...(ctx as Record<string, unknown>) }
        : ctx !== undefined
        ? { requestId, detail: ctx }
        : { requestId };
    return {
      requestId,
      debug: (message: string, context?: unknown) => emit("debug", message, wrap(context)),
      info: (message: string, context?: unknown) => emit("info", message, wrap(context)),
      warn: (message: string, context?: unknown) => emit("warn", message, wrap(context)),
      error: (message: string, context?: unknown) => emit("error", message, wrap(context)),
    };
  },
};
