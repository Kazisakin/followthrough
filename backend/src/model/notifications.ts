import { findDates } from "./checker.js";
import { daysBetween } from "./dates.js";
import type { Analysis } from "./rules.js";
import type { ISODate, Issue, Item, Settings } from "./types.js";

export interface Notification {
  /** Made from the facts, so a changed fact makes a new, unread notification. */
  id: string;
  kind: "promise" | "date" | "phone" | "copy" | "problem" | "blocked" | "send" | "due" | "remind";
  /** "now" needs the manager today. "soon" is only a heads-up. */
  when: "now" | "soon";
  title: string;
  text: string;
  person: string | null;
  /** Set when the missing detail can be typed in here. */
  fix: { itemId: string; field: "dateDue" | "email" } | null;
}

export interface EmailState {
  person: string;
  state: "approved" | "blocked";
}

const spoken = (iso: ISODate) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const plusDays = (iso: ISODate, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** "Revised grading plan, sheet C-201" becomes "Revised grading plan". */
const short = (item: Item) => item.item.split(/,| \(/)[0]!;

function dayName(date: ISODate, today: ISODate): string {
  const days = daysBetween(today, date);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : `on ${spoken(date)}`;
}

/** The latest date in a note such as "Promised for Dec 11, then Dec 18". */
export function promisedDate(notes: string, today: ISODate): ISODate | null {
  const dates = [...notes.matchAll(/promised (?:for|by) ([^.;]*)/gi)].flatMap(([, part]) =>
    findDates(part!).map(({ monthDay, year }) => {
      if (year) return `${year}-${monthDay}`;
      // With no year given, it is the one nearest to today.
      const thisYear = Number(today.slice(0, 4));
      const options = [thisYear - 1, thisYear, thisYear + 1].map((y) => `${y}-${monthDay}`);
      return options.sort((a, b) => Math.abs(daysBetween(today, a)) - Math.abs(daysBetween(today, b)))[0]!;
    }),
  );
  return dates.sort().at(-1) ?? null;
}

function fromIssue(issue: Issue, item: Item | undefined, emailItem: Item | undefined): Omit<Notification, "id" | "when"> {
  const person = issue.person || null;
  const dateFix = item && { itemId: item.id, field: "dateDue" as const };
  const emailFix = emailItem ? { itemId: emailItem.id, field: "email" as const } : null;
  switch (issue.code) {
    case "no_due_date":
      return { kind: "date", person, fix: dateFix ?? null, title: `${short(item!)} has no due date`, text: `${person} owes it for ${item!.project}. Add a date so it can be tracked.` };
    case "due_before_requested":
      return {
        kind: "date", person, fix: dateFix ?? null, title: `${short(item!)} has a wrong due date`,
        text: `It says due ${spoken(item!.dateDue!)}, but it was only asked for on ${spoken(item!.dateRequested!)}. It stays out of emails until you correct it.`,
      };
    case "no_email":
      return { kind: "phone", person, fix: emailFix, title: `Phone ${person}`, text: "There is no email address in the file. Call, or add an address." };
    case "bad_email":
    case "email_mismatch":
      return { kind: "problem", person, fix: emailFix, title: issue.message, text: issue.fix };
    case "no_escalation":
      return { kind: "copy", person, fix: null, title: `Nobody to copy for ${person}`, text: "This email should copy a manager, but the file lists none. Read it closely before you approve it." };
    default:
      return { kind: "problem", person, fix: null, title: issue.message, text: `${issue.fix} Change it in the Excel file and load it again.` };
  }
}

/** Everything worth telling the manager today. Each one comes from the data, never from Claude. */
export function findNotifications(analysis: Analysis, items: Item[], settings: Settings, emails: EmailState[]): Notification[] {
  const { today } = settings;
  const list: Notification[] = [];
  const overdue = analysis.people.flatMap((p) => p.overdue);
  const names = (state: EmailState["state"]) => emails.filter((e) => e.state === state).map((e) => e.person);

  const blocked = names("blocked");
  if (blocked.length) {
    list.push({
      id: `blocked:${blocked.join()}`, kind: "blocked", when: "now", person: blocked[0]!, fix: null,
      title: `${blocked.length === 1 ? `The email to ${blocked[0]} has` : `${blocked.length} emails have`} a wrong fact`,
      text: "The fact check blocked it. Edit the email or rewrite it.",
    });
  }
  const approved = names("approved");
  if (approved.length) {
    list.push({
      id: `send:${approved.join()}`, kind: "send", when: "now", person: approved[0]!, fix: null,
      title: `${approved.length === 1 ? "1 approved email is" : `${approved.length} approved emails are`} ready to send`,
      text: "Copy it into your own email app, then record the reminder here.",
    });
  }

  for (const item of overdue) {
    const date = promisedDate(item.notes, today);
    if (!date) continue;
    const days = daysBetween(today, date);
    if (days < 0) {
      list.push({ id: `promise:${item.id}:${date}`, kind: "promise", when: "now", person: item.owedBy, fix: null, title: `${item.owedBy} missed a promised date`, text: `${short(item)} was promised for ${spoken(date)}.` });
    } else if (days <= settings.headsUpDays) {
      list.push({ id: `promise:${item.id}:${date}`, kind: "due", when: "soon", person: item.owedBy, fix: null, title: `${short(item)} is promised for ${dayName(date, today).replace("on ", "")}`, text: `By ${item.owedBy}, ${item.project}.` });
    }
  }

  for (const issue of analysis.issues) {
    const notice = fromIssue(issue, items.find((i) => i.id === issue.itemId), items.find((i) => i.owedBy === issue.person));
    list.push({ id: `${issue.code}:${issue.itemId ?? issue.person}:${issue.message}`, when: "now", ...notice });
  }

  for (const item of [...analysis.headsUp].sort((a, b) => a.dateDue!.localeCompare(b.dateDue!))) {
    list.push({ id: `due:${item.id}:${item.dateDue}`, kind: "due", when: "soon", person: item.owedBy, fix: null, title: `${short(item)} is due ${dayName(item.dateDue!, today)}`, text: `From ${item.owedBy}, ${item.project}.` });
  }

  for (const item of overdue.filter((i) => i.stage === "wait" && i.lastReminder)) {
    const next = plusDays(item.lastReminder!, settings.daysBetweenReminders);
    if (daysBetween(today, next) > settings.headsUpDays) continue;
    list.push({
      id: `remind:${item.id}:${next}`, kind: "remind", when: "soon", person: item.owedBy, fix: null,
      title: `You can remind ${item.owedBy} again ${dayName(next, today)}`,
      text: `About ${short(item)}. The last reminder was ${spoken(item.lastReminder!)}.`,
    });
  }
  return list;
}
