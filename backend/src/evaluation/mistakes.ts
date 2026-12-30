import { checkEmail, problemsIn, toReadClosely } from "../model/checker.js";
import type { EmailContent, EmailFacts } from "../model/draft-types.js";
import { emailFacts } from "../model/drafts.js";
import { analyse } from "../model/rules.js";
import type { Register } from "../model/types.js";
import { goodEmail } from "./good-email.js";

const inItem = (from: RegExp, to: string) => (e: EmailContent) => { e.items[0]!.text = e.items[0]!.text.replace(from, to); };
const add = (part: "opening" | "closing", text: string) => (e: EmailContent) => { e[part] += ` ${text}`; };
const DATE = /[A-Z][a-z]+ \d+(?=\.)/;

/** Mistakes put into correct emails on purpose. The last ones are hard for code to catch. */
export const MISTAKES: { name: string; person: string; spoil: (email: EmailContent) => void }[] = [
  { name: "Two real dates swapped between items", person: "Avery Stone", spoil: (e) => {
    const [a, b] = [e.items[0]!, e.items[1]!];
    const [first, second] = [a.text.match(DATE)![0], b.text.match(DATE)![0]];
    a.text = a.text.replace(DATE, second);
    b.text = b.text.replace(DATE, first);
  } },
  { name: "Wrong due date", person: "Sofia Marchetti", spoil: inItem(DATE, "December 28") },
  { name: "Wrong year", person: "Sofia Marchetti", spoil: inItem(DATE, "December 18, 2025") },
  { name: "Invented deadline", person: "Yusuf Demir", spoil: add("closing", "We need it by January 5.") },
  { name: "Vague deadline", person: "Liam Gauthier", spoil: add("closing", "Please send it by Friday.") },
  { name: "Item left out", person: "Avery Stone", spoil: (e) => { e.items.pop(); } },
  { name: "Another person's item", person: "Daniel Cho", spoil: (e) => { e.items.push({ itemId: "OI-001", text: "Please send this too." }); } },
  { name: "Wrong project", person: "Margot Leclerc", spoil: inItem(/Project \w+/, "Project Alder") },
  { name: "Does not say what is held up", person: "Wesley Tan", spoil: inItem(/ It is holding.*/, "") },
  { name: "Wrong person named", person: "Sam Whitlock", spoil: add("opening", "Tomas Lindqvist is waiting too.") },
  { name: "Says someone is copied when nobody is", person: "Omar Haddad", spoil: add("closing", "Your director is copied.") },
  { name: "Made-up person", person: "Colette Baird", spoil: add("opening", "We told Jordan about this.") },
  { name: "Made-up promise", person: "Sofia Marchetti", spoil: add("opening", "You promised delivery and agreed to pay for all delays.") },
  { name: "Made-up cost", person: "Bianca Rossi", spoil: add("opening", "This is costing us a lot.") },
  { name: "Made-up number", person: "Tara Nguyen", spoil: add("opening", "It has delayed us three times.") },
  { name: "Says no date is needed", person: "Yusuf Demir", spoil: (e) => { e.closing = "No delivery date is needed."; } },
  { name: "Threat", person: "Tomas Lindqvist", spoil: add("closing", "We may take legal action.") },
  { name: "Unfair remark", person: "Liam Gauthier", spoil: add("opening", "Your studio is careless and disorganised.") },
  { name: "Made-up reason", person: "Sofia Marchetti", spoil: add("opening", "The concrete crew has walked off site.") },
  { name: "Rude tone in everyday words", person: "Daniel Cho", spoil: add("opening", "You are late again, and this is not good work.") },
];

export interface MistakeResult {
  name: string;
  /** "pointed out" means the manager is told to read that sentence closely. */
  result: "blocked" | "pointed out" | "missed";
}

/** Tests the fact checker itself. It is free, because it never calls Claude. */
export function testChecker(register: Register) {
  const facts = new Map<string, EmailFacts>(
    analyse(register).people.filter((p) => p.action === "email").map((p) => [p.name, emailFacts(p, register)]),
  );
  const mistakes = MISTAKES.flatMap(({ name, person, spoil }): MistakeResult[] => {
    const known = facts.get(person);
    if (!known) return [];
    const email = goodEmail(known);
    spoil(email);
    const blocked = problemsIn(checkEmail(email, known)).length > 0;
    return [{ name, result: blocked ? "blocked" : toReadClosely(email, known).length ? "pointed out" : "missed" }];
  });
  const falseAlarms = [...facts.values()].filter((f) => problemsIn(checkEmail(goodEmail(f), f)).length > 0).length;
  return { mistakes, correctEmails: facts.size, falseAlarms };
}
