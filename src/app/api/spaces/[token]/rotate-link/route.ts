import { NextRequest } from "next/server";
import { getDb } from "@/lib/database/client";
import { mapSpaceRow, type SpaceRow } from "@/lib/database/mappers";
import { handleApiError, jsonOk, jsonRateLimited } from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { resolveSpaceByToken } from "@/lib/security/space-auth";
import { generateSpaceToken, hashToken } from "@/lib/security/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

/**
 * Rotates the space access token, immediately revoking the previous private link.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "rotate_link",
      maxRequests: 5,
      windowSeconds: 3600,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);

    const newToken = generateSpaceToken();
    const newTokenHash = hashToken(newToken);

    const sql = getDb();
    const rows = (await sql`
      UPDATE shared_spaces
      SET
        token_hash = ${newTokenHash},
        token_version = token_version + 1,
        updated_at = NOW()
      WHERE id = ${space.id}::uuid
      RETURNING id, name, token_version, created_at, updated_at
    `) as SpaceRow[];

    return jsonOk({
      space: mapSpaceRow(rows[0]),
      token: newToken,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/spaces/[token]/rotate-link");
  }
}
