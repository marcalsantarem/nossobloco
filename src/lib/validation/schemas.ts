import { z } from "zod";
import { sanitizeTipTapDoc } from "./tiptap";

export const uuidSchema = z.string().uuid("Identificador inválido.");

export const createSpaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe um nome para o espaço.")
    .max(120, "O nome do espaço pode ter no máximo 120 caracteres.")
    .optional()
    .default("Nosso Bloco"),
});

export const updateSpaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "O nome do espaço não pode ficar vazio.")
    .max(120, "O nome do espaço pode ter no máximo 120 caracteres."),
});

export const createFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome da pasta.")
    .max(80, "O nome da pasta pode ter no máximo 80 caracteres."),
});

export const updateFolderSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "O nome da pasta não pode ficar vazio.")
      .max(80, "O nome da pasta pode ter no máximo 80 caracteres.")
      .optional(),
    position: z.number().int().min(0).max(100_000).optional(),
  })
  .refine((data) => data.name !== undefined || data.position !== undefined, {
    message: "Informe ao menos um campo para atualizar a pasta.",
  });

const tiptapDocSchema = z.unknown().transform((val, ctx) => {
  try {
    return sanitizeTipTapDoc(val);
  } catch (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        err instanceof Error ? err.message : "Conteúdo da nota inválido.",
    });
    return z.NEVER;
  }
});

export const createNoteSchema = z.object({
  title: z
    .string()
    .max(200, "O título pode ter no máximo 200 caracteres.")
    .optional()
    .default(""),
  folderId: uuidSchema.nullable().optional().default(null),
  content: tiptapDocSchema.optional(),
  pinned: z.boolean().optional().default(false),
});

export const updateNoteSchema = z.object({
  expectedRevision: z
    .number()
    .int()
    .min(1, "Revisão inválida."),
  title: z
    .string()
    .max(200, "O título pode ter no máximo 200 caracteres.")
    .optional(),
  folderId: uuidSchema.nullable().optional(),
  content: tiptapDocSchema.optional(),
  pinned: z.boolean().optional(),
});
