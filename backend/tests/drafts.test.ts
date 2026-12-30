import { readFileSync } from "node:fs";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClaudeError } from "../src/ai/claude.js";
import type { Writer } from "../src/ai/writer.js";
import { createApp } from "../src/app.js";
import type { draftView } from "../src/controllers/drafts.js";
import { Store } from "../src/model/store.js";
import { goodEmail } from "../src/evaluation/good-email.js";
import { standInWriter } from "./stand-in-writer.js";

type View = ReturnType<typeof draftView>;
const sample = readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url));
let app: ReturnType<typeof createApp>;
async function start(write: Writer = standInWriter) {
  const store = new Store();
  await store.load("items.xlsx", sample);
  app = createApp({ store, write });
}
const write = (person: string, again = false) => request(app).post("/api/drafts").send({ person, again });
const change = (body: object) => request(app).patch("/api/drafts").send(body);
const look = async () => (await request(app).get("/api/drafts")).body as View;
const emailTo = (view: View, person: string) => view.emails.find((e) => e.person === person)!;
const SOFIA = "Sofia Marchetti";
beforeEach(() => start());

it("lists 13 emails, and Felix as a call", async () => {
  const view = await look();
  expect(view.emails).toHaveLength(13);
  expect(view.calls.map((c) => c.person)).toEqual(["Felix Arsenault"]);
});

it("copies the escalation contact only when escalating", async () => {
  const view = await look();
  expect(emailTo(view, "Avery Stone").copy?.name).toBe("Renee Okafor");
  expect(emailTo(view, SOFIA).copy).toBeNull();
  expect(emailTo(view, "Omar Haddad").copy).toBeNull();
});

it("writes an email about a single chosen item, and approves it on its own", async () => {
  const before = emailTo(await look(), "Avery Stone");
  expect(before.items.length).toBeGreaterThan(1);
  const only = before.items[0]!.id;
  await request(app).post("/api/drafts").send({ person: "Avery Stone", item: only });
  const draft = emailTo(await look(), "Avery Stone").draft!;
  expect(draft.scope).toEqual([only]);
  expect(draft.content.items.map((i) => i.itemId)).toEqual([only]);
  const ok = await change({ action: "approve", person: "Avery Stone", reviewed: true });
  expect(ok.status).toBe(200);
});

it("adds the greeting and signature in code", async () => {
  const text = emailTo((await write(SOFIA)).body, SOFIA).draft!.text;
  expect(text).toMatch(/^Hi Sofia,/);
  expect(text).toMatch(/Thank you,\nDana Kessler$/);
});

describe("find and fix", () => {
  it("gives Claude the exact problem and accepts the fix", async () => {
    const writer = vi.fn<Writer>(async (facts, correction) => {
      const email = goodEmail(facts);
      if (!correction) email.closing += " We need it by January 5.";
      return email;
    });
    await start(writer);
    const res = await write(SOFIA);
    expect(writer).toHaveBeenCalledTimes(2);
    expect(writer.mock.calls[1]![1]!.problems[0]).toContain("January 5");
    expect(res.body.claude).toMatchObject({ written: 1, firstTry: 0, fixed: 1, notFixed: 0 });
  });

  it("tries only once more, then blocks approval", async () => {
    const writer = vi.fn<Writer>(async (facts) => ({ ...goodEmail(facts), closing: "Send it by January 5." }));
    await start(writer);
    expect((await write(SOFIA)).body.progress.blocked).toBe(1);
    expect(writer).toHaveBeenCalledTimes(2);
    expect((await change({ action: "approve", person: SOFIA })).status).toBe(409);
  });
});

describe("saved emails", () => {
  it("do not call Claude again when nothing changed", async () => {
    const writer = vi.fn(standInWriter);
    await start(writer);
    await write(SOFIA);
    await write(SOFIA);
    expect(writer).toHaveBeenCalledTimes(1);
    await write(SOFIA, true);
    expect(writer).toHaveBeenCalledTimes(2);
  });

  it("two clicks at once make one call", async () => {
    const writer = vi.fn<Writer>(async (facts) => {
      await new Promise((r) => setTimeout(r, 50));
      return goodEmail(facts);
    });
    await start(writer);
    await Promise.all([write(SOFIA), write(SOFIA)]);
    expect(writer).toHaveBeenCalledTimes(1);
  });

  it("are outdated and cannot be approved after their data changes", async () => {
    await write("Avery Stone");
    await request(app).patch("/api/items/OI-003").send({ status: "Received" });
    expect(emailTo(await look(), "Avery Stone").draft!.outdated).toBe(true);
    expect((await change({ action: "approve", person: "Avery Stone" })).status).toBe(409);
  });

  it("are cleared by a reset", async () => {
    await write(SOFIA);
    await request(app).post("/api/reset");
    expect((await look()).claude.written).toBe(0);
  });
});

describe("the manager", () => {
  it("approves, and it is logged as not sent", async () => {
    await write(SOFIA);
    expect(emailTo((await change({ action: "approve", person: SOFIA })).body, SOFIA).draft!.status).toBe("approved");
    expect((await request(app).get("/api/items")).body.log[0].action).toContain("not sent");
  });

  it("must confirm first when nobody can be copied", async () => {
    await write("Omar Haddad");
    expect((await change({ action: "approve", person: "Omar Haddad" })).status).toBe(409);
    expect((await change({ action: "approve", person: "Omar Haddad", reviewed: true })).status).toBe(200);
  });

  it("has every edit checked, and an edit undoes an approval", async () => {
    const { draft } = emailTo((await write(SOFIA)).body, SOFIA);
    await change({ action: "approve", person: SOFIA });
    const content = structuredClone(draft!.content);
    content.items[0]!.text = content.items[0]!.text.replace("December 18", "December 28");
    const res = await change({ action: "edit", person: SOFIA, content });
    expect(emailTo(res.body, SOFIA).draft!.status).toBe("draft");
    expect(res.body.progress.blocked).toBe(1);
    expect((await change({ action: "approve", person: SOFIA })).status).toBe(409);
  });

  it("fixing an email by hand never counts as Claude's fix", async () => {
    await start(async (facts) => ({ ...goodEmail(facts), closing: "Send it by January 5." }));
    const { draft } = emailTo((await write(SOFIA)).body, SOFIA);
    const res = await change({ action: "edit", person: SOFIA, content: { ...draft!.content, closing: "Please confirm your delivery date." } });
    expect(res.body.progress).toMatchObject({ blocked: 0, edited: 1 });
    expect(res.body.claude).toMatchObject({ fixed: 0, notFixed: 1 });
  });

  it("records a reminder only after approval, and the item then waits", async () => {
    await write(SOFIA);
    expect((await change({ action: "sent", person: SOFIA })).status).toBe(409);
    await change({ action: "approve", person: SOFIA });
    expect((await change({ action: "sent", person: SOFIA })).body.emails).toHaveLength(12);
    const { people } = (await request(app).get("/api/items")).body;
    expect(people.find((p: { name: string }) => p.name === SOFIA)).toMatchObject({ action: "wait", overdue: [{ remindersSent: 2, lastReminder: "2026-12-29" }] });
  });

  it("skips and reopens", async () => {
    await write(SOFIA);
    expect(emailTo((await change({ action: "skip", person: SOFIA })).body, SOFIA).draft!.status).toBe("skipped");
    expect(emailTo((await change({ action: "reopen", person: SOFIA })).body, SOFIA).draft!.status).toBe("draft");
  });
});

it("refuses people who should not get an email", async () => {
  for (const person of ["Felix Arsenault", "Priya Nair", "Nobody"]) expect((await write(person)).status).toBe(409);
});

it("shows a clear message when Claude fails, and saves nothing", async () => {
  await start(async () => { throw new ClaudeError("Claude could not be reached."); });
  const res = await write(SOFIA);
  expect([res.status, res.body.error]).toEqual([502, "Claude could not be reached."]);
  expect((await look()).claude.written).toBe(0);
});
