import { Router } from "express";
import { z } from "zod";
import { problemsIn } from "../model/checker.js";
import { findNotifications, type EmailState } from "../model/notifications.js";
import { analyse } from "../model/rules.js";
import type { Store } from "../model/store.js";
import { draftView } from "./drafts.js";
import { HttpError } from "./errors.js";

const readRequest = z.strictObject({ ids: z.array(z.string().max(2000)).min(1).max(300) });

export function notificationView(store: Store, model: string) {
  if (!store.current) throw new HttpError(404, "Upload an Excel file first.");
  const { register } = store.current;
  const emails = draftView(register, store, model).emails.flatMap(({ person, draft }): EmailState[] => {
    if (!draft || draft.outdated || draft.status === "skipped") return [];
    if (draft.status === "approved") return [{ person, state: "approved" }];
    return problemsIn(draft.checks).length ? [{ person, state: "blocked" }] : [];
  });
  const seen = store.readNotifications;
  return findNotifications(analyse(register), register.items, register.settings, emails).map((n) => ({ ...n, read: seen.has(n.id) }));
}

export function notificationRoutes(store: Store, model: string): Router {
  const router = Router();
  router.get("/notifications", (_req, res) => {
    res.json(notificationView(store, model));
  });
  router.post("/notifications/read", (req, res) => {
    const { ids } = readRequest.parse(req.body);
    const known = new Set(notificationView(store, model).map((n) => n.id));
    store.markRead(ids.filter((id) => known.has(id)));
    res.json(notificationView(store, model));
  });
  return router;
}
