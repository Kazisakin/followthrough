import { COLORS, type LayoutNode, type LayoutTag } from "../../../backend/src/model/layout";

/** Turns the saved email into page elements and back. Text only ever becomes text, never HTML. */
export const COLOR_CODES: Record<(typeof COLORS)[number], string> = { red: "#d8442e", amber: "#b97f10", green: "#1f8f6d", blue: "#3b82d6", purple: "#9364d8", grey: "#7b7f87" };
export const FACES = { serif: "Georgia", mono: "Courier New" } as const;
export const SIZES = { small: "2", large: "5", huge: "6" } as const;
const INDENT = "margin: 0 0 0 40px; border: none; padding: 0px;";
const ELEMENTS: Record<LayoutTag["tag"], string> = { p: "p", ul: "ul", ol: "ol", li: "li", quote: "blockquote", indent: "blockquote", b: "b", i: "i", u: "u", s: "s", a: "a", font: "font", br: "br" };

export function toDom(nodes: LayoutNode[], into: Node): void {
  for (const node of nodes) {
    if (typeof node === "string") {
      into.appendChild(document.createTextNode(node));
      continue;
    }
    const el = document.createElement(ELEMENTS[node.tag]);
    if (node.part) el.dataset.part = node.part;
    if (node.align) el.style.textAlign = node.align;
    if (node.tag === "indent") el.setAttribute("style", INDENT);
    if (node.color) el.setAttribute("color", COLOR_CODES[node.color]);
    if (node.size) el.setAttribute("size", SIZES[node.size]);
    if (node.face) el.setAttribute("face", FACES[node.face]);
    if (node.href && /^(?:https?:\/\/|mailto:)/i.test(node.href)) el.setAttribute("href", node.href);
    toDom(node.children ?? [], el);
    into.appendChild(el);
  }
}

const toHex = (color: string) => {
  const rgb = color.match(/\d+/g);
  return color.startsWith("rgb") && rgb ? `#${rgb.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("")}` : color.toLowerCase();
};
const keyOf = <K extends string>(map: Record<K, string>, value: string | null | undefined): K | undefined =>
  value ? (Object.keys(map) as K[]).find((k) => value.toLowerCase().includes(map[k].toLowerCase())) : undefined;

/** Reads what the browser made of the typing. Anything we do not keep becomes plain text. */
export function fromDom(root: Node): LayoutNode[] {
  return [...root.childNodes].flatMap((node): LayoutNode[] => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ? [node.textContent] : [];
    if (!(node instanceof HTMLElement)) return [];
    const children = fromDom(node);
    const wrap = (tag: LayoutTag["tag"], extra: Partial<LayoutTag> = {}): LayoutNode[] => [{ tag, ...extra, children }];
    const align = node.style.textAlign || node.getAttribute("align");
    const block = {
      ...(node.dataset.part && { part: node.dataset.part }),
      ...((align === "center" || align === "right") && { align: align as "center" | "right" }),
    };
    switch (node.tagName) {
      case "BR": return [{ tag: "br" }];
      case "P": case "DIV": case "H1": case "H2": case "H3": return wrap("p", block);
      case "UL": return wrap("ul", block);
      case "OL": return wrap("ol", block);
      case "LI": return wrap("li", block);
      case "BLOCKQUOTE": return wrap(node.style.borderStyle === "none" || node.style.border.includes("none") ? "indent" : "quote", block);
      case "B": case "STRONG": return wrap("b");
      case "I": case "EM": return wrap("i");
      case "U": return wrap("u");
      case "S": case "STRIKE": case "DEL": return wrap("s");
      case "A": { const href = node.getAttribute("href"); return href && /^(?:https?:\/\/|mailto:)/i.test(href) ? wrap("a", { href }) : children; }
      case "FONT": case "SPAN": {
        const color = keyOf(COLOR_CODES, toHex(node.getAttribute("color") ?? node.style.color));
        const size = keyOf(SIZES, node.getAttribute("size"));
        const face = keyOf(FACES, node.getAttribute("face") ?? node.style.fontFamily);
        return color || size || face ? wrap("font", { ...(color && { color }), ...(size && { size }), ...(face && { face }) }) : children;
      }
      // Web pages and Word paste hidden code along with the text.
      case "SCRIPT": case "STYLE": case "TITLE": case "TEMPLATE": case "NOSCRIPT": case "XML": return [];
      default: return children;
    }
  });
}

const flat = (text: string) => text.replace(/\u00a0/g, " ");

/** Where some words are on the page, inside one part of the email. */
export function findRange(root: HTMLElement, part: string, words: string): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: { node: Text; start: number }[] = [];
  let text = "";
  let last = "opening";
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    last = node.parentElement?.closest<HTMLElement>("[data-part]")?.dataset.part ?? last;
    if (part !== "subject" && last !== part) continue;
    nodes.push({ node, start: text.length });
    text += flat(node.data);
  }
  const at = text.indexOf(flat(words));
  if (at < 0 || !words) return null;
  const spot = (offset: number) => {
    const found = nodes.findLast((n) => n.start < offset || (n.start === 0 && offset === 0)) ?? nodes[0]!;
    return [found.node, offset - found.start] as const;
  };
  const range = document.createRange();
  const first = nodes.findLast((n) => n.start <= at)!;
  range.setStart(first.node, at - first.start);
  range.setEnd(...spot(at + words.length));
  return range;
}

/** The browser can drop our labels when it rebuilds a block. Give them back by matching the text. */
export function rememberParts(root: HTMLElement): () => void {
  const before = [...root.querySelectorAll<HTMLElement>("[data-part]")].map((el) => [el.dataset.part!, el.textContent ?? ""] as const);
  return () => {
    const present = new Set([...root.querySelectorAll<HTMLElement>("[data-part]")].map((el) => el.dataset.part));
    for (const [part, text] of before) {
      if (present.has(part) || !text) continue;
      const home = [...root.querySelectorAll<HTMLElement>("li, p, div, blockquote")].filter((el) => !el.dataset.part && el.textContent === text).at(-1);
      if (home) home.dataset.part = part;
    }
  };
}

/** The words the manager has selected in the email, if any. */
export function selectedWords(root: HTMLElement | null): string {
  const selection = document.getSelection();
  return root && selection && root.contains(selection.anchorNode) ? flat(selection.toString()).trim().slice(0, 400) : "";
}
