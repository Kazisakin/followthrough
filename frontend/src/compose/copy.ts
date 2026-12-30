import { plainLayout } from "../../../backend/src/model/layout";
import type { Email } from "../api";
import { toDom } from "./dom";

/** Copies the email with its formatting, ready to paste into Gmail or Outlook. */
export async function copyEmail({ content, body, text }: NonNullable<Email["draft"]>): Promise<void> {
  const page = document.createElement("div");
  const lines = text.split("\n");
  toDom([{ tag: "p", children: [lines[0]!] }, ...(body ?? plainLayout(content)), { tag: "p", children: [lines.at(-2)!, { tag: "br" }, lines.at(-1)!] }], page);
  page.querySelectorAll("[data-part]").forEach((el) => el.removeAttribute("data-part"));
  const data = { "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([page.innerHTML], { type: "text/html" }) };
  await (typeof ClipboardItem === "undefined" ? navigator.clipboard.writeText(text) : navigator.clipboard.write([new ClipboardItem(data)]));
}
