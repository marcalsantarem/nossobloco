"use client";

import React from "react";
import { AlertTriangle, CopyPlus, Download, Upload } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { formatFullDateTime } from "@/lib/utils/format";
import { extractPlainText } from "@/lib/validation/tiptap";
import type { Note, TipTapDoc } from "@/types";

export interface ConflictState {
  noteId: string;
  localTitle: string;
  localContent: TipTapDoc;
  localFolderId: string | null;
  localPinned: boolean;
  remoteNote: Note;
}

interface ConflictModalProps {
  conflict: ConflictState | null;
  resolving: boolean;
  onAcceptRemote: () => void;
  onForceLocal: () => void;
  onSaveLocalAsCopy: () => void;
}

export function ConflictModal({
  conflict,
  resolving,
  onAcceptRemote,
  onForceLocal,
  onSaveLocalAsCopy,
}: ConflictModalProps) {
  if (!conflict) return null;

  const localText = extractPlainText(conflict.localContent);
  const remoteText =
    conflict.remoteNote.contentText ||
    extractPlainText(conflict.remoteNote.content);

  return (
    <Modal
      open={Boolean(conflict)}
      onClose={onAcceptRemote}
      title="Conflito de edição detectado"
      description="Esta nota foi modificada no outro dispositivo enquanto você escrevia. Escolha como deseja preservar as alterações."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] p-3 text-xs text-[var(--text-primary)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>
            Nenhuma alteração foi sobrescrita automaticamente. Compare as duas
            versões abaixo ou salve sua versão como uma nova nota.
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {/* Local Version */}
          <div className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                Sua versão local
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Agora
              </span>
            </div>
            <p className="mt-2 truncate text-sm font-semibold text-[var(--text-primary)]">
              {conflict.localTitle.trim() || "Sem título"}
            </p>
            <div className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-[var(--bg-surface)] p-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {localText || "(Sem texto)"}
            </div>
          </div>

          {/* Remote Version */}
          <div className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Versão remota (outro dispositivo)
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Rev. {conflict.remoteNote.revision}
              </span>
            </div>
            <p className="mt-2 truncate text-sm font-semibold text-[var(--text-primary)]">
              {conflict.remoteNote.title.trim() || "Sem título"}
            </p>
            <p className="text-[10px] text-[var(--text-muted)]">
              Atualizada em {formatFullDateTime(conflict.remoteNote.updatedAt)}
            </p>
            <div className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-[var(--bg-surface)] p-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {remoteText || "(Sem texto)"}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={resolving}
            onClick={onAcceptRemote}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Carregar remota</span>
          </button>

          <button
            type="button"
            disabled={resolving}
            onClick={onForceLocal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Sobrescrever com a minha</span>
          </button>

          <button
            type="button"
            disabled={resolving}
            onClick={onSaveLocalAsCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--btn-primary-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--btn-primary-text)] transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-50"
          >
            <CopyPlus className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Salvar minha como cópia</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
