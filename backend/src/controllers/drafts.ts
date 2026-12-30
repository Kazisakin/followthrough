import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { Rephraser } from "../ai/rephraser.js";
import type { Reviewer } from "../ai/reviewer.js";
import type { Writer } from "../ai/writer.js";
import { checkEmail, problemsIn, toReadClosely } from "../model/checker.js";
import { emailFacts, factsKey, renderEmail, runStats, writeDraft } from "../model/drafts.js";
import { BLOCKS, COLORS, contentOf, MARKS, type LayoutNode } from "../model/layout.js";
import type { Draft } from "../model/draft-types.js";
import { analyse } from "../model/rules.js";
import { checkTips } from "../model/tips.js";
import type { Store } from "../model/store.js";
import type { Register } from "../model/types.js";
import { HttpError } from "./errors.js";

const person = z.string().min(1).max(200);
const part = (max: number) => z.string().trim().min(1, "No part of the email can be empty.").max(max, "That part of the email is too long.");

const writeRequest = z.strictObject({ person, again: z.boolean().default(false), item: z.string().max(50).optional() });
/** With no request, Claude fixes what the fact check found. */
const askRequest = z.strictObject({ person, request: z.string().trim().min(1).max(1000).optional() });
const layoutNode: z.ZodType<LayoutNode> = z.lazy(() => z.union([
  z.string().max(5000),
  z.strictObject({
    tag: z.enum([...BLOCKS, ...MARKS, "br"]),
    part: z.string().max(50).optional(),
    align: z.enum(["center", "right"]).optional(),
    color: z.enum(COLORS).optional(),
    size: z.enum(["small", "large", "huge"]).optional(),
    face: z.enum(["serif", "mono"]).optional(),
    href: z.string().max(2000).regex(/^(?:https?:\/\/|mailto:)/i, "Links must start with https://.").optional(),
    children: z.array(layoutNode).max(300).optional(),
  }),
]));
const change = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("edit"),
    person,
    content: z.strictObject({
      subject: part(300),
      opening: part(2000),
      items: z.array(z.strictObject({ itemId: z.string().max(50), text: part(2000) })).min(1).max(50),
      closing: part(2000),
    }),
  }),
  z.strictObject({ action: z.literal("type"), person, subject: z.string().max(300), body: z.array(layoutNode).max(300) }),
  z.strictObject({ action: z.literal("approve"), person, reviewed: z.boolean().default(false) }),
  z.strictObject({ action: z.literal("skip"), person }),
  z.strictObject({ action: z.literal("reopen"), person }),
  z.strictObject({ action: z.literal("sent"), person }),
]);

export function draftView(register: Register, store: Store, model: string) {
  const { people } = analyse(register);
  const emails = people.filter((p) => p.action === "email").map((group) => {
    const allFacts = emailFacts(group, register);
    const draft = store.draft(group.name);
    const scopedOk = draft?.scope ? allFacts.items.some((i) => draft.scope!.includes(i.id)) : true;
    const facts = draft?.scope && scopedOk ? emailFacts(group, register, draft.scope) : allFacts;
    return {
      person: group.name,
      organisation: group.organisation,
      to: group.email,
      stage: allFacts.stage,
      sender: allFacts.sender,
      copy: allFacts.stage === "escalate" ? allFacts.escalation : null,
      needsReview: group.needsReview,
      items: allFacts.items.map(({ id, item, project, dateDue, blocking, notes }) => ({ id, item, project, dateDue, blocking, notes })),
      draft: draft && { ...draft, outdated: !scopedOk || draft.factsKey !== factsKey(facts, model), text: renderEmail(draft.content, facts), readClosely: toReadClosely(draft.content, facts) },
    };
  });
  const current = emails.flatMap((e) => (e.draft && !e.draft.outdated ? [e.draft] : []));
  return {
    emails,
    calls: people.filter((p) => p.action === "call").map((p) => ({ person: p.name, organisation: p.organisation, items: p.toChase, sender: p.sender })),
    progress: {
      ready: current.length,
      blocked: current.filter((d) => problemsIn(d.checks).length > 0).length,
      edited: current.filter((d) => d.edited).length,
      approved: current.filter((d) => d.status === "approved").length,
    },
    claude: runStats(store.runs),
  };
}

export function draftRoutes(store: Store, write: Writer, review: Reviewer, rephrase: Rephraser, model: string): Router {
  const router = Router();
  const writing = new Map<string, Promise<Draft>>();

  const register = () => {
    if (!store.current) throw new HttpError(404, "Upload an Excel file first.");
    return store.current.register;
  };
  const factsFor = (name: string, onlyIds?: string[]) => {
    const group = analyse(register()).people.find((p) => p.name === name);
    if (group?.action !== "email") throw new HttpError(409, `${name} does not need an email right now.`);
    return { group, facts: emailFacts(group, register(), onlyIds) };
  };
  /** Facts matching the saved draft's scope, so re-checks and approval use the items it actually covers. */
  const factsForDraft = (name: string) => factsFor(name, store.draft(name)?.scope);
  const view = () => draftView(register(), store, model);

  router.get("/drafts", (_req, res) => {
    res.json(view());
  });

  // Each call to Claude costs money, so it has its own lower limit.
  const writeLimit = rateLimit({ windowMs: 60_000, limit: 60, message: { error: "Too many emails at once. Wait a minute." } });
  router.post("/drafts", writeLimit, async (req, res) => {
    const { person: name, again, item } = writeRequest.parse(req.body);
    const scope = item ? [item] : undefined;
    const { group, facts } = factsFor(name, scope);
    if (scope && !group.toChase.some((i) => i.id === item)) throw new HttpError(400, "That item is not one you need to chase.");
    const key = factsKey(facts, model);
    if (again || store.draft(name)?.factsKey !== key) {
      const id = `${name}|${key}`;
      let job = writing.get(id);
      if (!job) {
        job = writeDraft(facts, write, model, scope)
          .then((draft) => {
            store.saveDraft(draft, `Email written for ${name}`, true);
            return draft;
          })
          .finally(() => writing.delete(id));
        writing.set(id, job);
      }
      await job;
    }
    res.json(view());
  });

  const saved = (name: string) => {
    const draft = store.draft(name);
    if (!draft) throw new HttpError(404, "Write this email first.");
    return draft;
  };

  /** Claude's version of a change. Nothing is saved until the manager uses it. */
  router.post("/drafts/ask", writeLimit, async (req, res) => {
    const { person: name, request } = askRequest.parse(req.body);
    const { facts } = factsForDraft(name);
    const { content } = saved(name);
    const problems = problemsIn(checkEmail(content, facts));
    if (!request && problems.length === 0) throw new HttpError(409, "The fact check found nothing to fix.");
    const next = await write(facts, { content, problems, request });
    res.json({ content: next, problems: problemsIn(checkEmail(next, facts)) });
  });

  /** A few different ways to word the selected sentence. The manager picks one or re-rolls. */
  router.post("/drafts/rephrase", writeLimit, async (req, res) => {
    const { person: name, text } = z.strictObject({ person, text: z.string().trim().min(1).max(2000) }).parse(req.body);
    const { facts } = factsForDraft(name);
    res.json({ options: (await rephrase(facts.stage, text)).slice(0, 4) });
  });

  /** Places to improve in spelling, grammar, tone and clarity. */
  router.post("/drafts/review", writeLimit, async (req, res) => {
    const { person: name } = z.strictObject({ person }).parse(req.body);
    const { facts } = factsForDraft(name);
    const { content } = saved(name);
    const { tips, tones } = await review(facts.stage, content);
    res.json({ tips: checkTips(tips, content, facts), tones: tones.slice(0, 2) });
  });

  router.patch("/drafts", (req, res) => {
    const input = change.parse(req.body);
    const name = input.person;
    const { group, facts } = factsForDraft(name);
    const draft = saved(name);
    const save = (next: Partial<Draft>, action: string) => store.saveDraft({ ...draft, ...next }, action);

    switch (input.action) {
      case "edit":
        save({ content: input.content, body: undefined, checks: checkEmail(input.content, facts), status: "draft", edited: true }, `Email to ${name} edited`);
        break;
      case "type": {
        const content = contentOf(input.subject, input.body);
        save({ content, body: input.body, checks: checkEmail(content, facts), status: "draft", edited: true }, `Email to ${name} edited`);
        break;
      }
      case "approve": {
        if (draft.factsKey !== factsKey(facts, model)) throw new HttpError(409, "The data changed since this email was written. Write it again.");
        // Never trust the saved result: check the exact text being approved.
        const checks = checkEmail(draft.content, facts);
        if (problemsIn(checks).length) throw new HttpError(409, "This email failed the fact check, so it cannot be approved.");
        if (group.needsReview.length && !input.reviewed) throw new HttpError(409, `${group.needsReview[0]} Confirm that you have reviewed this.`);
        save({ checks, status: "approved" }, `Email to ${name} approved for ${facts.sender} (demo, not sent)`);
        break;
      }
      case "sent": {
        // The tool never sends anything. This records a reminder the manager sent.
        if (draft.status !== "approved" || draft.factsKey !== factsKey(facts, model)) throw new HttpError(409, "Approve this email first.");
        const ids = new Set(facts.items.map((i) => i.id));
        store.change(`Reminder to ${name} recorded for ${[...ids].join(", ")}`, ({ items, settings }) => {
          for (const item of items.filter((i) => ids.has(i.id))) {
            item.remindersSent += 1;
            item.lastReminder = settings.today;
          }
        });
        break;
      }
      case "skip":
        save({ status: "skipped" }, `Email to ${name} skipped`);
        break;
      case "reopen":
        save({ status: "draft" }, `Email to ${name} reopened`);
        break;
    }
    res.json(view());
  });

  return router;
}
