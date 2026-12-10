import { NextRequest } from "next/server";
import { getDb } from "@/lib/database/client";
import { mapFolderRow, type FolderRow } from "@/lib/database/mappers";
import {
  handleApiError,
  jsonOk,
  jsonRateLimited,
  parseJsonBody,
} from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { resolveSpaceByToken } from "@/lib/security/space-auth";
import { createFolderSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);
    const sql = getDb();

    const rows = (await sql`
      SELECT id, space_id, name, position, created_at, updated_at
      FROM folders
      WHERE space_id = ${space.id}::uuid
      ORDER BY position ASC, created_at ASC
    `) as FolderRow[];

    return jsonOk({ folders: rows.map(mapFolderRow) });
  } catch (err) {
    return handleApiError(err, "GET /api/spaces/[token]/folders");
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "create_folder",
      maxRequests: 40,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);
    const body = await parseJsonBody(request);
    const parsed = createFolderSchema.parse(body);

    const sql = getDb();
    const posRows = (await sql`
      SELECT COALESCE(MAX(position), -1) + 1 AS next_position
      FROM folders
      WHERE space_id = ${space.id}::uuid
    `) as Array<{ next_position: number }>;

    const nextPosition = Number(posRows[0]?.next_position ?? 0);

    const rows = (await sql`
      INSERT INTO folders (space_id, name, position)
      VALUES (${space.id}::uuid, ${parsed.name}, ${nextPosition})
      RETURNING id, space_id, name, position, created_at, updated_at
    `) as FolderRow[];

    return jsonOk({ folder: mapFolderRow(rows[0]) }, 201);
  } catch (err) {
    return handleApiError(err, "POST /api/spaces/[token]/folders");
  }
}
