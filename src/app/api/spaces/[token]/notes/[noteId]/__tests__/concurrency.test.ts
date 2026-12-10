import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { generateSpaceToken } from "@/lib/security/tokens";

const mockSql = vi.fn();
const mockCheckRateLimit = vi.fn();
const mockResolveSpaceByToken = vi.fn();

vi.mock("@/lib/database/client", () => ({
  getDb: () => mockSql,
  DatabaseConfigError: class DatabaseConfigError extends Error {},
}));

vi.mock("@/lib/security/rate-limit", () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
}));

vi.mock("@/lib/security/space-auth", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/security/space-auth")>();
  return {
    ...actual,
    resolveSpaceByToken: (...args: unknown[]) =>
      mockResolveSpaceByToken(...args),
  };
});

import { PATCH } from "@/app/api/spaces/[token]/notes/[noteId]/route";

const SPACE_ID = "11111111-1111-4111-8111-111111111111";
const NOTE_ID = "22222222-2222-4222-8222-222222222222";

function makeNoteRow(overrides: Record<string, unknown> = {}) {
  return {
    id: NOTE_ID,
    space_id: SPACE_ID,
    folder_id: null,
    title: "Nota original",
    content: {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Texto inicial" }] },
      ],
    },
    content_text: "Texto inicial",
    pinned: false,
    revision: 2,
    created_at: "2026-12-10T10:00:00.000Z",
    updated_at: "2026-12-10T11:00:00.000Z",
    ...overrides,
  };
}

describe("PATCH /api/spaces/[token]/notes/[noteId] — optimistic concurrency", () => {
  const validToken = generateSpaceToken();

  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      remaining: 179,
      retryAfterSeconds: 60,
    });
    mockResolveSpaceByToken.mockResolvedValue({
      id: SPACE_ID,
      name: "Nosso Bloco",
      tokenVersion: 1,
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-10T10:00:00.000Z",
    });
  });

  it("updates the note and increments revision when expectedRevision matches", async () => {
    const current = makeNoteRow({ revision: 2 });
    const updated = makeNoteRow({
      title: "Título atualizado",
      revision: 3,
      updated_at: "2026-12-10T12:00:00.000Z",
    });

    mockSql.mockResolvedValueOnce([current]).mockResolvedValueOnce([updated]);

    const req = new NextRequest(
      `http://localhost:3000/api/spaces/${validToken}/notes/${NOTE_ID}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: 2,
          title: "Título atualizado",
        }),
      },
    );

    const res = await PATCH(req, {
      params: Promise.resolve({ token: validToken, noteId: NOTE_ID }),
    });
    const json = (await res.json()) as { note: { revision: number; title: string } };

    expect(res.status).toBe(200);
    expect(json.note.revision).toBe(3);
    expect(json.note.title).toBe("Título atualizado");
  });

  it("returns 409 Conflict with remoteNote when expectedRevision is stale (never overwrites silently)", async () => {
    const remoteRow = makeNoteRow({
      title: "Editado no celular",
      revision: 4,
    });

    mockSql.mockResolvedValueOnce([remoteRow]);

    const req = new NextRequest(
      `http://localhost:3000/api/spaces/${validToken}/notes/${NOTE_ID}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: 2,
          title: "Editado no notebook desatualizado",
        }),
      },
    );

    const res = await PATCH(req, {
      params: Promise.resolve({ token: validToken, noteId: NOTE_ID }),
    });
    const json = (await res.json()) as {
      error: string;
      remoteNote: { title: string; revision: number };
    };

    expect(res.status).toBe(409);
    expect(json.error).toBe("CONFLICT");
    expect(json.remoteNote.title).toBe("Editado no celular");
    expect(json.remoteNote.revision).toBe(4);
    // Ensure UPDATE was never called when revision mismatch was detected
    expect(mockSql).toHaveBeenCalledTimes(1);
  });

  it("returns 409 Conflict when another device commits mid-flight (atomic WHERE revision guard)", async () => {
    const initialRow = makeNoteRow({ revision: 2 });
    const concurrentRemoteRow = makeNoteRow({
      title: "Alteração concorrente",
      revision: 3,
    });

    mockSql
      .mockResolvedValueOnce([initialRow]) // initial SELECT
      .mockResolvedValueOnce([]) // atomic UPDATE matched 0 rows
      .mockResolvedValueOnce([concurrentRemoteRow]); // re-read latest remote snapshot

    const req = new NextRequest(
      `http://localhost:3000/api/spaces/${validToken}/notes/${NOTE_ID}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: 2,
          title: "Minha alteração concorrente",
        }),
      },
    );

    const res = await PATCH(req, {
      params: Promise.resolve({ token: validToken, noteId: NOTE_ID }),
    });
    const json = (await res.json()) as {
      error: string;
      remoteNote: { title: string; revision: number };
    };

    expect(res.status).toBe(409);
    expect(json.error).toBe("CONFLICT");
    expect(json.remoteNote.title).toBe("Alteração concorrente");
    expect(json.remoteNote.revision).toBe(3);
  });

  it("rejects invalid noteId UUIDs with HTTP 400", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/spaces/${validToken}/notes/not-a-uuid`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedRevision: 1, title: "X" }),
      },
    );

    const res = await PATCH(req, {
      params: Promise.resolve({ token: validToken, noteId: "not-a-uuid" }),
    });

    expect(res.status).toBe(400);
  });
});
