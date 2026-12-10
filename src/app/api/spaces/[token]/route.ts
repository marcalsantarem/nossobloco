import { NextRequest } from "next/server";
import { getDb } from "@/lib/database/client";
import { mapSpaceRow, type SpaceRow } from "@/lib/database/mappers";
import {
  handleApiError,
  jsonOk,
  jsonRateLimited,
  parseJsonBody,
} from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { resolveSpaceByToken } from "@/lib/security/space-auth";
import { updateSpaceSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);
    return jsonOk({ space });
  } catch (err) {
    return handleApiError(err, "GET /api/spaces/[token]");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "update_space",
      maxRequests: 30,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);

    const body = await parseJsonBody(request);
    const parsed = updateSpaceSchema.parse(body);

    const sql = getDb();
    const rows = (await sql`
      UPDATE shared_spaces
      SET name = ${parsed.name}, updated_at = NOW()
      WHERE id = ${space.id}::uuid
      RETURNING id, name, token_version, created_at, updated_at
    `) as SpaceRow[];

    return jsonOk({ space: mapSpaceRow(rows[0]) });
  } catch (err) {
    return handleApiError(err, "PATCH /api/spaces/[token]");
  }
}
