import Link from "next/link";
import { AlertTriangle, Lock } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { RemoveInvalidSavedSpace } from "@/components/layout/remove-invalid-space";
import { BrandLogo } from "@/components/ui/brand-logo";
import { DatabaseConfigError, getDb } from "@/lib/database/client";
import {
  mapFolderRow,
  mapNoteRow,
  type FolderRow,
  type NoteRow,
} from "@/lib/database/mappers";
import {
  resolveSpaceByToken,
  SpaceAccessError,
} from "@/lib/security/space-auth";

export const dynamic = "force-dynamic";

interface SpacePageProps {
  params: Promise<{ token: string }>;
}

export default async function SpacePage({ params }: SpacePageProps) {
  const { token } = await params;

  let loadedData: {
    space: Awaited<ReturnType<typeof resolveSpaceByToken>>;
    folders: ReturnType<typeof mapFolderRow>[];
    notes: ReturnType<typeof mapNoteRow>[];
    serverTime: string;
  } | null = null;
  let loadError: unknown = null;

  try {
    const space = await resolveSpaceByToken(token);
    const sql = getDb();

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

    loadedData = {
      space,
      folders: folderRows.map(mapFolderRow),
      notes: noteRows.map(mapNoteRow),
      serverTime: new Date().toISOString(),
    };
  } catch (err) {
    loadError = err;
  }

  if (loadedData) {
    return (
      <WorkspaceShell
        token={token}
        initialSpace={loadedData.space}
        initialFolders={loadedData.folders}
        initialNotes={loadedData.notes}
        initialServerTime={loadedData.serverTime}
      />
    );
  }

  const isInvalidLink = loadError instanceof SpaceAccessError;
  const isDbMissing = loadError instanceof DatabaseConfigError;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-app)]">
      {isInvalidLink && <RemoveInvalidSavedSpace token={token} />}
      <header className="px-6 py-5 sm:px-10">
        <Link href="/">
          <BrandLogo />
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-14">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            {isInvalidLink ? (
              <Lock className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>

          <h1 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
            {isInvalidLink
              ? "Link inválido ou expirado"
              : isDbMissing
                ? "Banco de dados não configurado"
                : "Não foi possível abrir este espaço"}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {isInvalidLink
              ? "Verifique se o endereço foi copiado por completo ou se um novo link foi gerado recentemente."
              : isDbMissing
                ? "Configure a variável DATABASE_URL do Neon PostgreSQL no ambiente para acessar seus espaços."
                : "Ocorreu uma falha temporária de conexão com o servidor. Tente recarregar em alguns instantes."}
          </p>

          <div className="mt-6 flex justify-center">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              Voltar ao início
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
