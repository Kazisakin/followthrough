import { isOpen, isOverdue, stageOf } from "./rules.js";
import type { Issue, Register } from "./types.js";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KNOWN_STATUS = ["Open", "Received", "Cancelled"];

/** Finds missing or wrong details. It reports them and never guesses a value. */
export function findIssues({ items, contacts, settings }: Register): Issue[] {
  const issues: Issue[] = [];
  const seen = new Set<string>();
  const add = (issue: Omit<Issue, "holdsItem">, holdsItem = false) => issues.push({ ...issue, holdsItem });

  for (const item of items) {
    const at = { itemId: item.id, person: item.owedBy };
    if (seen.has(item.id)) add({ ...at, code: "duplicate_id", message: `${item.id} appears more than once.`, fix: "Give each item its own ID in the Excel file." }, true);
    seen.add(item.id);

    if (!KNOWN_STATUS.includes(item.status)) {
      add({ ...at, code: "unknown_status", message: `${item.id} has the status "${item.status || "blank"}".`, fix: "Use Open, Received or Cancelled." });
    }
    if (!isOpen(item)) continue;

    if (!item.owedBy) add({ ...at, code: "no_owner", message: `${item.id} does not say who owes it.`, fix: "Add the person's name." }, true);
    if (!item.requestedBy) add({ ...at, code: "no_requester", message: `${item.id} does not say who asked for it.`, fix: "Add the requester, who approves the email." }, true);
    if (!item.dateDue) add({ ...at, code: "no_due_date", message: `${item.id} has no due date.`, fix: "Add a due date." }, true);
    if (item.dateDue && item.dateRequested && item.dateDue < item.dateRequested) {
      add({ ...at, code: "due_before_requested", message: `${item.id} was due ${item.dateDue}, before it was requested on ${item.dateRequested}.`, fix: "Correct the due date." }, true);
    }
    if (item.remindersSent > 0 && !item.lastReminder) {
      add({ ...at, code: "no_last_reminder", message: `${item.id} has ${item.remindersSent} reminders sent but no last reminder date.`, fix: "Add the last reminder date." }, true);
    }
    if (item.lastReminder && item.lastReminder > settings.today) {
      add({ ...at, code: "future_reminder", message: `${item.id} has a last reminder after today (${item.lastReminder}).`, fix: "Correct the last reminder date." }, true);
    }
  }

  const openPeople = [...new Set(items.filter(isOpen).map((i) => i.owedBy).filter(Boolean))];
  for (const person of openPeople) {
    const mine = items.filter((i) => isOpen(i) && i.owedBy === person);
    const contact = contacts.find((c) => c.name === person);
    const email = contact?.email || mine[0]!.email;
    if (!contact) add({ person, code: "unknown_contact", message: `${person} is not in the Contacts tab.`, fix: "Add this person to Contacts." });
    if (!email) add({ person, code: "no_email", message: `${person} has no email address.`, fix: "Add an email address, or phone them." });
    else if (!EMAIL.test(email)) add({ person, code: "bad_email", message: `${person}'s email address "${email}" is not valid.`, fix: "Correct the email address." });

    const mismatch = mine.find((i) => contact?.email && i.email && i.email.toLowerCase() !== contact.email.toLowerCase());
    if (mismatch) add({ person, itemId: mismatch.id, code: "email_mismatch", message: `${mismatch.id} and Contacts list different emails for ${person}.`, fix: "Check which address is right. The Contacts one is used." });

    const escalating = mine.some((i) => isOverdue(i, settings) && stageOf(i, settings) === "escalate");
    if (escalating && !(contact?.escalationName && contact.escalationEmail)) {
      add({ person, code: "no_escalation", message: `${person} needs escalating, but nobody is listed to escalate to.`, fix: "Decide who to copy, or approve without a copy." });
    }
  }
  return issues;
}
