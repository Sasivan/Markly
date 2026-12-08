"use client";

export type ClientLogLevel = "debug" | "info" | "warn" | "error";

const SENSITIVE_PATTERN = /\b(AIza[0-9A-Za-z_-]{16,}|Bearer\s+[A-Za-z0-9._~+/=-]{8,}|eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g;

function sanitizeText(text: string): string {
  return text.replace(SENSITIVE_PATTERN, "[REDACTED]");
}

function sanitizeMeta(meta: unknown): unknown {
  if (meta === null || meta === undefined) return meta;
  if (typeof meta === "string") return sanitizeText(meta);
  if (meta instanceof Error) {
    return {
      name: meta.name,
      message: sanitizeText(meta.message || ""),
    };
  }
  if (typeof meta === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(meta as Record<string, unknown>)) {
      if (/(password|secret|token|apikey|api_key|authorization|cookie|gemini)/i.test(k)) {
        out[k] = "[REDACTED]";
      } else if (typeof v === "string") {
        out[k] = sanitizeText(v);
      } else if (v instanceof Error) {
        out[k] = { name: v.name, message: sanitizeText(v.message || "") };
      } else {
        out[k] = v;
      }
    }
    return out;
  }
  return meta;
}

const isDev = process.env.NODE_ENV !== "production";

function emit(level: ClientLogLevel, message: string, meta?: unknown): void {
  const safeMessage = sanitizeText(message);
  const safeMeta = meta !== undefined ? sanitizeMeta(meta) : undefined;

  if (!isDev && (level === "debug" || level === "info")) {
    return;
  }

  const writer =
    level === "error"
      ? globalThis.console.error
      : level === "warn"
      ? globalThis.console.warn
      : level === "info"
      ? globalThis.console.info
      : globalThis.console.debug;

  if (safeMeta !== undefined) {
    writer(`[markly:${level}] ${safeMessage}`, safeMeta);
  } else {
    writer(`[markly:${level}] ${safeMessage}`);
  }
}

export const clientLog = {
  debug(message: string, meta?: unknown) {
    emit("debug", message, meta);
  },
  info(message: string, meta?: unknown) {
    emit("info", message, meta);
  },
  warn(message: string, meta?: unknown) {
    emit("warn", message, meta);
  },
  error(message: string, meta?: unknown) {
    emit("error", message, meta);
  },
};
