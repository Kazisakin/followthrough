import { createHash } from "node:crypto";
import { WRITER_VERSION } from "../ai/writer.prompt.js";
import type { Writer } from "../ai/writer.js";
import { checkEmail, problemsIn } from "./checker.js";
import type { Draft, EmailContent, EmailFacts, Run } from "./draft-types.js";
import type { PersonGroup, Register } from "./types.js";

export function emailFacts(group: PersonGroup, { items, contacts }: Register, onlyIds?: string[]): EmailFacts {
  if (group.action !== "email" || group.stage === "wait" || !group.sender) throw new Error(`${group.name} does not need an email.`);
  const chosen = onlyIds ? group.toChase.filter((i) => onlyIds.includes(i.id)) : group.toChase;
  if (chosen.length === 0) throw new Error(`No items to chase for ${group.name}.`);
  return {
    to: { name: group.name, email: group.email, organisation: group.organisation, ownTeam: group.partyType.toLowerCase() === "internal" },
    sender: group.sender,
    otherRequesters: group.otherRequesters,
    escalation: group.escalation,
    stage: group.stage,
    items: chosen,
    everyone: [...new Set([...items.flatMap((i) => [i.owedBy, i.requestedBy]), ...contacts.flatMap((c) => [c.name, c.escalationName])])].filter(Boolean),
  };
}

/** Changes whenever a fact in the email, the model or the instructions change. */
export function factsKey(facts: EmailFacts, model: string): string {
  const { to, sender, otherRequesters, escalation, stage, items } = facts;
  const used = items.map((i) => [i.id, i.item, i.project, i.dateDue, i.blocking, i.notes]);
  const all = JSON.stringify([WRITER_VERSION, model, to, sender, otherRequesters, escalation, stage, used]);
  return createHash("sha256").update(all).digest("hex").slice(0, 16);
}

/** Writes an email, checks it, and lets Claude fix it once if a check fails. */
export async function writeDraft(facts: EmailFacts, write: Writer, model: string, scope?: string[]): Promise<Draft> {
  const started = performance.now();
  const attempt = async (...args: Parameters<Writer>) => {
    const content = await write(...args);
    return { content, problems: problemsIn(checkEmail(content, facts)) };
  };
  const first = await attempt(facts);
  const repair = first.problems.length ? await attempt(facts, first) : null;
  const run: Run = { model, ms: Math.round(performance.now() - started), first, repair };
  const { content } = repair ?? first;
  return { person: facts.to.name, scope, content, checks: checkEmail(content, facts), status: "draft", edited: false, factsKey: factsKey(facts, model), run };
}

/** Adds up what Claude did on its own. Edits by people do not count. */
export function runStats(runs: Run[]) {
  return {
    written: runs.length,
    firstTry: runs.filter((r) => !r.repair).length,
    fixed: runs.filter((r) => r.repair?.problems.length === 0).length,
    notFixed: runs.filter((r) => r.repair && r.repair.problems.length > 0).length,
    averageMs: runs.length ? Math.round(runs.reduce((sum, r) => sum + r.ms, 0) / runs.length) : 0,
  };
}

/** The full email as the reader would see it. */
export function renderEmail(content: EmailContent, facts: EmailFacts): string {
  const lines = content.items.map((i) => (content.items.length > 1 ? `- ${i.text}` : i.text));
  return [`Hi ${facts.to.name.split(" ")[0]},`, content.opening, lines.join("\n"), content.closing, `Thank you,\n${facts.sender}`].join("\n\n");
}
