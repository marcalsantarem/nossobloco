import { describe, expect, it } from "vitest";
import {
  generateSpaceToken,
  hashClientIdentifier,
  hashToken,
  isValidTokenFormat,
} from "@/lib/security/tokens";

describe("security/tokens", () => {
  it("generates URL-safe 256-bit tokens (43 base64url chars) with high uniqueness", () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const token = generateSpaceToken();
      expect(token).toHaveLength(43);
      expect(isValidTokenFormat(token)).toBe(true);
      tokens.add(token);
    }
    expect(tokens.size).toBe(100);
  });

  it("hashes tokens deterministically with SHA-256 (64 hex chars) without exposing raw token", () => {
    const token = generateSpaceToken();
    const h1 = hashToken(token);
    const h2 = hashToken(token);

    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toContain(token);
  });

  it("rejects invalid or malicious token formats", () => {
    expect(isValidTokenFormat("")).toBe(false);
    expect(isValidTokenFormat("short")).toBe(false);
    expect(isValidTokenFormat("../etc/passwd".repeat(4))).toBe(false);
    expect(isValidTokenFormat("' OR 1=1 --".repeat(4))).toBe(false);
    expect(isValidTokenFormat("a".repeat(129))).toBe(false);
  });

  it("anonymizes client identifiers consistently", () => {
    const a = hashClientIdentifier("203.0.113.42");
    const b = hashClientIdentifier("203.0.113.42");
    const c = hashClientIdentifier("198.51.100.7");

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(32);
    expect(a).not.toContain("203.0.113.42");
  });
});
