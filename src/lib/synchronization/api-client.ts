import type {
  ConflictResponse,
  Folder,
  Note,
  SharedSpace,
  SyncResponse,
  TipTapDoc,
} from "@/types";

export class ApiRequestError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

export class NoteConflictError extends Error {
  public readonly remoteNote: Note;

  constructor(payload: ConflictResponse) {
    super(payload.message);
    this.name = "NoteConflictError";
    this.remoteNote = payload.remoteNote;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (res.status === 409 && data.error === "CONFLICT" && data.remoteNote) {
    throw new NoteConflictError(data as unknown as ConflictResponse);
  }

  if (!res.ok) {
    const message =
      typeof data.error === "string"
        ? data.error
        : "Não foi possível completar a operação.";
    throw new ApiRequestError(message, res.status);
  }

  return data as T;
}

export async function createSpace(
  name?: string,
): Promise<{ space: SharedSpace; token: string }> {
  const res = await fetch("/api/spaces", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name?.trim() || "Nosso Bloco" }),
  });
  return handleResponse(res);
}

export async function updateSpaceName(
  token: string,
  name: string,
): Promise<{ space: SharedSpace }> {
  const res = await fetch(`/api/spaces/${encodeURIComponent(token)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return handleResponse(res);
}

export async function rotateSpaceLink(
  token: string,
): Promise<{ space: SharedSpace; token: string }> {
  const res = await fetch(
    `/api/spaces/${encodeURIComponent(token)}/rotate-link`,
    {
      method: "POST",
    },
  );
  return handleResponse(res);
}

export async function syncSpace(
  token: string,
  params?: { since?: string; folderCount?: number; noteCount?: number },
  signal?: AbortSignal,
): Promise<
  | SyncResponse
  | { hasChanges: false; serverTime: string }
> {
  const qs = new URLSearchParams();
  if (params?.since) qs.set("since", params.since);
  if (params?.folderCount !== undefined) {
    qs.set("folderCount", String(params.folderCount));
  }
  if (params?.noteCount !== undefined) {
    qs.set("noteCount", String(params.noteCount));
  }

  const query = qs.toString();
  const url = `/api/spaces/${encodeURIComponent(token)}/sync${query ? `?${query}` : ""}`;
  const res = await fetch(url, {
    method: "GET",
    cache: "no-store",
    signal,
  });
  return handleResponse(res);
}

export async function createFolder(
  token: string,
  name: string,
): Promise<{ folder: Folder }> {
  const res = await fetch(`/api/spaces/${encodeURIComponent(token)}/folders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return handleResponse(res);
}

export async function updateFolder(
  token: string,
  folderId: string,
  payload: { name?: string; position?: number },
): Promise<{ folder: Folder }> {
  const res = await fetch(
    `/api/spaces/${encodeURIComponent(token)}/folders/${encodeURIComponent(folderId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  return handleResponse(res);
}

export async function deleteFolder(
  token: string,
  folderId: string,
): Promise<{ deletedId: string }> {
  const res = await fetch(
    `/api/spaces/${encodeURIComponent(token)}/folders/${encodeURIComponent(folderId)}`,
    {
      method: "DELETE",
    },
  );
  return handleResponse(res);
}

export async function createNote(
  token: string,
  payload?: {
    title?: string;
    folderId?: string | null;
    content?: TipTapDoc;
    pinned?: boolean;
  },
): Promise<{ note: Note }> {
  const res = await fetch(`/api/spaces/${encodeURIComponent(token)}/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  return handleResponse(res);
}

export async function updateNote(
  token: string,
  noteId: string,
  payload: {
    expectedRevision: number;
    title?: string;
    folderId?: string | null;
    content?: TipTapDoc;
    pinned?: boolean;
  },
): Promise<{ note: Note }> {
  const res = await fetch(
    `/api/spaces/${encodeURIComponent(token)}/notes/${encodeURIComponent(noteId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  return handleResponse(res);
}

export async function deleteNote(
  token: string,
  noteId: string,
): Promise<{ deletedId: string }> {
  const res = await fetch(
    `/api/spaces/${encodeURIComponent(token)}/notes/${encodeURIComponent(noteId)}`,
    {
      method: "DELETE",
    },
  );
  return handleResponse(res);
}
