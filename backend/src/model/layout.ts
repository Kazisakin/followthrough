import type { EmailContent } from "./draft-types.js";

/**
 * The formatted email, as a small tree. It is data and never HTML,
 * so nothing typed or pasted into an email can run as code.
 * The facts are checked on the text inside it, so there is only one version of the text.
 */
export const BLOCKS = ["p", "ul", "ol", "li", "quote", "indent"] as const;
export const MARKS = ["b", "i", "u", "s", "a", "font"] as const;
export const COLORS = ["red", "amber", "green", "blue", "purple", "grey"] as const;

export interface LayoutTag {
  tag: (typeof BLOCKS)[number] | (typeof MARKS)[number] | "br";
  /** Which part of the email a block belongs to: "opening", "closing" or an item's ID. */
  part?: string;
  align?: "center" | "right";
  color?: (typeof COLORS)[number];
  size?: "small" | "large" | "huge";
  face?: "serif" | "mono";
  href?: string;
  children?: LayoutNode[];
}
export type LayoutNode = string | LayoutTag;

const isBlock = (node: LayoutNode): node is LayoutTag => typeof node !== "string" && (BLOCKS as readonly string[]).includes(node.tag);
const clean = (text: string) => text.replace(/\u00a0/g, " ").replace(/[\u200b\ufeff]/g, "").trim();
const inlineText = (node: LayoutNode): string => (typeof node === "string" ? node : node.tag === "br" ? "\n" : (node.children ?? []).map(inlineText).join(""));

/** The plain text of each part. A block with no part belongs with the one before it. */
export function contentOf(subject: string, body: LayoutNode[]): EmailContent {
  const parts = new Map<string, string[]>();
  let last = "opening";
  const add = (part: string, text: string) => {
    last = part;
    if (clean(text)) parts.set(part, [...(parts.get(part) ?? []), clean(text)]);
  };
  const walk = (nodes: LayoutNode[], part: string | undefined) => {
    let line = "";
    for (const node of nodes) {
      if (!isBlock(node)) {
        line += inlineText(node);
        continue;
      }
      if (line) add(part ?? last, line);
      line = "";
      walk(node.children ?? [], node.part ?? part);
    }
    if (line) add(part ?? last, line);
  };
  walk(body, undefined);
  const text = (part: string) => (parts.get(part) ?? []).join("\n");
  return {
    subject: clean(subject),
    opening: text("opening"),
    items: [...parts.keys()].filter((p) => p !== "opening" && p !== "closing").map((itemId) => ({ itemId, text: text(itemId) })),
    closing: text("closing"),
  };
}

/** How an email looks before anyone formats it. */
export function plainLayout({ opening, items, closing }: EmailContent): LayoutNode[] {
  const lines: LayoutNode[] = items.length === 1
    ? [{ tag: "p", part: items[0]!.itemId, children: [items[0]!.text] }]
    : [{ tag: "ul", children: items.map((i) => ({ tag: "li" as const, part: i.itemId, children: [i.text] })) }];
  return [{ tag: "p", part: "opening", children: [opening] }, ...(items.length ? lines : []), { tag: "p", part: "closing", children: [closing] }];
}
