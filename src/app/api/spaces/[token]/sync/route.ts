import { NextRequest } from "next/server";
import { getDb } from "@/lib/database/client";
import {
  mapFolderRow,
  mapNoteRow,
  type FolderRow,
  type NoteRow,
} from "@/lib/database/mappers";
import { handleApiError, jsonOk } from "@/lib/api/http";
import { resolveSpaceByToken } from "@/lib/security/space-auth";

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

    const searchParams = request.nextUrl.searchParams;
    const sinceParam = searchParams.get("since");
    const noteCountParam = searchParams.get("noteCount");
    const folderCountParam = searchParams.get("folderCount");

    if (sinceParam) {
      const sinceDate = new Date(sinceParam);
      if (!Number.isNaN(sinceDate.getTime())) {
        const metaRows = (await sql`
          SELECT
            GREATEST(
              ${space.updatedAt}::timestamptz,
              COALESCE((SELECT MAX(updated_at) FROM folders WHERE space_id = ${space.id}::uuid), '1970-01-01'::timestamptz),
              COALESCE((SELECT MAX(updated_at) FROM notes WHERE space_id = ${space.id}::uuid), '1970-01-01'::timestamptz)
            ) AS latest_change,
            (SELECT COUNT(*)::int FROM folders WHERE space_id = ${space.id}::uuid) AS folder_count,
            (SELECT COUNT(*)::int FROM notes WHERE space_id = ${space.id}::uuid) AS note_count
        `) as Array<{
          latest_change: string | Date;
          folder_count: number;
          note_count: number;
        }>;

        const meta = metaRows[0];
        const latestMs = new Date(meta.latest_change).getTime();
        const sinceMs = sinceDate.getTime();
        const countsMatch =
          noteCountParam !== null &&
          folderCountParam !== null &&
          Number(noteCountParam) === Number(meta.note_count) &&
          Number(folderCountParam) === Number(meta.folder_count);

        if (latestMs <= sinceMs && countsMatch) {
          return jsonOk({
            hasChanges: false,
            serverTime: new Date().toISOString(),
          });
        }
      }
    }

    const [folderRows, noteRows] = (await Promise.all([
      sql`
        SELECT id, space_id, name, position, created_at, updated_at
        FROM folders
        WHERE space_id = ${space.id}::uuid
        ORDER BY position ASC, created_at ASC
      `,
      sql`
        SELECT id, space_id, folder_id, title, content, content_text, pinned, revision, created_at, updated_at
        FROM notes
        WHERE space_id = ${space.id}::uuid
        ORDER BY pinned DESC, updated_at DESC
      `,
    ])) as [FolderRow[], NoteRow[]];

    return jsonOk({
      hasChanges: true,
      space,
      folders: folderRows.map(mapFolderRow),
      notes: noteRows.map(mapNoteRow),
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return handleApiError(err, "GET /api/spaces/[token]/sync");
  }
}
