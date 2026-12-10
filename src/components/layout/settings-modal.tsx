"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Moon,
  RefreshCcw,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { SharedSpace } from "@/types";
import type { ThemeMode } from "@/hooks/use-theme";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  space: SharedSpace;
  token: string;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  onRenameSpace: (name: string) => Promise<void>;
  onRotateLink: () => Promise<string>;
}

export function SettingsModal({
  open,
  onClose,
  space,
  token,
  theme,
  onSetTheme,
  onRenameSpace,
  onRotateLink,
}: SettingsModalProps) {
  const [spaceName, setSpaceName] = useState(space.name);
  const [savingName, setSavingName] = useState(false);
  const [savedNameFeedback, setSavedNameFeedback] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/s/${token}`
      : `/s/${token}`;

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = spaceName.trim();
    if (!trimmed || trimmed === space.name) return;

    setSavingName(true);
    setError(null);
    try {
      await onRenameSpace(trimmed);
      setSavedNameFeedback(true);
      setTimeout(() => setSavedNameFeedback(false), 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao renomear espaço.",
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handleConfirmRotate() {
    setRotating(true);
    setError(null);
    try {
      const newToken = await onRotateLink();
      if (typeof window !== "undefined") {
        const nextUrl = `${window.location.origin}/s/${newToken}`;
        await navigator.clipboard.writeText(nextUrl).catch(() => {});
      }
      setConfirmRotateOpen(false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao gerar novo link.",
      );
      setConfirmRotateOpen(false);
    } finally {
      setRotating(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Configurações do espaço"
        description="Personalize a aparência e gerencie o link privado compartilhado."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-5">
          {/* Space Name */}
          <form onSubmit={handleSaveName} className="space-y-2">
            <label
              htmlFor="settings-space-name"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
            >
              Nome do espaço
            </label>
            <div className="flex gap-2">
              <input
                id="settings-space-name"
                type="text"
                value={spaceName}
                onChange={(e) => setSpaceName(e.target.value)}
                maxLength={120}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={savingName || !spaceName.trim() || spaceName.trim() === space.name}
                className="rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)] transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-50"
              >
                {savedNameFeedback ? "Salvo" : savingName ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </form>

          {/* Theme */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Aparência neste dispositivo
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetTheme("light")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                  theme === "light"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>Tema claro</span>
              </button>
              <button
                type="button"
                onClick={() => onSetTheme("dark")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                  theme === "dark"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>Tema escuro</span>
              </button>
            </div>
          </div>

          {/* Share Link */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Link privado de acesso
            </span>
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
              <p className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--text-secondary)]">
                {shareUrl}
              </p>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
              <span>
                Qualquer pessoa com este link pode ler e modificar todas as
                notas deste espaço. Não compartilhe publicamente.
              </span>
            </div>
          </div>

          {/* Link Rotation */}
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Rotacionar link privado
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Gera uma nova chave de acesso e revoga imediatamente o link
                  atual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmRotateOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--danger)] transition-opacity hover:opacity-90"
              >
                <RefreshCcw className="h-3.5 w-3.5" />
                <span>Gerar novo</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
              {error}
            </p>
          )}

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <Link
              href="/"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Ver espaços salvos neste navegador ou criar outro</span>
            </Link>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmRotateOpen}
        onClose={() => setConfirmRotateOpen(false)}
        onConfirm={handleConfirmRotate}
        title="Revogar link atual e gerar novo?"
        description="O link antigo deixará de funcionar imediatamente em todos os dispositivos. Você precisará enviar o novo link para a outra pessoa."
        confirmLabel="Sim, gerar novo link"
        danger
        loading={rotating}
      />
    </>
  );
}
