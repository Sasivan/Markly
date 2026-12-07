import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_PREFIX = "scrypt";
const SALT_BYTES = 16;
const KEY_LEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

/**
 * Generates a share token with >= 128 bits (144 bits) of CSPRNG entropy.
 */
export function generateShareToken(): string {
  return `s_${randomBytes(18).toString("base64url")}`;
}

/**
 * Generates an unpredictable record ID using CSPRNG bytes.
 */
export function generateShareId(): string {
  return `sh_${randomBytes(12).toString("hex")}`;
}

/**
 * Hashes a share password with scrypt and a random per-share 16-byte salt.
 * Stored format: `scrypt:<saltHex>:<hashHex>`
 */
export function hashSharePassword(password: string): string {
  const normalized = password.trim();
  const salt = randomBytes(SALT_BYTES);
  const derived = scryptSync(normalized, salt, KEY_LEN, SCRYPT_OPTIONS);
  return `${SCRYPT_PREFIX}:${salt.toString("hex")}:${derived.toString("hex")}`;
}

/**
 * Constant-time equality helper for equally-encoded ASCII/UTF-8 digests.
 */
function safeEqualBuffers(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Verifies a candidate password against a stored share hash.
 * Supports:
 * 1. Modern `scrypt:<saltHex>:<hashHex>` hashes
 * 2. Legacy base64 hashes (flags `needsUpgrade: true` on match for seamless in-place upgrade)
 */
export function verifySharePassword(
  password: string,
  storedHash: string
): { valid: boolean; needsUpgrade: boolean } {
  const normalized = password.trim();
  if (!normalized || !storedHash) {
    return { valid: false, needsUpgrade: false };
  }

  if (storedHash.startsWith(`${SCRYPT_PREFIX}:`)) {
    const parts = storedHash.split(":");
    if (parts.length !== 3) {
      return { valid: false, needsUpgrade: false };
    }
    const [, saltHex, expectedHex] = parts;
    if (!saltHex || !expectedHex) {
      return { valid: false, needsUpgrade: false };
    }

    try {
      const salt = Buffer.from(saltHex, "hex");
      const expected = Buffer.from(expectedHex, "hex");
      if (salt.length === 0 || expected.length === 0) {
        return { valid: false, needsUpgrade: false };
      }
      const derived = scryptSync(normalized, salt, expected.length, SCRYPT_OPTIONS);
      return { valid: safeEqualBuffers(derived, expected), needsUpgrade: false };
    } catch {
      return { valid: false, needsUpgrade: false };
    }
  }

  // Legacy base64 fallback verification (auto-upgraded on match by caller)
  const candidateLegacy = Buffer.from(Buffer.from(normalized, "utf8").toString("base64"), "utf8");
  const storedLegacy = Buffer.from(storedHash, "utf8");
  const valid = safeEqualBuffers(candidateLegacy, storedLegacy);
  return { valid, needsUpgrade: valid };
}
