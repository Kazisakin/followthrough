/** Dates are plain "YYYY-MM-DD" text, so time zones can never shift a day. */
export type ISODate = string;

export type Status = "Open" | "Received" | "Cancelled";

export interface Item {
  id: string;
  project: string;
  item: string;
  type: string;
  owedBy: string;
  organisation: string;
  partyType: string;
  email: string;
  requestedBy: string;
  dateRequested: ISODate | null;
  dateDue: ISODate | null;
  status: string;
  dateReceived: ISODate | null;
  remindersSent: number;
  lastReminder: ISODate | null;
  priority: string;
  blocking: string;
  notes: string;
}

export interface Contact {
  name: string;
  organisation: string;
  partyType: string;
  email: string;
  escalationName: string;
  escalationEmail: string;
}

export interface Settings {
  today: ISODate;
  daysBetweenReminders: number;
  remindersBeforeEscalation: number;
  headsUpDays: number;
}

export interface Register {
  items: Item[];
  contacts: Contact[];
  settings: Settings;
}

/** Stage of an overdue item, from mildest to strongest. */
export type Stage = "wait" | "friendly" | "firm" | "escalate";
export type SendStage = Exclude<Stage, "wait">;

export interface Issue {
  code: string;
  message: string;
  /** What the manager can do about it. */
  fix: string;
  itemId?: string;
  person?: string;
  /** Held items stay on the overdue list but are left out of emails until fixed. */
  holdsItem: boolean;
}

export interface OverdueItem extends Item {
  daysLate: number;
  stage: Stage;
  held: boolean;
}

export interface PersonGroup {
  name: string;
  organisation: string;
  partyType: string;
  email: string;
  overdue: OverdueItem[];
  /** The items one email would cover right now. */
  toChase: OverdueItem[];
  stage: Stage;
  /** "fix" means a wrong detail has to be corrected first. */
  action: "email" | "call" | "wait" | "fix";
  /** The manager who approves and signs the email. */
  sender: string | null;
  otherRequesters: string[];
  escalation: { name: string; email: string } | null;
  needsReview: string[];
}
