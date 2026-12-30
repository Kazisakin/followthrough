import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import type { ReplyUpdate } from "../src/ai/reply-reader.js";
import { createApp } from "../src/app.js";
import { checkUpdates, daysNamed } from "../src/model/replies.js";
import { Store } from "../src/model/store.js";
import type { Item } from "../src/model/types.js";
import { standInWriter } from "./stand-in-writer.js";

const TODAY = "2026-12-29"; // a Tuesday
const items = [{ id: "OI-007", item: "Floor plans", project: "Project Alder" }] as Item[];
const check = (update: Partial<ReplyUpdate>, reply: string) =>
  checkUpdates([{ itemId: "OI-007", kind: "promise", date: null, quote: reply, ...update }], items, reply, TODAY)[0];

it.each([
  ["on January 4", ["2027-01-04"]],
  ["on December 30", ["2026-12-30"]],
  ["by Friday", ["2027-01-01"]],
  ["on Tuesday", ["2027-01-05"]],
  ["tomorrow", ["2026-12-30"]],
  ["next Friday", []],
  ["next week", []],
])("works out the day in code: %s", (text, expected) => expect(daysNamed(text, TODAY)).toEqual(expected));

describe("Claude's reading is checked against the reply", () => {
  it("accepts a promise the reply backs up", () => {
    expect(check({ date: "2027-01-01" }, "You will have it on Friday")).toMatchObject({ date: "2027-01-01", problems: [] });
  });
  it("removes a date the reply does not give", () => {
    expect(check({ date: "2027-01-08" }, "You will have it next week")).toMatchObject({ date: null, problems: [expect.stringContaining("exact day")] });
  });
  it("flags words that are not in the reply", () => {
    expect(check({ kind: "received", quote: "it is attached" }, "Working on it")!.problems).toHaveLength(1);
  });
  it("flags something not sent yet", () => {
    expect(check({ kind: "received" }, "I will send it")!.problems).toHaveLength(1);
  });
  it("drops an item the person does not owe", () => {
    expect(check({ itemId: "OI-001" }, "attached")).toBeUndefined();
  });
});

describe("accepting a suggestion", () => {
  async function start(updates: ReplyUpdate[]) {
    const store = new Store();
    await store.load("items.xlsx", readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url)));
    return createApp({ store, write: standInWriter, read: async () => updates });
  }
  const itemOf = async (app: ReturnType<typeof createApp>) =>
    (await request(app).get("/api/items")).body.people.find((p: { name: string }) => p.name === "Sofia Marchetti")?.overdue[0];

  it("reading a reply changes nothing by itself", async () => {
    const app = await start([{ itemId: "OI-007", kind: "received", date: null, quote: "attached" }]);
    const res = await request(app).post("/api/replies").send({ person: "Sofia Marchetti", reply: "It is attached" });
    expect(res.body.suggestions).toHaveLength(1);
    expect(await itemOf(app)).toBeTruthy();
  });

  it("a promise becomes a note, and the due date stays", async () => {
    const app = await start([]);
    await request(app).post("/api/replies/accept").send({ itemId: "OI-007", kind: "promise", date: "2027-01-04" });
    expect(await itemOf(app)).toMatchObject({ dateDue: "2026-12-18", notes: "Promised for Jan 4, 2027" });
  });

  it("received takes it off the list, once", async () => {
    const app = await start([]);
    const accept = () => request(app).post("/api/replies/accept").send({ itemId: "OI-007", kind: "received" });
    expect((await accept()).status).toBe(200);
    expect(await itemOf(app)).toBeUndefined();
    expect((await accept()).status).toBe(409);
  });

  it("refuses an empty reply and a promise with no date", async () => {
    const app = await start([]);
    expect((await request(app).post("/api/replies").send({ person: "Sofia Marchetti", reply: " " })).status).toBe(400);
    expect((await request(app).post("/api/replies/accept").send({ itemId: "OI-007", kind: "promise", date: "" })).status).toBe(400);
  });
});
