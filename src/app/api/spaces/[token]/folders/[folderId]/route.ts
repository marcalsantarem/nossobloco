import { NextRequest } from "next/server";
import { getDb } from "@/lib/database/client";
import { mapFolderRow, type FolderRow } from "@/lib/database/mappers";
import {
  handleApiError,
  jsonError,
  jsonOk,
  jsonRateLimited,
  parseJsonBody,
} from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { resolveSpaceByToken } from "@/lib/security/space-auth";
import { updateFolderSchema, uuidSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string; folderId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "update_folder",
      maxRequests: 60,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token, folderId } = await context.params;
    const validFolderId = uuidSchema.parse(folderId);
    const space = await resolveSpaceByToken(token);

    const body = await parseJsonBody(request);
    const parsed = updateFolderSchema.parse(body);

    const sql = getDb();
    const existingRows = (await sql`
      SELECT id, space_id, name, position, created_at, updated_at
      FROM folders
      WHERE id = ${validFolderId}::uuid AND space_id = ${space.id}::uuid
      LIMIT 1
    `) as FolderRow[];

    const existing = existingRows[0];
    if (!existing) {
      return jsonError("Pasta não encontrada.", 404);
    }

    const nextName = parsed.name ?? existing.name;
    const nextPosition = parsed.position ?? existing.position;

    const updatedRows = (await sql`
      UPDATE folders
      SET name = ${nextName}, position = ${nextPosition}, updated_at = NOW()
      WHERE id = ${validFolderId}::uuid AND space_id = ${space.id}::uuid
      RETURNING id, space_id, name, position, created_at, updated_at
    `) as FolderRow[];

    return jsonOk({ folder: mapFolderRow(updatedRows[0]) });
  } catch (err) {
    return handleApiError(err, "PATCH /api/spaces/[token]/folders/[folderId]");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "delete_folder",
      maxRequests: 30,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token, folderId } = await context.params;
    const validFolderId = uuidSchema.parse(folderId);
    const space = await resolveSpaceByToken(token);

    const sql = getDb();
    // ON DELETE SET NULL preserves all notes, moving them to unfiled (folder_id = NULL)
    const deleted = (await sql`
      DELETE FROM folders
      WHERE id = ${validFolderId}::uuid AND space_id = ${space.id}::uuid
      RETURNING id
    `) as Array<{ id: string }>;

    if (deleted.length === 0) {
      return jsonError("Pasta não encontrada.", 404);
    }

    await sql`
      UPDATE shared_spaces
      SET updated_at = NOW()
      WHERE id = ${space.id}::uuid
    `;

    return jsonOk({ deletedId: validFolderId });
  } catch (err) {
    return handleApiError(err, "DELETE /api/spaces/[token]/folders/[folderId]");
  }
}
