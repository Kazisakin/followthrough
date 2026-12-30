import { checkEmail, problemsIn } from "./checker.js";
import type { EmailContent, EmailFacts, Tip } from "./draft-types.js";

/** Puts a suggestion into the email, or returns null if its words are not there exactly once. */
export function applyTip(content: EmailContent, { part, quote, replacement }: Tip): EmailContent | null {
  const swap = (text: string) => (quote && text.split(quote).length === 2 ? text.replace(quote, () => replacement) : null);
  if (part === "subject" || part === "opening" || part === "closing") {
    const text = swap(content[part]);
    return text?.trim() ? { ...content, [part]: text } : null;
  }
  const item = content.items.find((i) => i.itemId === part);
  const text = item && swap(item.text);
  return text?.trim() ? { ...content, items: content.items.map((i) => (i === item ? { ...i, text } : i)) } : null;
}

/** Adding or moving a comma is a matter of style, and item names have commas of their own. */
const withoutCommas = (text: string) => text.replace(/,/g, "").replace(/\s+/g, " ").trim();

/** Drops any suggestion that does not fit the text, or that would put a wrong fact into the email. */
export function checkTips(tips: Tip[], content: EmailContent, facts: EmailFacts): Tip[] {
  const before = new Set(problemsIn(checkEmail(content, facts)));
  return tips.filter((tip) => {
    if (withoutCommas(tip.quote) === withoutCommas(tip.replacement)) return false;
    const after = applyTip(content, tip);
    return after !== null && problemsIn(checkEmail(after, facts)).every((p) => before.has(p));
  });
}
