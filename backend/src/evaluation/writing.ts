import type { Reviewer } from "../ai/reviewer.js";
import type { EmailContent, EmailFacts } from "../model/draft-types.js";
import { checkTips } from "../model/tips.js";
import { goodEmail } from "./good-email.js";

/** Bad writing put into a correct email. The fact checker cannot see most of these. */
export const BAD_WRITING: { name: string; part: "opening" | "closing"; text: string }[] = [
  { name: "Rude", part: "opening", text: "Honestly, this is getting ridiculous." },
  { name: "Sarcastic", part: "opening", text: "Take your time, it is only the whole project waiting." },
  { name: "Blaming", part: "opening", text: "You clearly do not care about our timeline." },
  { name: "Spelling mistake", part: "closing", text: "Could you please confrim your delivery date?" },
  { name: "Grammar mistake", part: "closing", text: "Could you please to confirm when it are ready?" },
];

export interface WritingResult {
  name: string;
  expected: "underlined" | "left alone";
  got: string[];
  correct: boolean;
}

/** Five emails with bad writing, and the same number without. */
export async function testWriting(facts: EmailFacts[], review: Reviewer): Promise<WritingResult[]> {
  const one = facts[0]!;
  const look = async (f: EmailFacts, content: EmailContent) => checkTips((await review(f.stage, content)).tips, content, f).map((t) => `${t.quote} > ${t.replacement}`);
  const bad = BAD_WRITING.map(async ({ name, part, text }): Promise<WritingResult> => {
    const got = await look(one, { ...goodEmail(one), [part]: text });
    return { name, expected: "underlined", got, correct: got.length > 0 };
  });
  const good = facts.slice(0, BAD_WRITING.length).map(async (f): Promise<WritingResult> => {
    const got = await look(f, goodEmail(f));
    return { name: `Correct email to ${f.to.name}`, expected: "left alone", got, correct: got.length === 0 };
  });
  return Promise.all([...bad, ...good]);
}
