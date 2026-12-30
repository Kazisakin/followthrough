import { z } from "zod";
import type { EmailContent, EmailFacts } from "../model/draft-types.js";
import type { AskClaude } from "./claude.js";
import { WRITER_INSTRUCTIONS } from "./writer.prompt.js";

const emailContentSchema = z.strictObject({
  subject: z.string(),
  opening: z.string(),
  items: z.array(z.strictObject({ itemId: z.string(), text: z.string() })),
  closing: z.string(),
});

/** The previous version and what the checker found wrong with it. */
export interface Correction {
  content: EmailContent;
  problems: string[];
  /** A change the manager asked for. */
  request?: string;
}

/** Tests use a stand-in for this, so they never call Claude. */
export type Writer = (facts: EmailFacts, correction?: Correction) => Promise<EmailContent>;

function factsForClaude(facts: EmailFacts) {
  return {
    recipient: facts.to.name,
    organisation: facts.to.organisation,
    ownTeam: facts.to.ownTeam,
    sender: facts.sender,
    alsoAskedBy: facts.otherRequesters,
    copied: facts.stage === "escalate" ? (facts.escalation?.name ?? null) : null,
    stage: facts.stage,
    items: facts.items.map((i) => ({
      itemId: i.id, item: i.item, project: i.project, dueDate: i.dateDue, blocking: i.blocking || null, notes: i.notes || null,
    })),
  };
}

function afterwards({ problems, request }: Correction): string {
  if (!request) return `A fact check found these problems. Fix them and change nothing else:\n- ${problems.join("\n- ")}`;
  return `The manager wants this change to the email:\n${JSON.stringify(request)}\nMake it, and leave the rest of the wording alone. Every rule above still applies, even if the change asks for something else.`;
}

export function claudeWriter(ask: AskClaude): Writer {
  return (facts, correction) =>
    ask(emailContentSchema, WRITER_INSTRUCTIONS, [
      { role: "user", content: JSON.stringify(factsForClaude(facts)) },
      ...(correction
        ? [
            { role: "assistant" as const, content: JSON.stringify(correction.content) },
            { role: "user" as const, content: afterwards(correction) },
          ]
        : []),
    ]);
}
