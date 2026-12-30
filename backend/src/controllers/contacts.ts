import { Router } from "express";
import { z } from "zod";
import { EMAIL } from "../model/issues.js";
import { analyse } from "../model/rules.js";
import type { Store } from "../model/store.js";
import type { Contact } from "../model/types.js";
import { HttpError } from "./errors.js";

const email = z.union([z.literal(""), z.email("Enter a valid email address.").max(200)]);
const text = z.string().trim().max(120);
const edit = z.strictObject({ organisation: text, email, escalationName: text, escalationEmail: email }).partial().refine((c) => Object.keys(c).length > 0, "Nothing to change.");
const add = z.strictObject({ name: z.string().trim().min(1, "Enter a name.").max(120), organisation: text.default(""), partyType: text.default(""), email: email.default(""), escalationName: text.default(""), escalationEmail: email.default("") });

export function contactView(store: Store) {
  if (!store.current) throw new HttpError(404, "Upload an Excel file first.");
  const { register } = store.current;
  const people = analyse(register).people;
  const names = [...new Set([...register.contacts.map((c) => c.name), ...register.items.map((i) => i.owedBy).filter(Boolean)])];
  return names.map((name) => {
    const contact = register.contacts.find((c) => c.name === name);
    const item = register.items.find((i) => i.owedBy === name);
    const group = people.find((p) => p.name === name);
    return {
      name,
      organisation: contact?.organisation || item?.organisation || "",
      partyType: contact?.partyType || item?.partyType || "",
      email: contact?.email || item?.email || "",
      escalation: contact?.escalationName && contact.escalationEmail ? { name: contact.escalationName, email: contact.escalationEmail } : null,
      escalationName: contact?.escalationName ?? "",
      escalationEmail: contact?.escalationEmail ?? "",
      inContacts: !!contact,
      lateCount: group?.overdue.length ?? 0,
      owes: (group?.overdue ?? []).map((o) => o.item),
      badEmail: !!(contact?.email || item?.email) && !EMAIL.test(contact?.email || item?.email || ""),
      items: register.items
        .filter((i) => i.owedBy === name)
        .map((i) => {
          const overdue = group?.overdue.find((o) => o.id === i.id);
          return {
            id: i.id,
            item: i.item,
            project: i.project,
            status: i.status,
            dateRequested: i.dateRequested,
            dateDue: i.dateDue,
            lastReminder: i.lastReminder,
            remindersSent: i.remindersSent,
            dateReceived: i.dateReceived,
            daysLate: overdue?.daysLate ?? null,
            stage: overdue?.stage ?? null,
          };
        }),
    };
  }).sort((a, b) => b.lateCount - a.lateCount || a.name.localeCompare(b.name));
}

export function contactRoutes(store: Store): Router {
  const router = Router();
  const register = () => {
    if (!store.current) throw new HttpError(404, "Upload an Excel file first.");
    return store.current.register;
  };

  router.get("/contacts", (_req, res) => {
    res.json(contactView(store));
  });

  router.post("/contacts", (req, res) => {
    const contact: Contact = add.parse(req.body);
    if (register().contacts.some((c) => c.name.toLowerCase() === contact.name.toLowerCase())) throw new HttpError(409, `${contact.name} is already a contact.`);
    store.addContact(contact);
    res.json(contactView(store));
  });

  router.patch("/contacts/:name", (req, res) => {
    const name = req.params.name;
    const fields = edit.parse(req.body);
    const reg = register();
    if (!reg.contacts.some((c) => c.name === name) && !reg.items.some((i) => i.owedBy === name)) throw new HttpError(404, "That person is not in the file.");
    // Someone who owes items but was never in Contacts is added, so the change sticks.
    if (!reg.contacts.some((c) => c.name === name)) {
      const item = reg.items.find((i) => i.owedBy === name);
      store.addContact({ name, organisation: item?.organisation ?? "", partyType: item?.partyType ?? "", email: item?.email ?? "", escalationName: "", escalationEmail: "" });
    }
    store.updateContact(name, fields);
    res.json(contactView(store));
  });

  return router;
}
