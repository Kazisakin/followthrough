import type { Check, EmailContent, EmailFacts } from "./draft-types.js";
import type { OverdueItem } from "./types.js";

/**
 * Checks an email against the data with plain code, so the result is the
 * same every time. It runs on Claude's drafts and on every manual edit.
 */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE = new RegExp(
  [
    "\\b(\\d{4})-(\\d{1,2})-(\\d{1,2})\\b",
    `\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`,
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b\\.?(?:,?\\s+(\\d{4})\\b)?`,
    "\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?\\b",
  ].join("|"),
  "gi",
);

interface FoundDate {
  text: string;
  index: number;
  monthDay: string;
  year: number | null;
}

export function findDates(text: string): FoundDate[] {
  const monthNumber = (name: string) => MONTHS.indexOf(name.toLowerCase().slice(0, 3)) + 1;
  return [...text.matchAll(DATE)].map((m) => {
    let month: number, day: number, year: string | undefined;
    if (m[1]) [year, month, day] = [m[1], Number(m[2]), Number(m[3])];
    else if (m[4]) [month, day, year] = [monthNumber(m[4]), Number(m[5]), m[6]];
    else if (m[8]) [day, month, year] = [Number(m[7]), monthNumber(m[8]), m[9]];
    else [month, day, year] = [Number(m[10]), Number(m[11]), m[12]];
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      text: m[0].trim(),
      index: m.index,
      monthDay: `${pad(month)}-${pad(day)}`,
      year: year ? (year.length === 2 ? 2000 : 0) + Number(year) : null,
    };
  });
}

const sameDate = (found: FoundDate, iso: string) =>
  found.monthDay === iso.slice(5) && (found.year === null || found.year === Number(iso.slice(0, 4)));

/** Lower case, with curly quotes, dashes and spacing evened out. */
const plain = (text: string) =>
  text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim();
const includes = (text: string, part: string) => plain(text).includes(plain(part));
const words = (text: string): string[] => plain(text).match(/[\p{L}\p{N}']+/gu) ?? [];

const VAGUE_DATE =
  /\b(?:today|tonight|tomorrow|yesterday|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|(?:this|next|last|coming) (?:day|week|weekend|month|year|quarter)|end of (?:the )?(?:business )?(?:day|week|month|year)|eod|within \S+ (?:hours?|days?|weeks?|months?)|(?:few|couple of) (?:hours|days|weeks))\b/gi;
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const COUNTED_REMINDER = /\b(?:\d+|one|two|three|four|five|first|second|third|fourth|fifth|final|last)(?:st|nd|rd|th)?\s+(?:previous\s+|earlier\s+)?(?:reminders?|follow-ups?|requests?|notices?)\b/i;
const THREAT = /\b(?:legal action|lawyers?|penalt(?:y|ies)|terminat\w*|breach|lawsuit|sue|withhold\w*|liable|damages)\b/i;
const CONTACT_DETAIL = /https?:\/\/|www\.|[^\s@]+@[^\s@]+|[$€£]\s?\d|\+?\d[\d\s().-]{7,}\d/i;
const MONEY = /^(?:pay|pays|paid|paying|payments?|costs?|costing|invoic\w*|charg\w*|fees?|refund\w*|budgets?|compensat\w*|expens\w*)$/;
/** Saying that someone promised, agreed or said something needs a note that supports it. */
const CLAIMS: [claim: RegExp, support: RegExp, meaning: string][] = [
  [/\b(?:promised|committed|pledged|guaranteed|assured)\b/i, /promis|commit/i, "promised something"],
  [/\b(?:agreed|accepted)\b/i, /agree|accept/i, "agreed to something"],
  [/\b(?:said|told|mentioned|explained|advised|indicated|stated|informed|confirmed(?! (?:delivery )?dates?\b)|acknowledged|admitted)\b/i, /says|said|told|mention|explain|promis|confirm/i, "said something"],
  [/\b(?:no (?:reply|response|answer)|not (?:replied|responded|answered|heard)|n't (?:replied|responded|answered|heard)|unanswered|ignored)\b/i, /no reply|no response|not repl/i, "did not reply"],
];
const CONTRADICTS = /\bno (?:\w+ )?(?:rush|hurry|need|date|urgency|action)\b|\bnot (?:urgent|needed|required|necessary|important)\b|n't (?:need|have to|bother|worry)|\b(?:do|does|is) not (?:need|have to|bother|worry|required)\b|\btake your time\b|\b(?:ignore|disregard) (?:this|the|my)\b|\bunnecessary\b/i;
/** Claims the outstanding item is already in hand or done. It is still open, so the claim is false. */
const ALREADY_HERE = /\b(?:we|i)\s+(?:have\s+|'ve\s+|had\s+|now\s+|just\s+|already\s+|recently\s+|finally\s+)*(?:received|got)\b|\b(?:has|have|is|was|been|just|already|safely|finally)\s+received\b|\breceived\s+(?:the|your|these|this|them|it|both|all|everything)\b|\breceipt of\b|\bthank(?:s| you)\b[^.?!\n]*\bfor\s+(?:sending|providing|submitting|returning|forwarding|supplying)\b|\bnow\s+(?:have\s+(?:the|these|it|them|your|both|all)|in hand)\b|\b(?:this|that|it|these|those|the)\s+(?:[\w-]+\s+){0,3}(?:is|are|has been|have been)\s+(?:now\s+)?(?:complete|completed|resolved|closed|received|sorted|done|in hand|taken care of)\b|\bno longer\s+(?:outstanding|overdue|pending|needed|required|awaited)\b|\ball\s+set\b/i;
/** Future, negated or requesting language, so a receive/complete word is not a claim that it already happened. */
const STILL_WAITING = /\bnot\b|n't|\bno\b|\byet\b|\bstill\b|\bwaiting\b|\bawait|\bonce\b|\bwhen\b|\bexpect|\bhop(?:e|ing)|\blook(?:ing)?\s+forward|\bto receive\b|\bas soon as\b|\bplease\b|\bcould you\b|\bcan you\b|\bwould you\b|\bwill\b/i;
const ASKS = /\b(?:please|could you|can you|would you|will you|let me know|let us know|may I ask|I(?:'d| would) appreciate|confirm|provide|respond|reply|send|share|submit)\b/i;
const COPIED = /\b(?:cc|cc'?d|cc'?ing|copied|copying|loop(?:ed|ing)? in)\b/i;
const ASKS_FOR_DATE = /\bdates?\b|\bwhen\b/i;
const sentences = (text: string) => text.split(/(?<=[.?!])\s+|\n+/).filter(Boolean);

type Part = [name: string, text: string];
const outsideItems = (c: EmailContent): Part[] => [["subject", c.subject], ["opening", c.opening], ["closing", c.closing]];
const allParts = (c: EmailContent): Part[] => [...outsideItems(c), ...c.items.map((i): Part => [i.itemId, i.text])];
const allText = (c: EmailContent) => allParts(c).map(([, text]) => text).join("\n");
const label = (part: string) => (["subject", "opening", "closing"].includes(part) ? `The ${part}` : part);

function checkItems(content: EmailContent, facts: EmailFacts): string[] {
  const problems: string[] = content.subject.trim() ? [] : ["The subject is empty."];
  for (const item of facts.items) {
    const lines = content.items.filter((l) => l.itemId === item.id);
    if (lines.length === 0) problems.push(`${item.id} (${item.item}) is missing.`);
    if (lines.length > 1) problems.push(`${item.id} appears more than once.`);
    for (const { text } of lines) {
      if (!includes(text, item.item)) problems.push(`${item.id} must name the item exactly: "${item.item}".`);
      if (!includes(text, item.project)) problems.push(`${item.id} must name its project: ${item.project}.`);
    }
  }
  for (const line of content.items) {
    if (!facts.items.some((i) => i.id === line.itemId)) problems.push(`${line.itemId || "One item"} does not belong in this email.`);
  }
  return problems;
}

function checkDates(content: EmailContent, facts: EmailFacts): string[] {
  const problems: string[] = [];
  for (const line of content.items) {
    const item = facts.items.find((i) => i.id === line.itemId);
    if (!item?.dateDue) continue;
    const due = item.dateDue;
    const found = findDates(line.text);
    const inNotes = findDates(item.notes);
    const known = [due, item.dateRequested, item.lastReminder].filter((d) => d !== null);

    if (!found.some((d) => sameDate(d, due))) problems.push(`${item.id} must give its due date, ${due}.`);
    for (const date of found) {
      const fromData = known.some((k) => sameDate(date, k));
      const fromNotes = inNotes.some((n) => n.monthDay === date.monthDay && (date.year === null || date.year === n.year));
      if (!fromData && !fromNotes) {
        problems.push(`${item.id} mentions ${date.text}, which is not in the data for that item.`);
      } else if (/\bdue(?: date)?(?: \w+){0,2} ?$/i.test(line.text.slice(0, date.index)) && !sameDate(date, due)) {
        problems.push(`${item.id} was due ${due}, not ${date.text}.`);
      }
    }
  }
  for (const [part, text] of outsideItems(content)) {
    for (const date of findDates(text)) problems.push(`The ${part} mentions ${date.text}. Dates belong with their item.`);
  }
  for (const [part, text] of allParts(content)) {
    const item = facts.items.find((i) => i.id === part);
    const source = item ? sourceText(item) : "";
    for (const [vague] of text.matchAll(VAGUE_DATE)) {
      if (!includes(source, vague)) problems.push(`${label(part)} says "${vague}", which is not a date from the data.`);
    }
  }
  return problems;
}

function checkBlocking(content: EmailContent, facts: EmailFacts): string[] {
  if (facts.stage !== "escalate") return [];
  return facts.items
    .filter((i) => i.blocking && !content.items.some((l) => l.itemId === i.id && includes(l.text, i.blocking)))
    .map((i) => `${i.id} must say it is holding up: ${i.blocking}.`);
}

function checkPeople(content: EmailContent, facts: EmailFacts): string[] {
  const text = allText(content);
  const copied = facts.stage === "escalate" ? facts.escalation : null;
  const allowed = [facts.to.name, facts.sender, ...facts.otherRequesters, copied?.name];
  const problems = facts.everyone
    .filter((name) => !allowed.includes(name) && includes(text, name))
    .map((name) => (name === facts.escalation?.name ? `${name} should only be named when escalating.` : `${name} has nothing to do with this email.`));
  if (!copied && COPIED.test(text)) problems.push("It says someone is copied, but nobody is.");
  return problems;
}

const sourceText = (i: OverdueItem) =>
  [i.item, i.project, i.type, i.owedBy, i.organisation, i.requestedBy, i.blocking, i.notes].join(" ");

function checkInvented(content: EmailContent, facts: EmailFacts): string[] {
  const problems = new Set<string>();
  const people = [facts.to.name, facts.to.organisation, facts.sender, ...facts.otherRequesters, facts.escalation?.name ?? ""].join(" ");

  for (const [part, original] of allParts(content)) {
    const own = facts.items.find((i) => i.id === part);
    const known = new Set(words([people, ...(own ? [own] : facts.items).map(sourceText)].join(" ")));
    const allowedNumber = String(own ? own.daysLate : facts.items.length);
    const text = original.replace(DATE, " ");

    const notes = (own ? [own] : facts.items).map((i) => i.notes).join(" ");
    for (const [claim, support, meaning] of CLAIMS) {
      if (claim.test(text.replace(/\u2019/g, "'")) && !support.test(notes)) problems.add(`${label(part)} says someone ${meaning}, but no note supports that.`);
    }
    for (const word of words(text)) {
      if (MONEY.test(word) && !known.has(word)) problems.add(`${label(part)} mentions money ("${word}"), which is not in the data.`);
    }
    if (CONTACT_DETAIL.test(text)) problems.add(`${label(part)} has a link, address, amount or phone number that is not in the data.`);
    for (const word of words(text)) {
      const value = NUMBER_WORDS.indexOf(word) > 1 ? String(NUMBER_WORDS.indexOf(word)) : word;
      if (/^\d/.test(value) && !known.has(word) && value !== allowedNumber) {
        problems.add(`${label(part)} uses the number "${word}", which is not in the data.`);
      }
    }
    // A capital letter in the middle of a line is a name, so it must come from the data.
    for (const [, name = ""] of text.matchAll(/(?<=[\p{Ll}\p{N},;)][^\S\n]+)(\p{Lu}[\p{L}'\u2019]+)/gu)) {
      if (!words(name).every((w) => known.has(w.replace(/'(?:s|m|d|ll|ve)?$/, "")) || known.has(w.replace(/s$/, "")) || /^i'/.test(w))) {
        problems.add(`${label(part)} mentions "${name}", which is not in the data.`);
      }
    }
  }
  return [...problems];
}

function checkStage(content: EmailContent, facts: EmailFacts): string[] {
  const text = allText(content);
  const problems = outsideItems(content).filter(([, value]) => !value.trim()).map(([part]) => `The ${part} is empty.`);
  const request = sentences(content.closing.replace(/\u2019/g, "'"));
  if (!request.some((s) => ASKS.test(s) && (facts.stage === "friendly" || ASKS_FOR_DATE.test(s)))) {
    problems.push(facts.stage === "friendly" ? "The closing must ask for the item." : "The closing must ask for a delivery date.");
  }
  if (CONTRADICTS.test(text.replace(/\u2019/g, "'"))) problems.push("It tells the reader that no action is needed.");
  if (THREAT.test(text)) problems.push("It threatens a consequence that nobody asked for.");
  if (COUNTED_REMINDER.test(text)) problems.push("It counts reminders. Leave the count out.");
  for (const sentence of sentences(text.replace(/\u2019/g, "'"))) {
    if (ALREADY_HERE.test(sentence) && !STILL_WAITING.test(sentence)) {
      problems.push("It says an item has already arrived, but it is still outstanding.");
      break;
    }
  }
  return problems;
}

export function checkEmail(content: EmailContent, facts: EmailFacts): Check[] {
  const results: [Check["id"], string, string[]][] = [
    ["items", "Every item is there once", checkItems(content, facts)],
    ["dates", "Dates match each item", checkDates(content, facts)],
    ["blocking", "Says what is held up", checkBlocking(content, facts)],
    ["people", "Only the right people are named", checkPeople(content, facts)],
    ["invented", "No made-up claims, names or numbers", checkInvented(content, facts)],
    ["stage", "Request fits the stage", checkStage(content, facts)],
  ];
  return results
    .filter(([id]) => id !== "blocking" || facts.stage === "escalate")
    .map(([id, text, problems]) => ({ id, label: text, passed: problems.length === 0, problems }));
}

/** Everyday words for a reminder. A sentence with other words is pointed out to the manager. */
const EVERYDAY = new Set(
  `able about above affect affecting after again ahead all allow along already also although always and any appreciate are around arrange arrive ask asked asking attention available avoid aware back because been before behind being best both bring busy but came can chance check clear close closed come coming complete completed concern concerned confirm confirming continue copied copy could current currently date dates deal delay delayed delays deliver delivered delivery depend depends did directly does done down due each earlier early either everyone everything expect expected expecting far few final find finish first following follow for forward from full further gentle get getting give given giving glad going good had happy has have having hear heads held hello help helpful here hold holding holds hope hoping how however important into issue issues item items its just keep keeping kind know last late later let like list little look looking made make making matter matters may mean meet message might missed missing more most move moving much must need needed needs new next nice not note now off once one only open other our out outstanding over overdue part passed past pending people pick plan planned planning please point possible prevent preventing project projects promised proceed progress provide quick quickly raise raising reach ready realise realize receive received recent regards remain remains remind reminder reply request requested require required resolve respond response rest review right running schedule see send sending sent serious several share should since slip slipped slipping some soon sorry still sure take taking team than thank thanks that the their them then there these they thing things this those though through time timeline to together too touch track try trying two under understand understanding unable until unfortunately up update updates upon us use very visibility wait waiting want was way week well went were what when where whether which while will wish with without work working would yet you your yours`.split(/\s+/),
);
const root = (word: string) => word.replace(/'\w*$/, "").replace(/(?:ing|ed|es|ly|s|d|e)$/, "");
const EVERYDAY_ROOTS = new Set([...EVERYDAY].map(root));

/** Sentences the check cannot fully confirm, so the manager should read them closely. */
export function toReadClosely(content: EmailContent, facts: EmailFacts): string[] {
  const people = [facts.to.name, facts.to.organisation, facts.sender, ...facts.otherRequesters, facts.escalation?.name ?? ""].join(" ");
  const known = new Set(words([people, ...facts.items.map(sourceText)].join(" ")).map(root));
  return allParts(content).slice(1).flatMap(([, text]) => sentences(text)).filter((sentence) =>
    words(sentence.replace(DATE, " ")).some((w) => w.length > 3 && !NUMBER_WORDS.includes(w) && !EVERYDAY_ROOTS.has(root(w)) && !known.has(root(w))),
  );
}

export const problemsIn = (checks: Check[]) => checks.flatMap((c) => c.problems);
