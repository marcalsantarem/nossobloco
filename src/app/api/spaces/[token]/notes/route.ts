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
import { createNoteSchema } from "@/lib/validation/schemas";
import { EMPTY_TIPTAP_DOC, extractPlainText } from "@/lib/validation/tiptap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);
    const sql = getDb();

    const q = request.nextUrl.searchParams.get("q")?.trim();

    let rows: NoteRow[];
    if (q && q.length > 0) {
      const pattern = `%${q}%`;
      rows = (await sql`
        SELECT id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
        FROM notes
        WHERE space_id = ${space.id}::uuid
          AND (title ILIKE ${pattern} OR content_text ILIKE ${pattern})
        ORDER BY pinned DESC, updated_at DESC
      `) as NoteRow[];
    } else {
      rows = (await sql`
        SELECT id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
        FROM notes
        WHERE space_id = ${space.id}::uuid
        ORDER BY pinned DESC, updated_at DESC
      `) as NoteRow[];
    }

    return jsonOk({ notes: rows.map(mapNoteRow) });
  } catch (err) {
    return handleApiError(err, "GET /api/spaces/[token]/notes");
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "create_note",
      maxRequests: 60,
      windowSeconds: 60,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const { token } = await context.params;
    const space = await resolveSpaceByToken(token);
    const body = await parseJsonBody(request);
    const parsed = createNoteSchema.parse(body ?? {});

    const sql = getDb();

    if (parsed.folderId) {
      const folderCheck = (await sql`
        SELECT id FROM folders
        WHERE id = ${parsed.folderId}::uuid AND space_id = ${space.id}::uuid
        LIMIT 1
      `) as Array<{ id: string }>;

      if (folderCheck.length === 0) {
        return jsonError("Pasta de destino não encontrada neste espaço.", 400);
      }
    }

    const content = parsed.content ?? EMPTY_TIPTAP_DOC;
    const contentText = extractPlainText(content);

    const rows = (await sql`
      INSERT INTO notes (space_id, folder_id, title, content, content_text, pinned)
      VALUES (
        ${space.id}::uuid,
        ${parsed.folderId}::uuid,
        ${parsed.title},
        ${JSON.stringify(content)}::jsonb,
        ${contentText},
        ${parsed.pinned}
      )
      RETURNING id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
    `) as NoteRow[];

    return jsonOk({ note: mapNoteRow(rows[0]) }, 201);
  } catch (err) {
    return handleApiError(err, "POST /api/spaces/[token]/notes");
  }
}
