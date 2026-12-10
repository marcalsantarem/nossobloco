"use client";

import React, { useState } from "react";
import {
  Check,
  Cloud,
  CloudOff,
  Folder as FolderIcon,
  FolderPlus,
  Inbox,
  PanelLeftClose,
  Pencil,
  Pin,
  RefreshCw,
  Search,
  Settings,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Folder, Note, SharedSpace, SidebarFilter, SyncStatus } from "@/types";

interface SidebarProps {
  space: SharedSpace;
  folders: Folder[];
  notes: Note[];
  filter: SidebarFilter;
  searchQuery: string;
  syncStatus: SyncStatus;
  onSelectFilter: (filter: SidebarFilter) => void;
  onSearchChange: (q: string) => void;
  onCreateFolder: (name: string) => Promise<void>;
  onRenameFolder: (folderId: string, name: string) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  onOpenSettings: () => void;
  onCollapseDesktop?: () => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  space,
  folders,
  notes,
  filter,
  searchQuery,
  syncStatus,
  onSelectFilter,
  onSearchChange,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenSettings,
  onCollapseDesktop,
  onCloseMobile,
}: SidebarProps) {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [submittingFolder, setSubmittingFolder] = useState(false);

  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState("");

  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [deletingFolder, setDeletingFolder] = useState(false);

  const allCount = notes.length;
  const pinnedCount = notes.filter((n) => n.pinned).length;
  const unfiledCount = notes.filter((n) => n.folderId === null).length;

  function countForFolder(folderId: string) {
    return notes.filter((n) => n.folderId === folderId).length;
  }

  async function handleCreateFolderSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;

    setSubmittingFolder(true);
    try {
      await onCreateFolder(trimmed);
      setNewFolderName("");
      setCreatingFolder(false);
    } finally {
      setSubmittingFolder(false);
    }
  }

  async function handleRenameSubmit(e: React.FormEvent, folderId: string) {
    e.preventDefault();
    const trimmed = editingFolderName.trim();
    if (!trimmed) {
      setEditingFolderId(null);
      return;
    }

    setSubmittingFolder(true);
    try {
      await onRenameFolder(folderId, trimmed);
      setEditingFolderId(null);
    } finally {
      setSubmittingFolder(false);
    }
  }

  async function handleConfirmDeleteFolder() {
    if (!folderToDelete) return;
    setDeletingFolder(true);
    try {
      await onDeleteFolder(folderToDelete.id);
      setFolderToDelete(null);
    } finally {
      setDeletingFolder(false);
    }
  }

  function handleNavClick(next: SidebarFilter) {
    onSelectFilter(next);
    onCloseMobile?.();
  }

  const syncLabel =
    syncStatus === "syncing"
      ? "Sincronizando..."
      : syncStatus === "offline"
        ? "Sem conexão"
        : syncStatus === "error"
          ? "Erro de sincronização"
          : "Sincronizado";

  return (
    <aside className="flex h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3.5">
        <BrandLogo subtitle={space.name !== "Nosso Bloco" ? space.name : undefined} />
        {onCollapseDesktop && (
          <button
            type="button"
            onClick={onCollapseDesktop}
            title="Recolher barra lateral"
            aria-label="Recolher barra lateral"
            className="hidden rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-selected)] hover:text-[var(--text-primary)] lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar menu"
            className="inline-flex rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-selected)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Search */}
      <div className="px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Pesquisar notas..."
            aria-label="Pesquisar notas"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-8.5 pr-8 text-xs text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar pesquisa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Primary views */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-4">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => handleNavClick({ kind: "all" })}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              filter.kind === "all"
                ? "bg-[var(--bg-selected)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <StickyNote
                className={`h-4 w-4 ${filter.kind === "all" ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
              />
              <span>Todas as notas</span>
            </span>
            <span className="text-xs text-[var(--text-muted)]">{allCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick({ kind: "pinned" })}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              filter.kind === "pinned"
                ? "bg-[var(--bg-selected)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Pin
                className={`h-4 w-4 ${filter.kind === "pinned" ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
              />
              <span>Fixadas</span>
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {pinnedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick({ kind: "unfiled" })}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              filter.kind === "unfiled"
                ? "bg-[var(--bg-selected)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Inbox
                className={`h-4 w-4 ${filter.kind === "unfiled" ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
              />
              <span>Sem pasta</span>
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {unfiledCount}
            </span>
          </button>
        </div>

        {/* Folders Section */}
        <div className="mt-6">
          <div className="flex items-center justify-between px-3 pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pastas
            </span>
            <button
              type="button"
              onClick={() => setCreatingFolder((v) => !v)}
              title="Nova pasta"
              aria-label="Criar nova pasta"
              className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-selected)] hover:text-[var(--text-primary)]"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>

          {creatingFolder && (
            <form
              onSubmit={handleCreateFolderSubmit}
              className="mb-2 flex items-center gap-1.5 px-2"
            >
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nome da pasta..."
                maxLength={80}
                className="min-w-0 flex-1 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
              />
              <button
                type="submit"
                disabled={submittingFolder || !newFolderName.trim()}
                aria-label="Salvar pasta"
                className="rounded-lg bg-[var(--accent)] p-1.5 text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingFolder(false);
                  setNewFolderName("");
                }}
                aria-label="Cancelar"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-selected)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          {folders.length === 0 && !creatingFolder ? (
            <p className="px-3 py-2 text-xs text-[var(--text-muted)]">
              Nenhuma pasta criada ainda.
            </p>
          ) : (
            <div className="space-y-0.5">
              {folders.map((folder) => {
                const isActive =
                  filter.kind === "folder" && filter.folderId === folder.id;
                const isEditing = editingFolderId === folder.id;

                if (isEditing) {
                  return (
                    <form
                      key={folder.id}
                      onSubmit={(e) => handleRenameSubmit(e, folder.id)}
                      className="flex items-center gap-1 px-2 py-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        maxLength={80}
                        className="min-w-0 flex-1 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)] outline-none"
                      />
                      <button
                        type="submit"
                        disabled={submittingFolder}
                        aria-label="Confirmar nome"
                        className="rounded-md bg-[var(--accent)] p-1 text-white"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFolderId(null)}
                        aria-label="Cancelar edição"
                        className="rounded-md p-1 text-[var(--text-muted)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </form>
                  );
                }

                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors ${
                      isActive
                        ? "bg-[var(--bg-selected)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleNavClick({ kind: "folder", folderId: folder.id })
                      }
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <FolderIcon
                        className={`h-4 w-4 shrink-0 ${isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <div className="hidden items-center gap-0.5 group-hover:flex">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingFolderId(folder.id);
                            setEditingFolderName(folder.name);
                          }}
                          title="Renomear pasta"
                          aria-label={`Renomear pasta ${folder.name}`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFolderToDelete(folder);
                          }}
                          title="Excluir pasta"
                          aria-label={`Excluir pasta ${folder.name}`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="pl-1 text-xs text-[var(--text-muted)]">
                        {countForFolder(folder.id)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Footer: Sync status + Settings */}
      <div className="border-t border-[var(--border-subtle)] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text-muted)]">
            {syncStatus === "syncing" ? (
              <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]" />
            ) : syncStatus === "offline" || syncStatus === "error" ? (
              <CloudOff className="h-3.5 w-3.5 shrink-0 text-[var(--danger)]" />
            ) : (
              <Cloud className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
            )}
            <span className="truncate">{syncLabel}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onOpenSettings();
            }}
            title="Configurações"
            aria-label="Configurações"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-selected)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Ajustes</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(folderToDelete)}
        onClose={() => setFolderToDelete(null)}
        onConfirm={handleConfirmDeleteFolder}
        title="Excluir pasta?"
        description={`A pasta "${folderToDelete?.name ?? ""}" será removida. Todas as notas dentro dela continuarão salvas em "Sem pasta".`}
        confirmLabel="Excluir pasta"
        danger
        loading={deletingFolder}
      />
    </aside>
  );
}
