import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let cachedSql: NeonQueryFunction<false, false> | null = null;

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

/**
 * Returns a memoized Neon serverless SQL tagged-template client.
 * Never call this from client components.
 */
export function getDb(): NeonQueryFunction<false, false> {
  if (cachedSql) return cachedSql;

  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    throw new DatabaseConfigError(
      "DATABASE_URL não configurada no ambiente do servidor.",
    );
  }

  cachedSql = neon(url);
  return cachedSql;
}
