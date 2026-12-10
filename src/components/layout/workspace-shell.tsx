"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { SettingsModal } from "@/components/layout/settings-modal";
import { NotesList } from "@/components/notes/notes-list";
import { NoteEditor } from "@/components/editor/note-editor";
import {
  ConflictModal,
  type ConflictState,
} from "@/components/editor/conflict-modal";
import { useTheme } from "@/hooks/use-theme";
import { upsertSavedSpace } from "@/lib/storage/saved-spaces";
import {
  ApiRequestError,
  createFolder,
  createNote,
  deleteFolder,
  deleteNote,
  NoteConflictError,
  rotateSpaceLink,
  syncSpace,
  updateFolder,
  updateNote,
  updateSpaceName,
} from "@/lib/synchronization/api-client";
import { extractPlainText } from "@/lib/validation/tiptap";
import type {
  Folder,
  Note,
  SaveStatus,
  SharedSpace,
  SidebarFilter,
  SyncStatus,
  TipTapDoc,
} from "@/types";

interface WorkspaceShellProps {
  token: string;
  initialSpace: SharedSpace;
  initialFolders: Folder[];
  initialNotes: Note[];
  initialServerTime: string;
}

interface PendingDraft {
  noteId: string;
  expectedRevision: number;
  title: string;
  content: TipTapDoc;
  folderId: string | null;
  pinned: boolean;
}

const AUTOSAVE_DEBOUNCE_MS = 650;
const ACTIVE_POLL_MS = 2500;
const BACKGROUND_POLL_MS = 15000;

function sortNotes(list: Note[]): Note[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function WorkspaceShell({
  token,
  initialSpace,
  initialFolders,
  initialNotes,
  initialServerTime,
}: WorkspaceShellProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const [space, setSpace] = useState<SharedSpace>(initialSpace);
  const [folders, setFolders] = useState<Folder[]>(initialFolders);
  const [notes, setNotes] = useState<Note[]>(() => sortNotes(initialNotes));

  const [filter, setFilter] = useState<SidebarFilter>({ kind: "all" });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    initialNotes[0]?.id ?? null,
  );

  // Responsive UI state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"list" | "editor">("list");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync & save status
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("synced");
  const [creatingNote, setCreatingNote] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Conflict state
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [resolvingConflict, setResolvingConflict] = useState(false);

  // Refs for race-free autosave & polling
  const notesRef = useRef<Note[]>(notes);
  const foldersRef = useRef<Folder[]>(folders);
  const lastSyncTimeRef = useRef<string>(initialServerTime);
  const pendingDraftRef = useRef<PendingDraft | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFlushingRef = useRef(false);
  const conflictRef = useRef<ConflictState | null>(null);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    foldersRef.current = folders;
  }, [folders]);

  useEffect(() => {
    conflictRef.current = conflict;
  }, [conflict]);

  // Persist current space link locally so the user can easily reopen it if they close the tab
  useEffect(() => {
    upsertSavedSpace({
      id: space.id,
      token,
      name: space.name,
    });
  }, [space.id, space.name, token]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Filtered notes for the list
  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return sortNotes(
      notes.filter((note) => {
        if (filter.kind === "pinned" && !note.pinned) return false;
        if (filter.kind === "unfiled" && note.folderId !== null) return false;
        if (filter.kind === "folder" && note.folderId !== filter.folderId) {
          return false;
        }

        if (q) {
          const inTitle = note.title.toLowerCase().includes(q);
          const inBody = note.contentText.toLowerCase().includes(q);
          return inTitle || inBody;
        }
        return true;
      }),
    );
  }, [notes, filter, searchQuery]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );

  // Flush pending draft to server (loops cleanly if user typed while request was in flight)
  const flushPendingDraft = useCallback(async () => {
    if (isFlushingRef.current || conflictRef.current) return;
    if (!pendingDraftRef.current) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSaveStatus("offline");
      return;
    }

    isFlushingRef.current = true;

    try {
      while (pendingDraftRef.current && !conflictRef.current) {
        const snapshotToSend: PendingDraft = { ...pendingDraftRef.current };
        setSaveStatus("saving");

        const { note: savedNote } = await updateNote(
          token,
          snapshotToSend.noteId,
          {
            expectedRevision: snapshotToSend.expectedRevision,
            title: snapshotToSend.title,
            content: snapshotToSend.content,
            folderId: snapshotToSend.folderId,
            pinned: snapshotToSend.pinned,
          },
        );

        setNotes((prev) =>
          sortNotes(prev.map((n) => (n.id === savedNote.id ? savedNote : n))),
        );
        lastSyncTimeRef.current = savedNote.updatedAt;

        const latestPending: PendingDraft | null = pendingDraftRef.current;
        if (
          latestPending &&
          latestPending.noteId === snapshotToSend.noteId &&
          (latestPending.title !== snapshotToSend.title ||
            latestPending.content !== snapshotToSend.content)
        ) {
          pendingDraftRef.current = {
            ...latestPending,
            expectedRevision: savedNote.revision,
          };
          continue;
        }

        pendingDraftRef.current = null;
        setSaveStatus("saved");
      }
    } catch (err) {
      const failedDraft = pendingDraftRef.current;
      if (err instanceof NoteConflictError && failedDraft) {
        setSaveStatus("conflict");
        setConflict({
          noteId: failedDraft.noteId,
          localTitle: failedDraft.title,
          localContent: failedDraft.content,
          localFolderId: failedDraft.folderId,
          localPinned: failedDraft.pinned,
          remoteNote: err.remoteNote,
        });
      } else if (
        err instanceof TypeError ||
        (typeof navigator !== "undefined" && !navigator.onLine)
      ) {
        setSaveStatus("offline");
      } else if (err instanceof ApiRequestError && err.status === 404) {
        pendingDraftRef.current = null;
        setSaveStatus("error");
        showToast("Esta nota foi removida no outro dispositivo.");
      } else {
        setSaveStatus("error");
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [token, showToast]);

  // Triggered by title or editor changes
  const handleChangeDraft = useCallback(
    (noteId: string, patch: { title?: string; content?: TipTapDoc }) => {
      if (conflictRef.current?.noteId === noteId) return;

      const currentNote = notesRef.current.find((n) => n.id === noteId);
      if (!currentNote) return;

      const existingPending =
        pendingDraftRef.current?.noteId === noteId
          ? pendingDraftRef.current
          : null;

      const nextTitle =
        patch.title !== undefined
          ? patch.title
          : (existingPending?.title ?? currentNote.title);
      const nextContent =
        patch.content !== undefined
          ? patch.content
          : (existingPending?.content ?? currentNote.content);

      pendingDraftRef.current = {
        noteId,
        expectedRevision:
          existingPending?.expectedRevision ?? currentNote.revision,
        title: nextTitle,
        content: nextContent,
        folderId: existingPending?.folderId ?? currentNote.folderId,
        pinned: existingPending?.pinned ?? currentNote.pinned,
      };

      // Optimistic preview update in notes list
      const nextPlain =
        patch.content !== undefined
          ? extractPlainText(nextContent)
          : currentNote.contentText;

      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                title: nextTitle,
                content: nextContent,
                contentText: nextPlain,
              }
            : n,
        ),
      );

      setSaveStatus(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "offline"
          : "saving",
      );

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        void flushPendingDraft();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [flushPendingDraft],
  );

  // Smart polling sync
  const performSync = useCallback(
    async (forceFull = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSyncStatus("offline");
        return;
      }

      try {
        setSyncStatus("syncing");
        const result = await syncSpace(
          token,
          forceFull
            ? undefined
            : {
                since: lastSyncTimeRef.current,
                folderCount: foldersRef.current.length,
                noteCount: notesRef.current.length,
              },
        );

        lastSyncTimeRef.current = result.serverTime;

        if (result.hasChanges) {
          setSpace(result.space);
          setFolders(result.folders);

          const pending = pendingDraftRef.current;
          setNotes(() => {
            if (!pending) return sortNotes(result.notes);

            // Preserve unsaved local draft in UI until flush/conflict resolves
            return sortNotes(
              result.notes.map((remoteNote) =>
                remoteNote.id === pending.noteId
                  ? {
                      ...remoteNote,
                      title: pending.title,
                      content: pending.content,
                      contentText: extractPlainText(pending.content),
                    }
                  : remoteNote,
              ),
            );
          });
        }

        setSyncStatus("synced");
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 404) {
          setSyncStatus("error");
          showToast(
            "O link deste espaço foi revogado ou não é mais válido.",
          );
        } else if (typeof navigator !== "undefined" && !navigator.onLine) {
          setSyncStatus("offline");
        } else {
          setSyncStatus("error");
        }
      }
    },
    [token, showToast],
  );

  // Adaptive polling loop + visibilitychange + online/offline listeners
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    function scheduleNext() {
      if (cancelled) return;
      const isHidden =
        typeof document !== "undefined" &&
        document.visibilityState === "hidden";
      const delay = isHidden ? BACKGROUND_POLL_MS : ACTIVE_POLL_MS;
      timer = setTimeout(async () => {
        if (cancelled) return;
        await performSync(false);
        scheduleNext();
      }, delay);
    }

    scheduleNext();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void performSync(false);
      }
    };

    const handleOnline = () => {
      setSyncStatus("syncing");
      void flushPendingDraft();
      void performSync(true);
    };

    const handleOffline = () => {
      setSyncStatus("offline");
      if (pendingDraftRef.current) {
        setSaveStatus("offline");
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [performSync, flushPendingDraft]);

  // Note selection: flush any pending draft on previous note first
  async function handleSelectNote(noteId: string) {
    if (
      pendingDraftRef.current &&
      pendingDraftRef.current.noteId !== noteId
    ) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      await flushPendingDraft();
    }
    setSelectedNoteId(noteId);
    setMobileView("editor");
    setSaveStatus("idle");
  }

  // Create Note
  async function handleCreateNote() {
    if (creatingNote) return;
    if (pendingDraftRef.current) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      await flushPendingDraft();
    }

    setCreatingNote(true);
    try {
      const targetFolderId =
        filter.kind === "folder" ? filter.folderId : null;
      const { note } = await createNote(token, {
        title: "",
        folderId: targetFolderId,
        pinned: filter.kind === "pinned",
      });
      setNotes((prev) => sortNotes([note, ...prev]));
      setSelectedNoteId(note.id);
      setMobileView("editor");
      setSaveStatus("saved");
      lastSyncTimeRef.current = note.updatedAt;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao criar nova nota.",
      );
    } finally {
      setCreatingNote(false);
    }
  }

  // Pin / Unpin
  async function handleTogglePin(note: Note) {
    if (pendingDraftRef.current?.noteId === note.id) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      await flushPendingDraft();
    }

    const latest = notesRef.current.find((n) => n.id === note.id) ?? note;
    try {
      const { note: updated } = await updateNote(token, latest.id, {
        expectedRevision: latest.revision,
        pinned: !latest.pinned,
      });
      setNotes((prev) =>
        sortNotes(prev.map((n) => (n.id === updated.id ? updated : n))),
      );
      lastSyncTimeRef.current = updated.updatedAt;
    } catch (err) {
      if (err instanceof NoteConflictError) {
        setConflict({
          noteId: latest.id,
          localTitle: latest.title,
          localContent: latest.content,
          localFolderId: latest.folderId,
          localPinned: !latest.pinned,
          remoteNote: err.remoteNote,
        });
      } else {
        showToast("Não foi possível atualizar fixação da nota.");
      }
    }
  }

  // Move note to folder
  async function handleMoveFolder(note: Note, folderId: string | null) {
    if (pendingDraftRef.current?.noteId === note.id) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      await flushPendingDraft();
    }

    const latest = notesRef.current.find((n) => n.id === note.id) ?? note;
    try {
      const { note: updated } = await updateNote(token, latest.id, {
        expectedRevision: latest.revision,
        folderId,
      });
      setNotes((prev) =>
        sortNotes(prev.map((n) => (n.id === updated.id ? updated : n))),
      );
      lastSyncTimeRef.current = updated.updatedAt;
    } catch (err) {
      if (err instanceof NoteConflictError) {
        setConflict({
          noteId: latest.id,
          localTitle: latest.title,
          localContent: latest.content,
          localFolderId: folderId,
          localPinned: latest.pinned,
          remoteNote: err.remoteNote,
        });
      } else {
        showToast("Não foi possível mover a nota de pasta.");
      }
    }
  }

  // Delete note
  async function handleDeleteNote(noteId: string) {
    if (pendingDraftRef.current?.noteId === noteId) {
      pendingDraftRef.current = null;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    }

    try {
      await deleteNote(token, noteId);
      setNotes((prev) => {
        const remaining = prev.filter((n) => n.id !== noteId);
        if (selectedNoteId === noteId) {
          setSelectedNoteId(remaining[0]?.id ?? null);
          setMobileView("list");
        }
        return remaining;
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao excluir nota.",
      );
    }
  }

  // Folders CRUD
  async function handleCreateFolder(name: string) {
    try {
      const { folder } = await createFolder(token, name);
      setFolders((prev) => [...prev, folder]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro ao criar pasta.");
      throw err;
    }
  }

  async function handleRenameFolder(folderId: string, name: string) {
    try {
      const { folder } = await updateFolder(token, folderId, { name });
      setFolders((prev) =>
        prev.map((f) => (f.id === folder.id ? folder : f)),
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao renomear pasta.",
      );
      throw err;
    }
  }

  async function handleDeleteFolder(folderId: string) {
    try {
      await deleteFolder(token, folderId);
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      // Mirror DB behavior locally: notes remain saved, unfiled
      setNotes((prev) =>
        prev.map((n) => (n.folderId === folderId ? { ...n, folderId: null } : n)),
      );
      if (filter.kind === "folder" && filter.folderId === folderId) {
        setFilter({ kind: "all" });
      }
      showToast("Pasta removida. As notas foram movidas para Sem pasta.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao excluir pasta.",
      );
    }
  }

  // Space Settings
  async function handleRenameSpace(name: string) {
    const { space: updated } = await updateSpaceName(token, name);
    setSpace(updated);
  }

  async function handleRotateLink(): Promise<string> {
    const result = await rotateSpaceLink(token);
    setSpace(result.space);
    upsertSavedSpace({
      id: result.space.id,
      token: result.token,
      name: result.space.name,
    });
    showToast("Novo link gerado e copiado! Redirecionando...");
    router.replace(`/s/${result.token}`);
    return result.token;
  }

  // Conflict Resolution Handlers
  function handleAcceptRemoteConflict() {
    if (!conflict) return;
    pendingDraftRef.current = null;
    const remote = conflict.remoteNote;
    setNotes((prev) =>
      sortNotes(prev.map((n) => (n.id === remote.id ? remote : n))),
    );
    setConflict(null);
    setSaveStatus("saved");
  }

  async function handleForceLocalConflict() {
    if (!conflict) return;
    setResolvingConflict(true);
    try {
      const { note: saved } = await updateNote(token, conflict.noteId, {
        expectedRevision: conflict.remoteNote.revision,
        title: conflict.localTitle,
        content: conflict.localContent,
        folderId: conflict.localFolderId,
        pinned: conflict.localPinned,
      });
      pendingDraftRef.current = null;
      setNotes((prev) =>
        sortNotes(prev.map((n) => (n.id === saved.id ? saved : n))),
      );
      setConflict(null);
      setSaveStatus("saved");
      lastSyncTimeRef.current = saved.updatedAt;
      showToast("Sua versão local foi aplicada.");
    } catch (err) {
      if (err instanceof NoteConflictError) {
        setConflict({ ...conflict, remoteNote: err.remoteNote });
      } else {
        showToast("Erro ao aplicar versão local.");
      }
    } finally {
      setResolvingConflict(false);
    }
  }

  async function handleSaveLocalAsCopyConflict() {
    if (!conflict) return;
    setResolvingConflict(true);
    try {
      const copyTitle = conflict.localTitle.trim()
        ? `${conflict.localTitle.trim()} (cópia)`
        : "Nota sem título (cópia)";

      const { note: copyNote } = await createNote(token, {
        title: copyTitle,
        content: conflict.localContent,
        folderId: conflict.localFolderId,
        pinned: false,
      });

      pendingDraftRef.current = null;
      const remote = conflict.remoteNote;
      setNotes((prev) =>
        sortNotes([
          copyNote,
          ...prev.map((n) => (n.id === remote.id ? remote : n)),
        ]),
      );
      setSelectedNoteId(copyNote.id);
      setConflict(null);
      setSaveStatus("saved");
      showToast("Sua versão foi salva como uma nova nota.");
    } catch {
      showToast("Não foi possível salvar a cópia da nota.");
    } finally {
      setResolvingConflict(false);
    }
  }

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-[var(--bg-app)]">
      {/* Desktop Sidebar */}
      {!sidebarCollapsed && (
        <div className="hidden h-full w-64 shrink-0 lg:block">
          <Sidebar
            space={space}
            folders={folders}
            notes={notes}
            filter={filter}
            searchQuery={searchQuery}
            syncStatus={syncStatus}
            onSelectFilter={setFilter}
            onSearchChange={setSearchQuery}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onOpenSettings={() => setSettingsOpen(true)}
            onCollapseDesktop={() => setSidebarCollapsed(true)}
          />
        </div>
      )}

      {/* Mobile Drawer Sidebar */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="h-full w-72 max-w-[85vw] shadow-xl">
            <Sidebar
              space={space}
              folders={folders}
              notes={notes}
              filter={filter}
              searchQuery={searchQuery}
              syncStatus={syncStatus}
              onSelectFilter={(next) => {
                setFilter(next);
                setMobileView("list");
              }}
              onSearchChange={setSearchQuery}
              onCreateFolder={handleCreateFolder}
              onRenameFolder={handleRenameFolder}
              onDeleteFolder={handleDeleteFolder}
              onOpenSettings={() => setSettingsOpen(true)}
              onCloseMobile={() => setMobileDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Notes List Column */}
      <div
        className={`h-full w-full shrink-0 md:w-80 lg:w-80 ${
          mobileView === "editor" ? "hidden md:block" : "block"
        }`}
      >
        <NotesList
          notes={visibleNotes}
          folders={folders}
          filter={filter}
          selectedNoteId={selectedNoteId}
          searchQuery={searchQuery}
          sidebarCollapsed={sidebarCollapsed}
          creatingNote={creatingNote}
          onSearchChange={setSearchQuery}
          onSelectNote={(id) => void handleSelectNote(id)}
          onCreateNote={() => void handleCreateNote()}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
          onExpandSidebar={() => setSidebarCollapsed(false)}
        />
      </div>

      {/* Editor Column */}
      <div
        className={`h-full min-w-0 flex-1 ${
          mobileView === "list" ? "hidden md:block" : "block"
        }`}
      >
        <NoteEditor
          note={selectedNote}
          folders={folders}
          saveStatus={saveStatus}
          onChangeDraft={handleChangeDraft}
          onTogglePin={handleTogglePin}
          onMoveFolder={handleMoveFolder}
          onDeleteNote={handleDeleteNote}
          onCreateNote={() => void handleCreateNote()}
          onBackMobile={() => setMobileView("list")}
        />
      </div>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        space={space}
        token={token}
        theme={theme}
        onSetTheme={setTheme}
        onRenameSpace={handleRenameSpace}
        onRotateLink={handleRotateLink}
      />

      {/* Conflict Resolution Modal */}
      <ConflictModal
        conflict={conflict}
        resolving={resolvingConflict}
        onAcceptRemote={handleAcceptRemoteConflict}
        onForceLocal={() => void handleForceLocalConflict()}
        onSaveLocalAsCopy={() => void handleSaveLocalAsCopyConflict()}
      />

      {/* Transient Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--text-primary)] px-4 py-2.5 text-xs font-medium text-[var(--bg-surface)] shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
