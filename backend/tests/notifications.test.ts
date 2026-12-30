import { readFileSync } from "node:fs";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { readRegister } from "../src/model/excel.js";
import { findNotifications, promisedDate } from "../src/model/notifications.js";
import { analyse } from "../src/model/rules.js";
import type { Register } from "../src/model/types.js";
import { standInWriter } from "./stand-in-writer.js";

const sample = readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url));
let register: Register;
beforeAll(async () => { register = await readRegister(sample); });
const find = (change: object = {}) => {
  const settings = { ...register.settings, ...change };
  return findNotifications(analyse({ ...register, settings }), register.items, settings, []);
};

describe("the supplied file", () => {
  it("lists what needs the manager today", () => {
    expect(find().filter((n) => n.when === "now").map((n) => n.title)).toEqual([
      "Avery Stone missed a promised date",
      `${register.items.find((i) => i.id === "OI-020")!.item.split(",")[0]!} has no due date`,
      "Transformer location approval has a wrong due date",
      "Nobody to copy for Omar Haddad",
      "Phone Felix Arsenault",
      "Nobody to copy for Wesley Tan",
    ]);
  });

  it("lists what is coming up", () => {
    expect(find().filter((n) => n.when === "soon").map((n) => n.title)).toEqual([
      "Response to urban design comments is due today",
      "Regulated area mapping confirmation is due tomorrow",
      "Site access plan sign-off is due tomorrow",
      "Fee proposal for stationary noise assessment is due on December 31",
      "You can remind Priya Nair again on December 31",
      "You can remind Ingrid Solberg again tomorrow",
    ]);
  });

  it("follows the reminder rule", () => {
    expect(find({ daysBetweenReminders: 10 }).some((n) => n.title === "You can remind Ingrid Solberg again tomorrow")).toBe(false);
  });
});

it.each([
  ["Promised for Dec 11, then Dec 18", "2026-12-18"],
  ["Late before. Promised for Jan 5, 2027", "2027-01-05"],
  ["Promised for Jan 5", "2027-01-05"],
  ["Says lab results are delayed", null],
  ["Requested on Dec 1", null],
])("reads a promise from %j", (notes, expected) => {
  expect(promisedDate(notes, "2026-12-29")).toBe(expected);
});

describe("the API", () => {
  let app: ReturnType<typeof createApp>;
  const get = async () => (await request(app).get("/api/notifications")).body as { id: string; kind: string; read: boolean; title: string }[];
  beforeEach(async () => {
    app = createApp({ write: standInWriter });
    await request(app).post("/api/import").attach("file", sample, "items.xlsx");
  });

  it("needs a file first", async () => {
    expect((await request(createApp()).get("/api/notifications")).status).toBe(404);
  });

  it("remembers which ones were read, until the data is reset", async () => {
    const [first] = await get();
    await request(app).post("/api/notifications/read").send({ ids: [first!.id, "made up"] });
    expect((await get()).filter((n) => n.read).map((n) => n.id)).toEqual([first!.id]);
    await request(app).post("/api/reset");
    expect((await get()).some((n) => n.read)).toBe(false);
  });

  it("goes away once the problem is fixed", async () => {
    await request(app).patch("/api/items/OI-020").send({ dateDue: "2027-01-10" });
    await request(app).patch("/api/items/OI-019").send({ email: "felix@example.com" });
    const kinds = (await get()).map((n) => n.title);
    expect(kinds.some((t) => /no due date|Phone/.test(t))).toBe(false);
  });

  it("says when an approved email is waiting to be sent, or a wrong one is blocked", async () => {
    const person = "Yusuf Demir";
    const drafts = (await request(app).post("/api/drafts").send({ person })).body;
    await request(app).patch("/api/drafts").send({ action: "approve", person });
    expect((await get())[0]).toMatchObject({ kind: "send", title: "1 approved email is ready to send" });

    const { content } = drafts.emails.find((e: { person: string }) => e.person === person).draft;
    await request(app).patch("/api/drafts").send({ action: "edit", person, content: { ...content, closing: "Send it by January 9." } });
    expect((await get())[0]).toMatchObject({ kind: "blocked", title: "The email to Yusuf Demir has a wrong fact" });
  });

  it("refuses anything unexpected", async () => {
    expect((await request(app).post("/api/notifications/read").send({ ids: "all" })).status).toBe(400);
  });
});
