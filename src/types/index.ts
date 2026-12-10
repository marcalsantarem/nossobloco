export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: TipTapMark[];
  text?: string;
}

export interface TipTapDoc {
  type: "doc";
  content: TipTapNode[];
}

export interface SharedSpace {
  id: string;
  name: string;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  spaceId: string;
  name: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  spaceId: string;
  folderId: string | null;
  title: string;
  content: TipTapDoc;
  contentText: string;
  pinned: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface SyncResponse {
  space: SharedSpace;
  folders: Folder[];
  notes: Note[];
  serverTime: string;
  hasChanges: boolean;
}

export interface ConflictResponse {
  error: "CONFLICT";
  message: string;
  remoteNote: Note;
}

export type SaveStatus =
  | "idle"
  | "saving"
  | "saved"
  | "offline"
  | "error"
  | "conflict";

export type SyncStatus = "synced" | "syncing" | "offline" | "error";

export type SidebarFilter =
  | { kind: "all" }
  | { kind: "pinned" }
  | { kind: "unfiled" }
  | { kind: "folder"; folderId: string };
