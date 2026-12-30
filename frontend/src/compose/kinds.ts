import type { Tip } from "../../../backend/src/model/draft-types";

/** The three kinds of underline, each with its own colour. */
export const TIP_KINDS: Record<Tip["kind"], { name: string; mark: string; dot: string }> = {
  spelling: { name: "Spelling", mark: "correctness", dot: "bg-red" },
  grammar: { name: "Grammar", mark: "correctness", dot: "bg-red" },
  clarity: { name: "Clarity", mark: "clarity", dot: "bg-clarity" },
  tone: { name: "Tone", mark: "tone", dot: "bg-tone" },
};
export const GROUPS = [["correctness", "Correctness"], ["clarity", "Clarity"], ["tone", "Tone"]] as const;
