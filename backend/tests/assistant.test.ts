import { readFileSync } from "node:fs";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Reviewer } from "../src/ai/reviewer.js";
import type { Writer } from "../src/ai/writer.js";
import { createApp } from "../src/app.js";
import { goodEmail } from "../src/evaluation/good-email.js";
import type { EmailFacts, Tip } from "../src/model/draft-types.js";
import { emailFacts } from "../src/model/drafts.js";
import { readRegister } from "../src/model/excel.js";
import { analyse } from "../src/model/rules.js";
import { Store } from "../src/model/store.js";
import { applyTip, checkTips } from "../src/model/tips.js";
import { standInWriter } from "./stand-in-writer.js";

const sample = readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url));
const person = "Sofia Marchetti";
let facts: EmailFacts;
beforeAll(async () => {
  const register = await readRegister(sample);
  facts = emailFacts(analyse(register).people.find((p) => p.name === person)!, register);
});
const tip = (change: Partial<Tip>): Tip => ({ part: "closing", quote: "confirm", replacement: "share", kind: "clarity", reason: "Shorter.", ...change });

describe("suggestions", () => {
  it("replaces only the quoted words", () => {
    expect(applyTip(goodEmail(facts), tip({}))?.closing).toBe("Could you please share your delivery date?");
  });

  it.each([
    ["words that are not in the email", { quote: "asap" }],
    ["words that appear more than once", { quote: "e" }],
    ["a part that does not exist", { part: "OI-999" }],
    ["no change at all", { replacement: "confirm" }],
    ["only a comma", { quote: "please confirm", replacement: "please, confirm" }],
    ["an invented deadline", { quote: "your delivery date?", replacement: "your delivery date by January 9?" }],
    ["a changed due date", { part: "OI-007", quote: "December 18", replacement: "December 28" }],
  ])("drops %s", (_name, change) => {
    expect(checkTips([tip(change)], goodEmail(facts), facts)).toEqual([]);
  });
});

describe("the API", () => {
  let app: ReturnType<typeof createApp>;
  let write: ReturnType<typeof vi.fn<Writer>>;
  const review: Reviewer = async () => ({ tips: [tip({}), tip({ quote: "not there" })], tones: ["polite", "direct", "formal"] });
  const ask = (body: object) => request(app).post("/api/drafts/ask").send({ person, ...body });
  beforeEach(async () => {
    write = vi.fn(standInWriter);
    const store = new Store();
    await store.load("items.xlsx", sample);
    app = createApp({ store, write, review });
    await request(app).post("/api/drafts").send({ person });
  });
  const saved = async () => (await request(app).get("/api/drafts")).body.emails.find((e: { person: string }) => e.person === person).draft;

  it("offers a change without saving it", async () => {
    const before = await saved();
    const res = await ask({ request: "Make it shorter" });
    expect(res.body).toMatchObject({ problems: [], content: { opening: "A short note about what we are waiting for." } });
    expect(await saved()).toEqual(before);
  });

  it("says when the change would put a wrong fact in the email", async () => {
    expect((await ask({ request: "Tell them Friday" })).body.problems.length).toBeGreaterThan(0);
  });

  it("gives Claude the exact problems when the email is blocked", async () => {
    expect((await ask({})).status).toBe(409);
    const { content } = await saved();
    await request(app).patch("/api/drafts").send({ action: "edit", person, content: { ...content, closing: "Send it by January 9." } });
    expect((await ask({})).body.problems).toEqual([]);
    expect(write.mock.lastCall![1]!.problems.join()).toContain("January 9");
  });

  it("returns only suggestions that fit the email", async () => {
    const res = await request(app).post("/api/drafts/review").send({ person });
    expect(res.body).toEqual({ tips: [tip({})], tones: ["polite", "direct"] });
  });

  it("needs an email first, and a sensible request", async () => {
    expect((await request(app).post("/api/drafts/review").send({ person: "Daniel Cho" })).status).toBe(404);
    expect((await ask({ request: "x".repeat(1001) })).status).toBe(400);
  });
});
