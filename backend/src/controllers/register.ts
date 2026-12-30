import { Router, type Request } from "express";
import multer from "multer";
import { z } from "zod";
import { isISODate } from "../model/dates.js";
import { ImportError, writeRegister } from "../model/excel.js";
import { analyse } from "../model/rules.js";
import type { Store } from "../model/store.js";
import { HttpError } from "./errors.js";

const isoDate = z.string().refine(isISODate, "Use a real date in the form YYYY-MM-DD.");

const itemChange = z.strictObject({
  status: z.enum(["Open", "Received"]).optional(),
  dateDue: isoDate.optional(),
  email: z.email("Enter a valid email address.").max(200).optional(),
}).refine((c) => Object.keys(c).length > 0, "Nothing to change.");

const settingsChange = z.strictObject({
  today: isoDate,
  daysBetweenReminders: z.number().int().min(1).max(90),
  remindersBeforeEscalation: z.number().int().min(1).max(20),
  headsUpDays: z.number().int().min(0).max(60),
}).partial();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

export function registerRoutes(store: Store): Router {
  const router = Router();
  const session = () => {
    if (!store.current) throw new HttpError(404, "Upload an Excel file first.");
    return store.current;
  };
  const view = () => {
    const { fileName, register } = session();
    return { fileName, settings: register.settings, ...analyse(register), log: store.log };
  };

  router.post("/import", upload.single("file"), async (req, res) => {
    const file = req.file;
    // Every .xlsx file is a ZIP, which starts with these bytes.
    const isXlsx = file && /\.xlsx$/i.test(file.originalname) && file.buffer.subarray(0, 4).equals(Buffer.from("PK\u0003\u0004"));
    if (!isXlsx) throw new ImportError("Upload an .xlsx Excel file.");
    await store.load(file.originalname.slice(0, 120), file.buffer);
    res.json(view());
  });

  router.get("/items", (_req, res) => {
    res.json(view());
  });

  router.patch("/items/:id", (req: Request<{ id: string }>, res) => {
    const change = itemChange.parse(req.body);
    const { register } = session();
    const id = req.params.id;
    const owner = register.items.find((i) => i.id === id)?.owedBy;
    if (owner === undefined) throw new HttpError(404, "That item does not exist.");

    const parts = [
      change.status && `${id} marked ${change.status.toLowerCase()}`,
      change.dateDue && `${id} due date set to ${change.dateDue}`,
      change.email && `Email address updated for ${owner}`,
    ].filter(Boolean);
    store.change(parts.join(", "), ({ items, contacts, settings }) => {
      const item = items.find((i) => i.id === id)!;
      if (change.status) {
        item.status = change.status;
        item.dateReceived = change.status === "Received" ? settings.today : null;
      }
      if (change.dateDue) item.dateDue = change.dateDue;
      if (change.email) {
        for (const c of contacts) if (c.name === owner) c.email = change.email;
        for (const i of items) if (i.owedBy === owner) i.email = change.email;
      }
    });
    res.json(view());
  });

  router.patch("/settings", (req, res) => {
    const change = settingsChange.parse(req.body);
    session();
    store.change("Reminder rules changed", (register) => Object.assign(register.settings, change));
    res.json(view());
  });

  router.post("/reset", async (_req, res) => {
    session();
    await store.reset();
    res.json(view());
  });

  router.get("/export", async (_req, res) => {
    const { original, register } = session();
    res.attachment("updated-items.xlsx").send(await writeRegister(original, register));
  });

  return router;
}
