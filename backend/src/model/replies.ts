import type { ReplyUpdate } from "../ai/reply-reader.js";
import { findDates } from "./checker.js";
import { isISODate } from "./dates.js";
import type { Item } from "./types.js";

export interface Suggestion extends ReplyUpdate {
  item: string;
  project: string;
  /** Why the manager should look twice. Empty when the reply backs it up. */
  problems: string[];
}

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Every exact day named in the text, worked out in code. "Next week" is not an exact day. */
export function daysNamed(text: string, today: string): string[] {
  const days: string[] = [];
  for (const { monthDay, year } of findDates(text)) {
    const thisYear = Number(today.slice(0, 4));
    // With no year given, use the next time that day comes round.
    days.push(`${year ?? (monthDay >= today.slice(5) ? thisYear : thisYear + 1)}-${monthDay}`);
  }
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  for (const [, before, name] of text.toLowerCase().matchAll(/(\w+ )?\b((?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/g)) {
    if (before !== "next " && before !== "last ") days.push(addDays(today, (DAYS.indexOf(name!) - weekday + 7) % 7 || 7));
  }
  if (/\btomorrow\b/i.test(text)) days.push(addDays(today, 1));
  if (/\b(?:today|tonight)\b/i.test(text)) days.push(today);
  return days;
}

const flat = (text: string) => text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();

/** Checks Claude's reading against the reply itself. */
export function checkUpdates(updates: ReplyUpdate[], items: Item[], reply: string, today: string): Suggestion[] {
  return updates.flatMap((update) => {
    const item = items.find((i) => i.id === update.itemId);
    if (!item) return [];
    const problems: string[] = [];
    if (!update.quote.trim() || !flat(reply).includes(flat(update.quote))) problems.push("These exact words are not in the reply.");
    if (update.kind === "received" && /\b(?:will|'ll|going to|plan to|hope to|should be)\b/i.test(update.quote)) problems.push("It sounds like this has not been sent yet.");

    let date = update.kind === "promise" ? update.date : null;
    if (update.kind === "promise" && (!date || !isISODate(date) || !daysNamed(update.quote, today).includes(date))) {
      problems.push("The reply does not give an exact day. Enter the date yourself.");
      date = null;
    }
    return [{ ...update, date, item: item.item, project: item.project, problems }];
  });
}
