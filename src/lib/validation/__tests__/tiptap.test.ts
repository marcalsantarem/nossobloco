import { describe, expect, it } from "vitest";
import {
  extractPlainText,
  MAX_CONTENT_BYTES,
  sanitizeLinkHref,
  sanitizeTipTapDoc,
} from "@/lib/validation/tiptap";
import type { TipTapDoc } from "@/types";

describe("validation/tiptap", () => {
  it("preserves valid rich-text nodes, checklists, and safe links", () => {
    const input: TipTapDoc = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Lista da viagem" }],
        },
        {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: true },
              content: [
                {
                  type: "paragraph",
                  content: [
                    {
                      type: "text",
                      text: "Reservar hotel",
                      marks: [
                        { type: "bold" },
                        {
                          type: "link",
                          attrs: { href: "https://example.com/hotel" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        { type: "horizontalRule" },
      ],
    };

    const clean = sanitizeTipTapDoc(input);
    expect(clean.type).toBe("doc");
    expect(clean.content).toHaveLength(3);

    const linkMark =
      clean.content[1].content?.[0].content?.[0].content?.[0].marks?.find(
        (m) => m.type === "link",
      );
    expect(linkMark?.attrs).toEqual({
      href: "https://example.com/hotel",
      target: "_blank",
      rel: "noopener noreferrer nofollow",
    });

    expect(extractPlainText(clean)).toBe("Lista da viagem\nReservar hotel");
  });

  it("strips dangerous protocols from links and unknown node types", () => {
    expect(sanitizeLinkHref("javascript:alert(1)")).toBeNull();
    expect(sanitizeLinkHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeLinkHref("vbscript:msgbox(1)")).toBeNull();
    expect(sanitizeLinkHref("mailto:oi@exemplo.com")).toBe("mailto:oi@exemplo.com");

    const malicious = {
      type: "doc",
      content: [
        { type: "script", content: [{ type: "text", text: "alert(1)" }] },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Clique aqui",
              marks: [
                { type: "link", attrs: { href: "javascript:alert('xss')" } },
                { type: "italic" },
              ],
            },
          ],
        },
      ],
    };

    const sanitized = sanitizeTipTapDoc(malicious);
    expect(sanitized.content).toHaveLength(1);
    const textNode = sanitized.content[0].content?.[0];
    expect(textNode?.marks).toEqual([{ type: "italic" }]);
  });

  it("rejects malformed root documents and oversized payloads", () => {
    expect(() => sanitizeTipTapDoc({ type: "paragraph" })).toThrow();

    const oversized = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "x".repeat(MAX_CONTENT_BYTES + 100) }],
        },
      ],
    };
    expect(() => sanitizeTipTapDoc(oversized)).toThrow();
  });
});
