import type { PersonGroup, Stage } from "../../backend/src/model/types";

/** What to do about a person, or about one item. */
export type Kind = Stage | "call" | "fix";

export const KINDS: Record<Kind, { name: string; dot: string; text: string; hint: string }> = {
  escalate: { name: "Escalate", dot: "bg-red", text: "text-red-ink", hint: "Overdue and chased before. The email copies their manager." },
  firm: { name: "Firm", dot: "bg-amber", text: "text-amber-ink", hint: "A second reminder, polite but direct." },
  friendly: { name: "Friendly", dot: "bg-green", text: "text-green-ink", hint: "A first, friendly nudge." },
  call: { name: "Phone", dot: "bg-ink", text: "text-ink", hint: "No email on file. Phone them instead." },
  fix: { name: "Fix first", dot: "bg-brand", text: "text-red-ink", hint: "A detail is wrong in the file. Fix it before chasing." },
  wait: { name: "Wait", dot: "bg-grey", text: "text-soft", hint: "Chased recently. Wait before the next reminder." },
};
export const STAGE_ORDER = ["escalate", "firm", "friendly", "wait"] as const satisfies Stage[];
export const ORDER = Object.keys(KINDS) as Kind[];
export const kindOf = (p: PersonGroup): Kind => (p.action === "email" ? p.stage : p.action);
