"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  Lock,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useTheme } from "@/hooks/use-theme";
import { createSpace } from "@/lib/synchronization/api-client";

export function CreateSpaceCard() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [name, setName] = useState("Nosso Bloco");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
      // Fallback: ignore if clipboard is unavailable
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-app)]">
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
        <div className="w-full max-w-md">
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
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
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
                <span>Espaço criado</span>
              </div>

              <h1 className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Guarde o link privado de vocês
              </h1>

              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Copie e salve este link agora. Por segurança, o servidor não
                armazena o link original e não poderá recuperá-lo depois.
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
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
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
