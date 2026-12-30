import type { LayoutNode } from "./layout.js";
import type { OverdueItem, PersonGroup } from "./types.js";

/** The parts of an email. The greeting and signature are added by code. */
export interface EmailContent {
  subject: string;
  opening: string;
  items: { itemId: string; text: string }[];
  closing: string;
}

/** One underlined place in an email, and what to write there. */
export interface Tip {
  /** "subject", "opening", "closing" or an item's ID. */
  part: string;
  quote: string;
  replacement: string;
  kind: "spelling" | "grammar" | "tone" | "clarity";
  reason: string;
}

export const TONES = ["friendly", "polite", "direct", "formal", "confident", "worried", "impatient", "rude", "sarcastic", "neutral"] as const;
export interface Review {
  tips: Tip[];
  /** How the email sounds to its reader, strongest first. */
  tones: (typeof TONES)[number][];
}

export interface Check {
  id: "items" | "dates" | "blocking" | "people" | "invented" | "stage";
  label: string;
  passed: boolean;
  problems: string[];
}

/** Everything the email may rely on. Nothing outside this counts as a fact. */
export interface EmailFacts {
  to: { name: string; email: string; organisation: string; ownTeam: boolean };
  sender: string;
  otherRequesters: string[];
  escalation: PersonGroup["escalation"];
  stage: "friendly" | "firm" | "escalate";
  items: OverdueItem[];
  /** Everyone in the file, so a wrong person's name can be caught. */
  everyone: string[];
}

export interface Draft {
  person: string;
  /** The item ids this email covers. Absent means all of the person's overdue items. */
  scope?: string[];
  content: EmailContent;
  /** Set once someone formats the email. Its text is always the same as the content. */
  body?: LayoutNode[];
  checks: Check[];
  status: "draft" | "approved" | "skipped";
  /** True once a person has changed the text. */
  edited: boolean;
  /** Identifies the facts it was written from, to notice when they change. */
  factsKey: string;
  run: Run;
}

/** What Claude did, kept apart from anything a person changed later. */
export interface Run {
  model: string;
  ms: number;
  first: { content: EmailContent; problems: string[] };
  /** Claude's one try at fixing it, if the first version had problems. */
  repair: { content: EmailContent; problems: string[] } | null;
}
