import { z } from "zod";
import { TONES, type EmailContent, type Review } from "../model/draft-types.js";
import type { AskClaude } from "./claude.js";
import { REVIEWER_INSTRUCTIONS } from "./reviewer.prompt.js";

const schema = z.strictObject({
  tips: z.array(z.strictObject({
    part: z.string(),
    quote: z.string(),
    replacement: z.string(),
    kind: z.enum(["spelling", "grammar", "tone", "clarity"]),
    reason: z.string(),
  })),
  tones: z.array(z.enum(TONES)),
});

/** Tests use a stand-in for this, so they never call Claude. */
export type Reviewer = (stage: string, content: EmailContent) => Promise<Review>;

export function claudeReviewer(ask: AskClaude): Reviewer {
  return (stage, { subject, opening, items, closing }) => {
    const parts = { subject, opening, ...Object.fromEntries(items.map((i) => [i.itemId, i.text])), closing };
    return ask(schema, REVIEWER_INSTRUCTIONS, [{ role: "user", content: JSON.stringify({ stage, parts }) }]);
  };
}
