import { describe, expect, it } from "vitest";
import {
  createFolderSchema,
  createNoteSchema,
  createSpaceSchema,
  updateNoteSchema,
} from "@/lib/validation/schemas";

describe("validation/schemas", () => {
  it("applies default name on space creation and trims whitespace", () => {
    expect(createSpaceSchema.parse({}).name).toBe("Nosso Bloco");
    expect(createSpaceSchema.parse({ name: "  Casa & Viagens  " }).name).toBe(
      "Casa & Viagens",
    );
  });

  it("rejects empty folder names", () => {
    expect(() => createFolderSchema.parse({ name: "   " })).toThrow();
    expect(createFolderSchema.parse({ name: "Receitas" }).name).toBe("Receitas");
  });

  it("allows untitled notes and requires valid positive expectedRevision on updates", () => {
    const created = createNoteSchema.parse({});
    expect(created.title).toBe("");
    expect(created.folderId).toBeNull();
    expect(created.pinned).toBe(false);

    expect(() => updateNoteSchema.parse({ title: "Sem revisão" })).toThrow();
    expect(() =>
      updateNoteSchema.parse({ expectedRevision: 0, title: "Inválida" }),
    ).toThrow();

    const validUpdate = updateNoteSchema.parse({
      expectedRevision: 3,
      title: "Atualizada",
      pinned: true,
    });
    expect(validUpdate.expectedRevision).toBe(3);
    expect(validUpdate.pinned).toBe(true);
  });
});
