"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Lock,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useTheme } from "@/hooks/use-theme";
import {
  getSavedSpaces,
  getServerSavedSpaces,
  removeSavedSpace,
  subscribeSavedSpaces,
  upsertSavedSpace,
} from "@/lib/storage/saved-spaces";
import { createSpace } from "@/lib/synchronization/api-client";
import { formatNoteDate } from "@/lib/utils/format";

export function CreateSpaceCard() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const savedSpaces = useSyncExternalStore(
    subscribeSavedSpaces,
    getSavedSpaces,
    getServerSavedSpaces,
  );

  const [name, setName] = useState("Nosso Bloco");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedSavedToken, setCopiedSavedToken] = useState<string | null>(null);

  const shareUrl =
    createdToken && typeof window !== "undefined"
      ? `${window.location.origin}/s/${createdToken}`
      : createdToken
        ? `/s/${createdToken}`
        : "";

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await createSpace(name);
      upsertSavedSpace({
        id: result.space.id,
        token: result.token,
        name: result.space.name,
      });
      setCreatedToken(result.token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível criar o espaço agora.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore if clipboard is unavailable
    }
  }

  async function handleCopySaved(token: string) {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/s/${token}`);
      setCopiedSavedToken(token);
      setTimeout(() => {
        setCopiedSavedToken((prev) => (prev === token ? null : prev));
      }, 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="editorial-backdrop flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <BrandLogo />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-3.5 w-3.5" />
              <span>Claro</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" />
              <span>Escuro</span>
            </>
          )}
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-14 pt-4">
        <div className="w-full max-w-md space-y-4">
          {/* Saved spaces in this browser */}
          {!createdToken && savedSpaces.length > 0 && (
            <section
              aria-label="Espaços salvos neste navegador"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-[var(--accent)]" />
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Seus espaços neste navegador
                  </h2>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {savedSpaces.length}
                </span>
              </div>

              <ul className="mt-3 space-y-2">
                {savedSpaces.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2.5 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <Link
                      href={`/s/${item.token}`}
                      className="min-w-0 flex-1"
                    >
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Último acesso: {formatNoteDate(item.lastVisitedAt)}
                      </p>
                    </Link>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleCopySaved(item.token)}
                        title="Copiar link privado"
                        aria-label={`Copiar link de ${item.name}`}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                      >
                        {copiedSavedToken === item.token ? (
                          <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => removeSavedSpace(item.token)}
                        title="Esquecer neste navegador (não exclui o espaço)"
                        aria-label={`Esquecer ${item.name} neste navegador`}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <Link
                        href={`/s/${item.token}`}
                        className="ml-1 inline-flex items-center gap-1 rounded-lg bg-[var(--btn-primary-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--btn-primary-text)] transition-colors hover:bg-[var(--btn-primary-hover)]"
                      >
                        <span>Abrir</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>

              <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                Os links ficam salvos apenas localmente neste navegador para
                facilitar o retorno.
              </p>
            </section>
          )}

          {/* Create / Created Card */}
          {!createdToken ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
                <Lock className="h-3.5 w-3.5" />
                <span>Espaço privado por link</span>
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Um bloco de notas só de vocês dois.
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Sem cadastro, sem senha e sem distrações. Crie um espaço,
                envie o link privado para a outra pessoa e escrevam juntos em
                qualquer dispositivo.
              </p>

              <form onSubmit={handleCreate} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="space-name"
                    className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
                  >
                    Nome do espaço
                  </label>
                  <input
                    id="space-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={120}
                    placeholder="Nosso Bloco"
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs text-[var(--danger)]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-3 text-sm font-semibold text-[var(--btn-primary-text)] shadow-xs transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  <span>
                    {loading
                      ? "Gerando link privado..."
                      : "Criar espaço compartilhado"}
                  </span>
                </button>
              </form>

              <p className="mt-5 text-xs leading-relaxed text-[var(--text-muted)]">
                O link gerado funciona como chave criptográfica de acesso. Quem
                possuir o link poderá visualizar e editar as anotações.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
                <Check className="h-3.5 w-3.5" />
                <span>Espaço criado e salvo neste navegador</span>
              </div>

              <h1 className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Guarde o link privado de vocês
              </h1>

              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Salvamos este atalho no seu navegador, mas copie e guarde o link
                para enviar à outra pessoa ou abrir em outros dispositivos.
              </p>

              <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
                <p className="break-all font-mono text-xs text-[var(--text-primary)]">
                  {shareUrl}
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[var(--accent)]" />
                      <span>Link copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copiar link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => router.push(`/s/${createdToken}`)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)] shadow-xs transition-colors hover:bg-[var(--btn-primary-hover)]"
                >
                  <span>Abrir espaço</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>
                  Qualquer pessoa com acesso a este endereço poderá ler e
                  modificar as notas. Você poderá rotacionar o link depois em
                  Configurações.
                </span>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
