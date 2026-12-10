import type { TipTapDoc, TipTapMark, TipTapNode } from "@/types";

export const MAX_CONTENT_BYTES = 250_000; // 250 KB max JSON per note
const MAX_TREE_DEPTH = 20;
const MAX_NODE_COUNT = 5_000;

export const EMPTY_TIPTAP_DOC: TipTapDoc = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const ALLOWED_NODE_TYPES = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "taskList",
  "taskItem",
  "blockquote",
  "horizontalRule",
  "hardBreak",
]);

const ALLOWED_MARK_TYPES = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "link",
]);

const ALLOWED_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function sanitizeLinkHref(rawHref: unknown): string | null {
  if (typeof rawHref !== "string") return null;
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_LINK_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeMarks(rawMarks: unknown): TipTapMark[] | undefined {
  if (!Array.isArray(rawMarks)) return undefined;
  const sanitized: TipTapMark[] = [];

  for (const item of rawMarks) {
    if (!item || typeof item !== "object") continue;
    const mark = item as Record<string, unknown>;
    if (typeof mark.type !== "string" || !ALLOWED_MARK_TYPES.has(mark.type)) {
      continue;
    }

    if (mark.type === "link") {
      const attrs =
        mark.attrs && typeof mark.attrs === "object"
          ? (mark.attrs as Record<string, unknown>)
          : {};
      const safeHref = sanitizeLinkHref(attrs.href);
      if (!safeHref) continue;

      sanitized.push({
        type: "link",
        attrs: {
          href: safeHref,
          target: "_blank",
          rel: "noopener noreferrer nofollow",
        },
      });
    } else {
      sanitized.push({ type: mark.type });
    }
  }

  return sanitized.length > 0 ? sanitized : undefined;
}

function sanitizeNodeAttrs(
  type: string,
  rawAttrs: unknown,
): Record<string, unknown> | undefined {
  if (!rawAttrs || typeof rawAttrs !== "object") {
    if (type === "taskItem") return { checked: false };
    return undefined;
  }

  const attrs = rawAttrs as Record<string, unknown>;

  if (type === "heading") {
    const level = Number(attrs.level);
    const safeLevel = level === 1 || level === 2 || level === 3 ? level : 2;
    return { level: safeLevel };
  }

  if (type === "taskItem") {
    return { checked: Boolean(attrs.checked) };
  }

  if (type === "orderedList") {
    const start = Number(attrs.start);
    if (Number.isInteger(start) && start >= 1 && start <= 9999) {
      return { start };
    }
    return undefined;
  }

  return undefined;
}

function sanitizeNode(
  raw: unknown,
  depth: number,
  counter: { count: number },
): TipTapNode | null {
  if (depth > MAX_TREE_DEPTH) {
    throw new Error("Conteúdo excede a profundidade máxima permitida.");
  }
  counter.count += 1;
  if (counter.count > MAX_NODE_COUNT) {
    throw new Error("Conteúdo excede o limite máximo de elementos.");
  }

  if (!raw || typeof raw !== "object") return null;
  const node = raw as Record<string, unknown>;
  if (typeof node.type !== "string" || !ALLOWED_NODE_TYPES.has(node.type)) {
    return null;
  }

  if (node.type === "text") {
    const text = typeof node.text === "string" ? node.text : "";
    if (!text) return null;
    const marks = sanitizeMarks(node.marks);
    return marks ? { type: "text", text, marks } : { type: "text", text };
  }

  const result: TipTapNode = { type: node.type };
  const attrs = sanitizeNodeAttrs(node.type, node.attrs);
  if (attrs) {
    result.attrs = attrs;
  }

  if (Array.isArray(node.content)) {
    const children: TipTapNode[] = [];
    for (const child of node.content) {
      const safeChild = sanitizeNode(child, depth + 1, counter);
      if (safeChild) children.push(safeChild);
    }
    if (children.length > 0) {
      result.content = children;
    }
  }

  return result;
}

/**
 * Validates and sanitizes an untrusted TipTap JSON payload.
 * Throws an Error if payload is malformed or exceeds size/complexity limits.
 */
export function sanitizeTipTapDoc(raw: unknown): TipTapDoc {
  const serialized = JSON.stringify(raw ?? EMPTY_TIPTAP_DOC);
  if (Buffer.byteLength(serialized, "utf8") > MAX_CONTENT_BYTES) {
    throw new Error("O conteúdo da nota excede o limite de tamanho permitido.");
  }

  if (!raw || typeof raw !== "object") {
    throw new Error("Formato de documento inválido.");
  }

  const obj = raw as Record<string, unknown>;
  if (obj.type !== "doc") {
    throw new Error("Documento TipTap deve possuir raiz do tipo 'doc'.");
  }

  const counter = { count: 0 };
  const sanitized = sanitizeNode(obj, 0, counter);
  if (!sanitized || sanitized.type !== "doc") {
    return EMPTY_TIPTAP_DOC;
  }

  return {
    type: "doc",
    content:
      sanitized.content && sanitized.content.length > 0
        ? sanitized.content
        : [{ type: "paragraph" }],
  };
}

/**
 * Extracts normalized plain text from a TipTap document for search and previews.
 */
export function extractPlainText(doc: TipTapDoc): string {
  const blocks: string[] = [];

  function walkInline(node: TipTapNode, parts: string[]): void {
    if (node.type === "text" && node.text) {
      parts.push(node.text);
      return;
    }
    if (node.type === "hardBreak") {
      parts.push(" ");
      return;
    }
    if (node.content) {
      for (const child of node.content) {
        walkInline(child, parts);
      }
    }
  }

  function walkBlocks(nodes: TipTapNode[]): void {
    for (const node of nodes) {
      if (
        node.type === "paragraph" ||
        node.type === "heading"
      ) {
        const parts: string[] = [];
        walkInline(node, parts);
        const line = parts.join("").replace(/\s+/g, " ").trim();
        if (line) blocks.push(line);
      } else if (node.content) {
        walkBlocks(node.content);
      }
    }
  }

  walkBlocks(doc.content ?? []);
  return blocks.join("\n").trim();
}
