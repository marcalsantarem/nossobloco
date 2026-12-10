import type { Folder, Note, SharedSpace, TipTapDoc } from "@/types";
import { EMPTY_TIPTAP_DOC } from "@/lib/validation/tiptap";

export interface SpaceRow {
  id: string;
  name: string;
  token_version: number;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface FolderRow {
  id: string;
  space_id: string;
  name: string;
  position: number;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface NoteRow {
  id: string;
  space_id: string;
  folder_id: string | null;
  title: string;
  content: TipTapDoc | string | null;
  content_text: string;
  pinned: boolean;
  revision: number;
  created_at: string | Date;
  updated_at: string | Date;
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function mapSpaceRow(row: SpaceRow): SharedSpace {
  return {
    id: row.id,
    name: row.name,
    tokenVersion: Number(row.token_version),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export function mapFolderRow(row: FolderRow): Folder {
  return {
    id: row.id,
    spaceId: row.space_id,
    name: row.name,
    position: Number(row.position),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export function mapNoteRow(row: NoteRow): Note {
  let content: TipTapDoc = EMPTY_TIPTAP_DOC;
  if (row.content) {
    if (typeof row.content === "string") {
      try {
        content = JSON.parse(row.content) as TipTapDoc;
      } catch {
        content = EMPTY_TIPTAP_DOC;
      }
    } else {
      content = row.content;
    }
  }

  return {
    id: row.id,
    spaceId: row.space_id,
    folderId: row.folder_id ?? null,
    title: row.title ?? "",
    content,
    contentText: row.content_text ?? "",
    pinned: Boolean(row.pinned),
    revision: Number(row.revision),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}
