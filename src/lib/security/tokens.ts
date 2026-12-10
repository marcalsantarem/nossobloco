import crypto from "node:crypto";

const TOKEN_BYTES = 32; // 256 bits of cryptographic entropy
const TOKEN_REGEX = /^[A-Za-z0-9_-]{32,128}$/;

/**
 * Generates a cryptographically secure URL-safe private token (256-bit entropy).
 * Never store or log the returned raw token on the server.
 */
export function generateSpaceToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
}

/**
 * Computes a deterministic SHA-256 hex digest of a space token for DB storage/lookup.
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Validates that a token string has a safe length and URL-safe character set.
 */
export function isValidTokenFormat(token: string): boolean {
  return TOKEN_REGEX.test(token);
}

/**
 * Hashes a client identifier (e.g., IP address) for privacy-preserving rate limiting.
 */
export function hashClientIdentifier(identifier: string): string {
  return crypto
    .createHash("sha256")
    .update(identifier, "utf8")
    .digest("hex")
    .slice(0, 32);
}
