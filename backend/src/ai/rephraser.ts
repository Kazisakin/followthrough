import { z } from "zod";
import type { AskClaude } from "./claude.js";
import { REPHRASER_INSTRUCTIONS } from "./rephraser.prompt.js";

const schema = z.strictObject({ options: z.array(z.string().min(1)).min(1).max(5) });

/** Tests use a stand-in for this, so they never call Claude. */
export type Rephraser = (stage: string, text: string) => Promise<string[]>;

export function claudeRephraser(ask: AskClaude): Rephraser {
  return async (stage, text) => {
    const { options } = await ask(schema, REPHRASER_INSTRUCTIONS, [{ role: "user", content: JSON.stringify({ stage, text }) }]);
    return [...new Set(options.map((o) => o.trim()).filter(Boolean))];
  };
}
