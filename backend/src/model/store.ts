import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { readRegister } from "./excel.js";
import type { Draft, Run } from "./draft-types.js";
import type { Contact, Item, Register, Settings } from "./types.js";

const ITEM_COLUMNS = [
  "id", "project", "item", "type", "owedBy", "organisation", "partyType", "email", "requestedBy", "dateRequested",
  "dateDue", "status", "dateReceived", "remindersSent", "lastReminder", "priority", "blocking", "notes",
] as const satisfies readonly (keyof Item)[];
const CONTACT_COLUMNS = [
  "name", "organisation", "partyType", "email", "escalationName", "escalationEmail",
] as const satisfies readonly (keyof Contact)[];

interface Session {
  fileName: string;
  original: Buffer;
  register: Register;
}

export interface LogEntry {
  at: string;
  action: string;
}

/**
 * Keeps the work in a SQLite database. Every change is one transaction,
 * so a crash can never leave half a change behind.
 */
export class Store {
  private readonly db: DatabaseSync;
  private session: Session | null;

  constructor(file = ":memory:") {
    if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS upload (id INTEGER PRIMARY KEY CHECK (id = 1), fileName TEXT NOT NULL, original BLOB NOT NULL, settings TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS items (row INTEGER PRIMARY KEY, ${ITEM_COLUMNS.join(", ")});
      CREATE TABLE IF NOT EXISTS contacts (row INTEGER PRIMARY KEY, ${CONTACT_COLUMNS.join(", ")});
      CREATE TABLE IF NOT EXISTS runs (row INTEGER PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS drafts (person TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS log (row INTEGER PRIMARY KEY, at TEXT NOT NULL, action TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS read_notifications (id TEXT PRIMARY KEY);
    `);
    // Drafts are only a saved copy, so ones from an older version are dropped.
    this.db.exec("DELETE FROM drafts WHERE json_extract(data, '$.run') IS NULL");
    this.session = this.read();
  }

  get current(): Session | null {
    return this.session;
  }

  get log(): LogEntry[] {
    return this.db.prepare("SELECT at, action FROM log ORDER BY row DESC LIMIT 200").all().map((r) => ({ at: String(r.at), action: String(r.action) }));
  }

  get readNotifications(): Set<string> {
    return new Set(this.db.prepare("SELECT id FROM read_notifications").all().map((r) => String(r.id)));
  }

  markRead(ids: string[]): void {
    const add = this.db.prepare("INSERT OR IGNORE INTO read_notifications (id) VALUES (?)");
    this.transaction(() => ids.forEach((id) => add.run(id)));
  }

  async load(fileName: string, original: Buffer, action = `Loaded ${fileName}`): Promise<void> {
    this.commit({ fileName, original, register: await readRegister(original) }, action, true);
  }

  /** Puts everything back to how it was in the uploaded file. */
  async reset(): Promise<void> {
    if (this.session) await this.load(this.session.fileName, this.session.original, "Reset to the uploaded file");
  }

  /** Applies a change to a copy, saves it, and only then makes it current. */
  change(action: string, edit: (register: Register) => void): void {
    if (!this.session) return;
    const register = structuredClone(this.session.register);
    edit(register);
    this.commit({ ...this.session, register }, action);
  }

  draft(person: string): Draft | null {
    const row = this.db.prepare("SELECT data FROM drafts WHERE person = ?").get(person);
    return row ? (JSON.parse(String(row.data)) as Draft) : null;
  }

  /** Every email Claude has written since the file was loaded. */
  get runs(): Run[] {
    return this.db.prepare("SELECT data FROM runs ORDER BY row").all().map((r) => JSON.parse(String(r.data)) as Run);
  }

  /** Adds a brand-new contact. */
  addContact(contact: Contact): void {
    this.change(`Added contact ${contact.name}`, (register) => { register.contacts.push(contact); });
  }

  /** Changes a contact's details. A new email also updates that person's items, so the whole app agrees. */
  updateContact(name: string, fields: Partial<Omit<Contact, "name" | "partyType">>): void {
    this.change(`Updated contact ${name}`, (register) => {
      const contact = register.contacts.find((c) => c.name === name);
      if (contact) Object.assign(contact, fields);
      if (fields.email !== undefined) for (const item of register.items) if (item.owedBy === name) item.email = fields.email;
    });
  }

  saveDraft(draft: Draft, action: string, isNewRun = false): void {
    this.transaction(() => {
      if (isNewRun) this.db.prepare("INSERT INTO runs (data) VALUES (?)").run(JSON.stringify(draft.run));
      this.db.prepare("INSERT OR REPLACE INTO drafts (person, data) VALUES (?, ?)").run(draft.person, JSON.stringify(draft));
      this.addLog(action);
    });
  }

  private addLog(action: string): void {
    // Typing saves every few seconds, so the same action in a row is kept once.
    const last = this.db.prepare("SELECT row, action FROM log ORDER BY row DESC LIMIT 1").get();
    if (last?.action === action) {
      this.db.prepare("UPDATE log SET at = ? WHERE row = ?").run(new Date().toISOString(), last.row!);
      return;
    }
    this.db.prepare("INSERT INTO log (at, action) VALUES (?, ?)").run(new Date().toISOString(), action);
  }

  private transaction(work: () => void): void {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      work();
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  private commit(next: Session, action: string, clearDrafts = false): void {
    const { items, contacts, settings } = next.register;
    this.transaction(() => {
      if (clearDrafts) this.db.exec("DELETE FROM drafts; DELETE FROM runs; DELETE FROM read_notifications;");
      this.db.exec("DELETE FROM items; DELETE FROM contacts;");
      this.db
        .prepare("INSERT OR REPLACE INTO upload (id, fileName, original, settings) VALUES (1, ?, ?, ?)")
        .run(next.fileName, next.original, JSON.stringify(settings));
      const addItem = this.db.prepare(`INSERT INTO items (${ITEM_COLUMNS.join(", ")}) VALUES (${ITEM_COLUMNS.map(() => "?").join(", ")})`);
      for (const item of items) addItem.run(...ITEM_COLUMNS.map((c) => item[c]));
      const addContact = this.db.prepare(`INSERT INTO contacts (${CONTACT_COLUMNS.join(", ")}) VALUES (${CONTACT_COLUMNS.map(() => "?").join(", ")})`);
      for (const contact of contacts) addContact.run(...CONTACT_COLUMNS.map((c) => contact[c]));
      this.addLog(action);
    });
    this.session = next;
  }

  private read(): Session | null {
    const upload = this.db.prepare("SELECT fileName, original, settings FROM upload").get();
    if (!upload) return null;
    return {
      fileName: String(upload.fileName),
      original: Buffer.from(upload.original as Uint8Array),
      register: {
        items: this.db.prepare(`SELECT ${ITEM_COLUMNS.join(", ")} FROM items ORDER BY row`).all().map((r) => ({ ...r })) as unknown as Item[],
        contacts: this.db.prepare(`SELECT ${CONTACT_COLUMNS.join(", ")} FROM contacts ORDER BY row`).all().map((r) => ({ ...r })) as unknown as Contact[],
        settings: JSON.parse(String(upload.settings)) as Settings,
      },
    };
  }

  close(): void {
    this.db.close();
  }
}
