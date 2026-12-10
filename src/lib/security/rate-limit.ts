import { getDb } from "@/lib/database/client";
import { hashClientIdentifier } from "@/lib/security/tokens";

export interface RateLimitConfig {
  bucket: string;
  maxRequests: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIpFromHeaders(headers: Headers): string {
  const netlifyIp = headers.get("x-nf-client-connection-ip");
  if (netlifyIp) return netlifyIp.trim();

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  return "unknown";
}

/**
 * Serverless-safe fixed-window rate limiter backed by Neon PostgreSQL.
 * Uses hashed client IP + bucket name, never storing raw tokens or IPs.
 */
export async function checkRateLimit(
  headers: Headers,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const sql = getDb();
  const ipHash = hashClientIdentifier(getClientIpFromHeaders(headers));
  const bucketKey = `${config.bucket}:${ipHash}`;

  const nowMs = Date.now();
  const windowMs = config.windowSeconds * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const windowStartIso = new Date(windowStartMs).toISOString();
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((windowStartMs + windowMs - nowMs) / 1000),
  );

  const rows = (await sql`
    INSERT INTO rate_limits (bucket_key, window_start, request_count)
    VALUES (${bucketKey}, ${windowStartIso}::timestamptz, 1)
    ON CONFLICT (bucket_key, window_start)
    DO UPDATE SET request_count = rate_limits.request_count + 1
    RETURNING request_count
  `) as Array<{ request_count: number }>;

  const count = Number(rows[0]?.request_count ?? 1);

  // Opportunistic lightweight cleanup of expired buckets (~2% of calls)
  if (Math.random() < 0.02) {
    const cutoffIso = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
    void sql`DELETE FROM rate_limits WHERE window_start < ${cutoffIso}::timestamptz`.catch(
      () => {},
    );
  }

  return {
    allowed: count <= config.maxRequests,
    remaining: Math.max(0, config.maxRequests - count),
    retryAfterSeconds,
  };
}
