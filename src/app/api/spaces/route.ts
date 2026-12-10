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
import { generateSpaceToken, hashToken } from "@/lib/security/tokens";
import { createSpaceSchema } from "@/lib/validation/schemas";
import { extractPlainText } from "@/lib/validation/tiptap";
import type { TipTapDoc } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WELCOME_DOC: TipTapDoc = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "Este é o espaço privado de vocês. Tudo o que for escrito aqui é salvo automaticamente e sincronizado entre os dispositivos.",
        },
      ],
    },
    {
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked: false },
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Compartilhe o link privado apenas com a outra pessoa",
                },
              ],
            },
          ],
        },
        {
          type: "taskItem",
          attrs: { checked: false },
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Crie pastas na barra lateral para organizar ideias e listas",
                },
              ],
            },
          ],
        },
        {
          type: "taskItem",
          attrs: { checked: false },
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Adicione à tela inicial do celular para abrir como aplicativo",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

export async function POST(request: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(request.headers, {
      bucket: "create_space",
      maxRequests: 10,
      windowSeconds: 3600,
    });

    if (!rateLimit.allowed) {
      return jsonRateLimited(rateLimit.retryAfterSeconds);
    }

    const rawBody = await parseJsonBody(request);
    const parsed = createSpaceSchema.parse(rawBody ?? {});

    const sql = getDb();
    const token = generateSpaceToken();
    const tokenHash = hashToken(token);

    const spaceRows = (await sql`
      INSERT INTO shared_spaces (name, token_hash)
      VALUES (${parsed.name}, ${tokenHash})
      RETURNING id, name, token_version, created_at, updated_at
    `) as SpaceRow[];

    const space = mapSpaceRow(spaceRows[0]);
    const welcomeText = extractPlainText(WELCOME_DOC);

    await sql`
      INSERT INTO notes (space_id, title, content, content_text, pinned)
      VALUES (
        ${space.id}::uuid,
        ${"Bem-vindos ao Nosso Bloco"},
        ${JSON.stringify(WELCOME_DOC)}::jsonb,
        ${welcomeText},
        TRUE
      )
    `;

    return jsonOk({ space, token }, 201);
  } catch (err) {
    return handleApiError(err, "POST /api/spaces");
  }
}
