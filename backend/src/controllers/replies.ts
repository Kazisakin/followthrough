import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { ReplyReader } from "../ai/reply-reader.js";
import { isISODate } from "../model/dates.js";
import { checkUpdates } from "../model/replies.js";
import { isOpen } from "../model/rules.js";
import type { Store } from "../model/store.js";
import { HttpError } from "./errors.js";

const person = z.string().min(1).max(200);
const readRequest = z.strictObject({ person, reply: z.string().trim().min(1, "Paste the reply first.").max(5000, "That reply is too long.") });
const itemId = z.string().max(50);
const accepted = z.discriminatedUnion("kind", [
  z.strictObject({ itemId, kind: z.literal("received") }),
  z.strictObject({ itemId, kind: z.literal("promise"), date: z.string().refine(isISODate, "Enter the promised date.") }),
  z.strictObject({ itemId, kind: z.literal("delay"), quote: z.string().trim().min(1).max(300) }),
]);

const spoken = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function replyRoutes(store: Store, read: ReplyReader): Router {
  const router = Router();
  const register = () => {
    if (!store.current) throw new HttpError(404, "Upload an Excel file first.");
    return store.current.register;
  };

  /** Only suggests. Nothing changes until the manager accepts it. */
  router.post("/replies", rateLimit({ windowMs: 60_000, limit: 30, message: { error: "Too many replies at once. Wait a minute." } }), async (req, res) => {
    const input = readRequest.parse(req.body);
    const { items, settings } = register();
    const open = items.filter((i) => isOpen(i) && i.owedBy === input.person);
    if (open.length === 0) throw new HttpError(409, `${input.person} has no open items.`);
    const updates = await read(settings.today, open, input.reply);
    res.json({ suggestions: checkUpdates(updates, open, input.reply, settings.today) });
  });

  router.post("/replies/accept", (req, res) => {
    const input = accepted.parse(req.body);
    const item = register().items.find((i) => i.id === input.itemId);
    if (!item || !isOpen(item)) throw new HttpError(409, "That item is not open.");
    const action = { received: "marked received", promise: "promise noted", delay: "delay noted" }[input.kind];
    store.change(`${item.id} ${action} from a reply`, ({ items, settings }) => {
      const target = items.find((i) => i.id === input.itemId)!;
      if (input.kind === "received") {
        target.status = "Received";
        target.dateReceived = settings.today;
        return;
      }
      // The due date stays the same. A promise is a note, so the next email can mention it.
      const note = input.kind === "promise" ? `Promised for ${spoken(input.date)}` : `Says: ${input.quote}`;
      target.notes = [target.notes, note].filter(Boolean).join(". ").slice(0, 1000);
    });
    res.json({ ok: true });
  });

  return router;
}
