import { daysBetween } from "./dates.js";
import { EMAIL, findIssues } from "./issues.js";
import type { Issue, Item, OverdueItem, PersonGroup, Register, SendStage, Settings, Stage } from "./types.js";

const STRENGTH: Record<Stage, number> = { wait: 0, friendly: 1, firm: 2, escalate: 3 };

export const isOpen = (item: Item) => item.status === "Open";

/** Overdue means open and due before today. Due today is not overdue. */
export function isOverdue(item: Item, settings: Settings): boolean {
  return isOpen(item) && item.dateDue !== null && item.dateDue < settings.today;
}

/** The reminder stage of an overdue item, using the rules in the Settings tab. */
export function stageOf(item: Item, settings: Settings): Stage {
  if (item.remindersSent === 0) return "friendly";
  if (!item.lastReminder) return "wait";
  if (daysBetween(item.lastReminder, settings.today) < settings.daysBetweenReminders) return "wait";
  return item.remindersSent >= settings.remindersBeforeEscalation ? "escalate" : "firm";
}

export function highestStage(items: OverdueItem[]): Stage {
  return items.reduce<Stage>((top, i) => (STRENGTH[i.stage] > STRENGTH[top] ? i.stage : top), "wait");
}

/** The manager who asked for the most urgent item sends the one email. */
function pickSender(items: OverdueItem[]): string | null {
  const [first] = [...items].sort((a, b) => STRENGTH[b.stage] - STRENGTH[a.stage] || b.daysLate - a.daysLate);
  return first?.requestedBy || null;
}

function groupByPerson(overdue: OverdueItem[], register: Register): PersonGroup[] {
  const people = new Map<string, OverdueItem[]>();
  for (const item of overdue) people.set(item.owedBy, [...(people.get(item.owedBy) ?? []), item]);

  return [...people].map(([name, items]) => {
    const contact = register.contacts.find((c) => c.name === name);
    const email = contact?.email || items[0]!.email;
    const toChase = items.filter((i) => i.stage !== "wait" && !i.held);
    const stage = highestStage(toChase);
    const sender = pickSender(toChase);
    const escalation =
      contact?.escalationName && contact.escalationEmail
        ? { name: contact.escalationName, email: contact.escalationEmail }
        : null;

    const needsReview: string[] = [];
    if (stage === "escalate" && !escalation) needsReview.push(`Nobody is listed to escalate to for ${name}.`);
    if (stage === "escalate" && escalation && escalation.name === sender) {
      needsReview.push(`The escalation contact, ${escalation.name}, is also the sender.`);
    }

    let action: PersonGroup["action"] = "email";
    if (toChase.length === 0) action = items.some((i) => i.held) ? "fix" : "wait";
    else if (!email) action = "call";
    else if (!EMAIL.test(email) || items.some((i) => i.email && i.email.toLowerCase() !== email.toLowerCase())) action = "fix";

    return {
      name,
      organisation: items[0]!.organisation,
      partyType: items[0]!.partyType,
      email,
      overdue: items,
      toChase,
      stage,
      action,
      sender,
      otherRequesters: [...new Set(toChase.map((i) => i.requestedBy))].filter((r) => r && r !== sender),
      escalation,
      needsReview,
    };
  });
}

export interface Analysis {
  totals: {
    items: number;
    overdue: number;
    stages: Record<Stage, number>;
    peopleOverdue: number;
    emails: number;
    calls: number;
  };
  projects: { name: string; overdue: OverdueItem[] }[];
  people: PersonGroup[];
  headsUp: Item[];
  issues: Issue[];
}

export function analyse(register: Register): Analysis {
  const { items, settings } = register;
  const issues = findIssues(register);
  const heldIds = new Set(issues.filter((i) => i.holdsItem).map((i) => i.itemId));

  const overdue: OverdueItem[] = items
    .filter((i) => isOverdue(i, settings))
    .map((i) => ({
      ...i,
      daysLate: daysBetween(i.dateDue!, settings.today),
      stage: stageOf(i, settings),
      held: heldIds.has(i.id),
    }))
    .sort((a, b) => b.daysLate - a.daysLate);

  const people = groupByPerson(overdue, register).sort(
    (a, b) => STRENGTH[b.stage] - STRENGTH[a.stage] || b.overdue.length - a.overdue.length,
  );
  const stages: Record<Stage, number> = { wait: 0, friendly: 0, firm: 0, escalate: 0 };
  for (const item of overdue) stages[item.stage]++;

  const projects = [...new Set(overdue.map((i) => i.project))]
    .map((name) => ({ name, overdue: overdue.filter((i) => i.project === name) }))
    .sort((a, b) => b.overdue.length - a.overdue.length || a.name.localeCompare(b.name));

  return {
    totals: {
      items: items.length,
      overdue: overdue.length,
      stages,
      peopleOverdue: people.length,
      emails: people.filter((p) => p.action === "email").length,
      calls: people.filter((p) => p.action === "call").length,
    },
    projects,
    people,
    headsUp: items.filter((i) => {
      if (!isOpen(i) || !i.dateDue) return false;
      const days = daysBetween(settings.today, i.dateDue);
      return days >= 0 && days <= settings.headsUpDays;
    }),
    issues,
  };
}

export type { SendStage };
