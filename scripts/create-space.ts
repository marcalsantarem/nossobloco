import { getDb } from "../src/lib/database/client";
import { generateSpaceToken, hashToken } from "../src/lib/security/tokens";

async function main() {
  const customName = process.argv.slice(2).join(" ").trim();
  const spaceName = customName || "Nosso Bloco";

  if (spaceName.length > 120) {
    console.error("Erro: o nome do espaço deve ter no máximo 120 caracteres.");
    process.exit(1);
  }

  const sql = getDb();
  const token = generateSpaceToken();
  const tokenHash = hashToken(token);

  const rows = (await sql`
    INSERT INTO shared_spaces (name, token_hash)
    VALUES (${spaceName}, ${tokenHash})
    RETURNING id, name, created_at
  `) as Array<{ id: string; name: string; created_at: string }>;

  const space = rows[0];
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );

  console.log("\nEspaço compartilhado criado com sucesso!");
  console.log(`Nome: ${space.name}`);
  console.log(`ID:   ${space.id}`);
  console.log(`\nLink privado (guarde em local seguro — exibido apenas uma vez):`);
  console.log(`${baseUrl}/s/${token}\n`);
}

main().catch((err) => {
  console.error("Falha ao criar espaço:", err instanceof Error ? err.message : err);
  process.exit(1);
});
