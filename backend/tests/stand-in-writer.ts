import type { ReplyReader } from "../src/ai/reply-reader.js";
import type { Rephraser } from "../src/ai/rephraser.js";
import type { Reviewer } from "../src/ai/reviewer.js";
import type { Writer } from "../src/ai/writer.js";
import { BAD_WRITING } from "../src/evaluation/writing.js";
import { goodEmail } from "../src/evaluation/good-email.js";

/** Used in place of Claude, so tests are free and repeatable. */
export const standInWriter: Writer = async (facts, correction) =>
  correction?.request ? { ...correction.content, opening: correction.request.includes("Friday") ? "Please send it by Friday." : "A short note about what we are waiting for." } : goodEmail(facts);

export const standInRephraser: Rephraser = async (stage, text) => [`${text} (${stage})`, `Would you be able to: ${text.replace(/[.?!]$/, "")}?`, text];

export const standInReader: ReplyReader = async (_today, items, reply) =>
  /attached/i.test(reply) ? [{ itemId: items[0]!.id, kind: "received", date: null, quote: "attached" }] : [];

export const standInReviewer: Reviewer = async (_stage, content) => {
  const tips = BAD_WRITING.flatMap(({ part, text }) => (content[part].includes(text) ? [{ part, quote: text, replacement: "I hope you are well.", kind: "tone" as const, reason: "This sounds rude." }] : []));
  return { tips, tones: tips.length ? ["rude"] : ["polite", "direct"] };
};
