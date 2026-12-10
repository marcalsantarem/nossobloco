import { NextRequest } from "next/server";
import { getDb } from "@/lib/database/client";
import { mapNoteRow, type NoteRow } from "@/lib/database/mappers";
import {
  handleApiError,
  jsonError,
  jsonOk,
  jsonRateLimited,
  parseJsonBody,
} from "@/lib/api/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { resolveSpaceByToken } from "@/lib/security/space-auth";
import { updateNoteSchema, uuidSchema } from "@/lib/validation/schemas";
import { extractPlainText } from "@/lib/validation/tiptap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string; noteId: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token, noteId } = await context.params;
    const validNoteId = uuidSchema.parse(noteId);
    const space = await resolveSpaceByToken(token);
    const sql = getDb();

    const rows = (await sql`
      SELECT id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
      FROM notes
      WHERE id = ${validNoteId}::uuid AND space_id = ${space.id}::uuid
      LIMIT 1
    `) as NoteRow[];

    if (!rows[0]) {
      return jsonError("Nota não encontrada.", 404);
    }

    return jsonOk({ note: mapNoteRow(rows[0]) });
  } catch (err) {
    return handleApiError(err, "GET /api/spaces/[token]/notes/[noteId]");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "update_note",
      maxRequests: 180,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token, noteId } = await context.params;
    const validNoteId = uuidSchema.parse(noteId);
    const space = await resolveSpaceByToken(token);

    const body = await parseJsonBody(request);
    const parsed = updateNoteSchema.parse(body);

    const sql = getDb();

    const currentRows = (await sql`
      SELECT id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
      FROM notes
      WHERE id = ${validNoteId}::uuid AND space_id = ${space.id}::uuid
      LIMIT 1
    `) as NoteRow[];

    const currentRow = currentRows[0];
    if (!currentRow) {
      return jsonError("Nota não encontrada ou já excluída.", 404);
    }

    const currentNote = mapNoteRow(currentRow);

    if (currentNote.revision !== parsed.expectedRevision) {
      return jsonOk(
        {
          error: "CONFLICT",
          message:
            "Esta nota foi atualizada em outro dispositivo enquanto você editava.",
          remoteNote: currentNote,
        },
        409,
      );
    }

    const nextFolderId =
      parsed.folderId !== undefined ? parsed.folderId : currentNote.folderId;

    if (nextFolderId) {
      const folderCheck = (await sql`
        SELECT id FROM folders
        WHERE id = ${nextFolderId}::uuid AND space_id = ${space.id}::uuid
        LIMIT 1
      `) as Array<{ id: string }>;

      if (folderCheck.length === 0) {
        return jsonError("Pasta de destino não encontrada neste espaço.", 400);
      }
    }

    const nextTitle =
      parsed.title !== undefined ? parsed.title : currentNote.title;
    const nextContent =
      parsed.content !== undefined ? parsed.content : currentNote.content;
    const nextContentText =
      parsed.content !== undefined
        ? extractPlainText(nextContent)
        : currentNote.contentText;
    const nextPinned =
      parsed.pinned !== undefined ? parsed.pinned : currentNote.pinned;

    // Atomic optimistic concurrency guard in the WHERE clause
    const updatedRows = (await sql`
      UPDATE notes
      SET
        title = ${nextTitle},
        content = ${JSON.stringify(nextContent)}::jsonb,
        content_text = ${nextContentText},
        folder_id = ${nextFolderId}::uuid,
        pinned = ${nextPinned},
        revision = revision + 1,
        updated_at = NOW()
      WHERE
        id = ${validNoteId}::uuid
        AND space_id = ${space.id}::uuid
        AND revision = ${parsed.expectedRevision}
      RETURNING id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
    `) as NoteRow[];

    if (!updatedRows[0]) {
      // Another concurrent write committed between our read and update
      const latestRows = (await sql`
        SELECT id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
        FROM notes
        WHERE id = ${validNoteId}::uuid AND space_id = ${space.id}::uuid
        LIMIT 1
      `) as NoteRow[];

      if (!latestRows[0]) {
        return jsonError("Nota não encontrada ou já excluída.", 404);
      }

      return jsonOk(
        {
          error: "CONFLICT",
          message:
            "Esta nota foi atualizada em outro dispositivo enquanto você editava.",
          remoteNote: mapNoteRow(latestRows[0]),
        },
        409,
      );
    }

    return jsonOk({ note: mapNoteRow(updatedRows[0]) });
  } catch (err) {
    return handleApiError(err, "PATCH /api/spaces/[token]/notes/[noteId]");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "delete_note",
      maxRequests: 60,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token, noteId } = await context.params;
    const validNoteId = uuidSchema.parse(noteId);
    const space = await resolveSpaceByToken(token);

    const sql = getDb();
    const deleted = (await sql`
      DELETE FROM notes
      WHERE id = ${validNoteId}::uuid AND space_id = ${space.id}::uuid
      RETURNING id
    `) as Array<{ id: string }>;

    if (deleted.length === 0) {
      return jsonError("Nota não encontrada.", 404);
    }

    await sql`
      UPDATE shared_spaces
      SET updated_at = NOW()
      WHERE id = ${space.id}::uuid
    `;

    return jsonOk({ deletedId: validNoteId });
  } catch (err) {
    return handleApiError(err, "DELETE /api/spaces/[token]/notes/[noteId]");
  }
}
