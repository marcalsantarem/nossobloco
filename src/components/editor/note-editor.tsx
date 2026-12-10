"use client";

import React, { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Folder as FolderIcon,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Trash2,
  WifiOff,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { formatFullDateTime } from "@/lib/utils/format";
import type { Folder, Note, SaveStatus, TipTapDoc } from "@/types";

interface NoteEditorProps {
  note: Note | null;
  folders: Folder[];
  saveStatus: SaveStatus;
  onChangeDraft: (
    noteId: string,
    patch: { title?: string; content?: TipTapDoc },
  ) => void;
  onTogglePin: (note: Note) => Promise<void>;
  onMoveFolder: (note: Note, folderId: string | null) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onCreateNote: () => void;
  onBackMobile: () => void;
}

export function NoteEditor({
  note,
  folders,
  saveStatus,
  onChangeDraft,
  onTogglePin,
  onMoveFolder,
  onDeleteNote,
  onCreateNote,
  onBackMobile,
}: NoteEditorProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const activeNoteIdRef = useRef<string | null>(note?.id ?? null);
  const lastAppliedRevisionRef = useRef<string>(
    note ? `${note.id}:${note.revision}` : "",
  );
  const suppressEditorUpdateRef = useRef(false);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
        underline: false,
      }),
      Underline,
      Link.configure({
        openOnClick: true,
        autolink: true,
        HTMLAttributes: {
          rel: "noopener noreferrer nofollow",
          target: "_blank",
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Placeholder.configure({
        placeholder: "Comece a escrever suas ideias...",
      }),
    ],
    content: note?.content ?? { type: "doc", content: [{ type: "paragraph" }] },
    onUpdate: ({ editor: currentEditor }) => {
      if (suppressEditorUpdateRef.current) return;
      const currentNoteId = activeNoteIdRef.current;
      if (!currentNoteId) return;
      const json = currentEditor.getJSON() as TipTapDoc;
      onChangeDraft(currentNoteId, { content: json });
    },
  });

  // Sync external note switch or clean remote revision update into TipTap editor
  useEffect(() => {
    activeNoteIdRef.current = note?.id ?? null;

    if (!note) {
      lastAppliedRevisionRef.current = "";
      return;
    }

    const versionKey = `${note.id}:${note.revision}`;
    if (lastAppliedRevisionRef.current !== versionKey) {
      lastAppliedRevisionRef.current = versionKey;

      if (editor) {
        const currentJson = JSON.stringify(editor.getJSON());
        const incomingJson = JSON.stringify(note.content);
        if (currentJson !== incomingJson) {
          suppressEditorUpdateRef.current = true;
          editor.commands.setContent(note.content, { emitUpdate: false });
          suppressEditorUpdateRef.current = false;
        }
      }
    }
  }, [note, editor]);

  function handleTitleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (note) {
      onChangeDraft(note.id, { title: e.target.value });
    }
  }

  async function handleConfirmDelete() {
    if (!note) return;
    setDeleting(true);
    try {
      await onDeleteNote(note.id);
      setDeleteDialogOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (!note) {
    return (
      <main className="flex h-full flex-col items-center justify-center bg-[var(--bg-surface)] px-6 text-center">
        <div className="max-w-xs">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            Nenhuma nota selecionada
          </p>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            Escolha uma anotação na lista ou crie uma nova para começar a
            escrever.
          </p>
          <button
            type="button"
            onClick={onCreateNote}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--btn-primary-text)] shadow-xs transition-colors hover:bg-[var(--btn-primary-hover)]"
          >
            <Plus className="h-4 w-4 text-[var(--accent)]" />
            <span>Nova nota</span>
          </button>
        </div>
      </main>
    );
  }

  const saveIndicator = (() => {
    switch (saveStatus) {
      case "saving":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
            <span>Salvando...</span>
          </span>
        );
      case "saved":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--success)]">
            <Check className="h-3 w-3" />
            <span>Salvo</span>
          </span>
        );
      case "offline":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-xs font-medium text-[var(--danger)]">
            <WifiOff className="h-3 w-3" />
            <span>Sem conexão</span>
          </span>
        );
      case "conflict":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
            <AlertCircle className="h-3 w-3" />
            <span>Conflito</span>
          </span>
        );
      case "error":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-xs font-medium text-[var(--danger)]">
            <AlertCircle className="h-3 w-3" />
            <span>Erro ao salvar</span>
          </span>
        );
      default:
        return (
          <span className="text-xs text-[var(--text-muted)]">Salvo</span>
        );
    }
  })();

  return (
    <main className="flex h-full flex-col bg-[var(--bg-surface)]">
      {/* Top Action Header */}
      <header className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Voltar para lista de notas"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Notas</span>
          </button>

          {/* Folder Selector */}
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">
            <FolderIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <select
              aria-label="Pasta da nota"
              value={note.folderId ?? ""}
              onChange={(e) =>
                void onMoveFolder(note, e.target.value ? e.target.value : null)
              }
              className="max-w-[140px] cursor-pointer bg-transparent text-xs text-[var(--text-primary)] outline-none sm:max-w-[180px]"
            >
              <option value="">Sem pasta</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">{saveIndicator}</div>

          <button
            type="button"
            onClick={() => void onTogglePin(note)}
            title={note.pinned ? "Desafixar nota" : "Fixar nota"}
            aria-label={note.pinned ? "Desafixar nota" : "Fixar nota"}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              note.pinned
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            {note.pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDeleteDialogOpen(true)}
            title="Excluir nota"
            aria-label="Excluir nota"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Rich Text Toolbar */}
      <EditorToolbar editor={editor} />

      {/* Editor Body */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-10 sm:py-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-3 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>Atualizada em {formatFullDateTime(note.updatedAt)}</span>
            <div className="sm:hidden">{saveIndicator}</div>
          </div>

          <input
            ref={titleInputRef}
            type="text"
            value={note.title}
            onChange={handleTitleChange}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                editor?.commands.focus("start");
              }
            }}
            maxLength={200}
            placeholder="Título da nota"
            aria-label="Título da nota"
            className="w-full border-none bg-transparent text-2xl font-bold tracking-tight text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]/70 sm:text-3xl"
          />

          <div className="nosso-editor mt-4">
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Excluir esta nota?"
        description={`"${note.title.trim() || "Sem título"}" será removida permanentemente para ambos os dispositivos.`}
        confirmLabel="Excluir nota"
        danger
        loading={deleting}
      />
    </main>
  );
}
