"use client";

import React from "react";
import {
  Folder as FolderIcon,
  Menu,
  PanelLeftOpen,
  Pin,
  Plus,
  Search,
  X,
} from "lucide-react";
import { formatNoteDate, getNotePreview } from "@/lib/utils/format";
import type { Folder, Note, SidebarFilter } from "@/types";

interface NotesListProps {
  notes: Note[];
  folders: Folder[];
  filter: SidebarFilter;
  selectedNoteId: string | null;
  searchQuery: string;
  sidebarCollapsed: boolean;
  creatingNote: boolean;
  onSearchChange: (q: string) => void;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onOpenMobileMenu: () => void;
  onExpandSidebar: () => void;
}

export function NotesList({
  notes,
  folders,
  filter,
  selectedNoteId,
  searchQuery,
  sidebarCollapsed,
  creatingNote,
  onSearchChange,
  onSelectNote,
  onCreateNote,
  onOpenMobileMenu,
  onExpandSidebar,
}: NotesListProps) {
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  const headerTitle =
    filter.kind === "all"
      ? "Todas as notas"
      : filter.kind === "pinned"
        ? "Fixadas"
        : filter.kind === "unfiled"
          ? "Sem pasta"
          : folderMap.get(filter.folderId) ?? "Pasta";

  return (
    <section
      aria-label="Lista de notas"
      className="flex h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-app)]"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir navegação"
            className="inline-flex rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          {sidebarCollapsed && (
            <button
              type="button"
              onClick={onExpandSidebar}
              title="Mostrar barra lateral"
              aria-label="Mostrar barra lateral"
              className="hidden rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:inline-flex"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {headerTitle}
            </h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              {notes.length} {notes.length === 1 ? "nota" : "notas"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateNote}
          disabled={creatingNote}
          title="Nova nota"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--btn-primary-bg)] px-3 py-2 text-xs font-semibold text-[var(--btn-primary-text)] shadow-2xs transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>Nova</span>
        </button>
      </div>

      {/* Mobile Search Bar */}
      <div className="border-b border-[var(--border-subtle)] px-4 py-2.5 lg:hidden">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Pesquisar em títulos e textos..."
            aria-label="Pesquisar notas"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-8.5 pr-8 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar pesquisa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Notes Items */}
      <div className="flex-1 overflow-y-auto p-2.5">
        {notes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              {searchQuery
                ? "Nenhuma nota encontrada para esta busca."
                : "Nenhuma nota por aqui ainda."}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {searchQuery
                ? "Tente buscar por outro termo."
                : "Crie uma nova nota para começar a escrever."}
            </p>
            {!searchQuery && (
              <button
                type="button"
                onClick={onCreateNote}
                disabled={creatingNote}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Criar nota</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-1">
            {notes.map((note) => {
              const isSelected = note.id === selectedNoteId;
              const folderName = note.folderId
                ? folderMap.get(note.folderId)
                : null;

              return (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => onSelectNote(note.id)}
                    className={`group relative w-full rounded-xl border px-3.5 py-3 text-left transition-all ${
                      isSelected
                        ? "border-[var(--border-subtle)] bg-[var(--bg-note-active)] shadow-xs"
                        : "border-transparent hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    {isSelected && (
                      <span
                        className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-[var(--accent)]"
                        aria-hidden="true"
                      />
                    )}

                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {note.title.trim() || "Sem título"}
                      </h2>
                      {note.pinned && (
                        <Pin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-[var(--accent)] text-[var(--accent)]"
                          aria-label="Nota fixada"
                        />
                      )}
                    </div>

                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {getNotePreview(note.contentText, 100)}
                    </p>

                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span>{formatNoteDate(note.updatedAt)}</span>
                      {folderName && filter.kind !== "folder" && (
                        <span className="inline-flex max-w-[130px] items-center gap-1 truncate rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                          <FolderIcon className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">{folderName}</span>
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
