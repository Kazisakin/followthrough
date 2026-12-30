import ExcelJS from "exceljs";
import { isISODate } from "./dates.js";
import type { Contact, ISODate, Item, Register } from "./types.js";

/** A problem with the file that the user can fix. The message is shown as it is. */
export class ImportError extends Error {}

const REGISTER_COLUMNS = {
  id: "Item ID", project: "Project", item: "Item", type: "Type", owedBy: "Owed by",
  organisation: "Organisation", partyType: "Party type", email: "Email", requestedBy: "Requested by",
  dateRequested: "Date requested", dateDue: "Date due", status: "Status", dateReceived: "Date received",
  remindersSent: "Reminders sent", lastReminder: "Last reminder", priority: "Priority",
  blocking: "Blocking", notes: "Notes",
} as const satisfies Record<keyof Item, string>;

const CONTACT_COLUMNS = {
  name: "Name", organisation: "Organisation", partyType: "Party type", email: "Email",
  escalationName: "Escalation contact", escalationEmail: "Escalation email",
} as const satisfies Record<keyof Contact, string>;

function text(cell: ExcelJS.Cell): string {
  const value = cell.value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(cell.text ?? "").trim();
}

function date(cell: ExcelJS.Cell): ISODate | null {
  const value = text(cell);
  if (!value) return null;
  if (!isISODate(value)) throw new ImportError(`Cell ${cell.address} in "${cell.worksheet.name}" is not a valid date: "${value.slice(0, 40)}". Use YYYY-MM-DD.`);
  return value;
}

function count(cell: ExcelJS.Cell): number {
  const value = Number(text(cell) || 0);
  if (!Number.isInteger(value) || value < 0) throw new ImportError(`Cell ${cell.address} in "${cell.worksheet.name}" must be a whole number.`);
  return value;
}

function sheet(book: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const found = book.getWorksheet(name);
  if (!found) throw new ImportError(`The file has no "${name}" tab.`);
  return found;
}

function columnsOf<K extends string>(ws: ExcelJS.Worksheet, wanted: Record<K, string>): Record<K, number> {
  const headers = new Map<string, number>();
  ws.getRow(1).eachCell((cell, n) => headers.set(text(cell).toLowerCase(), n));
  const missing = Object.values<string>(wanted).filter((h) => !headers.has(h.toLowerCase()));
  if (missing.length) throw new ImportError(`The "${ws.name}" tab is missing: ${missing.join(", ")}.`);
  return Object.fromEntries(
    Object.entries<string>(wanted).map(([key, header]) => [key, headers.get(header.toLowerCase())!]),
  ) as Record<K, number>;
}

async function open(file: Buffer): Promise<ExcelJS.Workbook> {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(file as unknown as ArrayBuffer);
  } catch {
    throw new ImportError("This file could not be opened. Upload an .xlsx Excel file.");
  }
  return book;
}

export async function readRegister(file: Buffer): Promise<Register> {
  const book = await open(file);

  const register = sheet(book, "Register");
  const rc = columnsOf(register, REGISTER_COLUMNS);
  const items: Item[] = [];
  register.eachRow((row, n) => {
    if (n === 1 || !text(row.getCell(rc.id))) return;
    const t = (key: keyof typeof rc) => text(row.getCell(rc[key]));
    items.push({
      id: t("id"), project: t("project"), item: t("item"), type: t("type"), owedBy: t("owedBy"),
      organisation: t("organisation"), partyType: t("partyType"), email: t("email"), requestedBy: t("requestedBy"),
      dateRequested: date(row.getCell(rc.dateRequested)), dateDue: date(row.getCell(rc.dateDue)),
      status: t("status"), dateReceived: date(row.getCell(rc.dateReceived)),
      remindersSent: count(row.getCell(rc.remindersSent)), lastReminder: date(row.getCell(rc.lastReminder)),
      priority: t("priority"), blocking: t("blocking"), notes: t("notes"),
    });
  });
  if (items.length === 0) throw new ImportError('The "Register" tab has no items.');

  const people = sheet(book, "Contacts");
  const cc = columnsOf(people, CONTACT_COLUMNS);
  const contacts: Contact[] = [];
  people.eachRow((row, n) => {
    if (n === 1 || !text(row.getCell(cc.name))) return;
    const t = (key: keyof typeof cc) => text(row.getCell(cc[key]));
    contacts.push({
      name: t("name"), organisation: t("organisation"), partyType: t("partyType"), email: t("email"),
      escalationName: t("escalationName"), escalationEmail: t("escalationEmail"),
    });
  });

  const rules = new Map<string, ExcelJS.Cell>();
  sheet(book, "Settings").eachRow((row) => rules.set(text(row.getCell(1)).toLowerCase(), row.getCell(2)));
  const rule = (name: string) => {
    const cell = rules.get(name.toLowerCase());
    if (!cell || !text(cell)) throw new ImportError(`The "Settings" tab has no value for "${name}".`);
    return cell;
  };

  return {
    items,
    contacts,
    settings: {
      today: date(rule("Today"))!,
      daysBetweenReminders: count(rule("Days between reminders")),
      remindersBeforeEscalation: count(rule("Reminders before escalation")),
      headsUpDays: count(rule("Heads-up window (days)")),
    },
  };
}

/** Writes the changes into a copy of the original file, so its layout is kept. */
export async function writeRegister(original: Buffer, { items, contacts, settings }: Register): Promise<Buffer> {
  const book = await open(original);
  const set = (cell: ExcelJS.Cell, value: string | number | null) => {
    if (text(cell) === String(value ?? "")) return;
    const isDate = typeof value === "string" && isISODate(value);
    cell.value = isDate ? new Date(`${value}T00:00:00Z`) : value === "" ? null : value;
    // Cells share style objects, so copy the style before changing it.
    if (isDate) cell.style = { ...cell.style, numFmt: "yyyy-mm-dd" };
  };

  const register = sheet(book, "Register");
  const rc = columnsOf(register, REGISTER_COLUMNS);
  const byId = new Map(items.map((i) => [i.id, i]));
  register.eachRow((row, n) => {
    const item = n > 1 ? byId.get(text(row.getCell(rc.id))) : undefined;
    if (!item) return;
    for (const key of ["email", "dateDue", "status", "dateReceived", "remindersSent", "lastReminder", "notes"] as const) {
      set(row.getCell(rc[key]), item[key]);
    }
  });

  const people = sheet(book, "Contacts");
  const cc = columnsOf(people, CONTACT_COLUMNS);
  people.eachRow((row, n) => {
    const contact = n > 1 ? contacts.find((c) => c.name === text(row.getCell(cc.name))) : undefined;
    if (contact) set(row.getCell(cc.email), contact.email);
  });

  const values: Record<string, string | number> = {
    today: settings.today,
    "days between reminders": settings.daysBetweenReminders,
    "reminders before escalation": settings.remindersBeforeEscalation,
    "heads-up window (days)": settings.headsUpDays,
  };
  sheet(book, "Settings").eachRow((row) => {
    const value = values[text(row.getCell(1)).toLowerCase()];
    if (value !== undefined) set(row.getCell(2), value);
  });
  return Buffer.from(await book.xlsx.writeBuffer());
}
