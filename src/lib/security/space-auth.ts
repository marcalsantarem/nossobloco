import { getDb } from "@/lib/database/client";
import { mapSpaceRow, type SpaceRow } from "@/lib/database/mappers";
import { hashToken, isValidTokenFormat } from "@/lib/security/tokens";
import type { SharedSpace } from "@/types";

export class SpaceAccessError extends Error {
  public readonly status: number;

  constructor(message: string, status = 404) {
    super(message);
    this.name = "SpaceAccessError";
    this.status = status;
  }
}

/**
 * Resolves a shared space strictly on the server using the SHA-256 hash of the token.
 * Never logs the raw token.
 */
export async function resolveSpaceByToken(token: string): Promise<SharedSpace> {
  if (!token || !isValidTokenFormat(token)) {
    throw new SpaceAccessError("Link de acesso inválido.", 404);
  }

  const sql = getDb();
  const tokenHash = hashToken(token);

  const rows = (await sql`
    SELECT id, name, token_version, created_at, updated_at
    FROM shared_spaces
    WHERE token_hash = ${tokenHash}
    LIMIT 1
  `) as SpaceRow[];

  const row = rows[0];
  if (!row) {
    throw new SpaceAccessError(
      "Espaço não encontrado ou link revogado.",
      404,
    );
  }

  return mapSpaceRow(row);
}
