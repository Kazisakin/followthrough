import { readFileSync } from "node:fs";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Store } from "../src/model/store.js";

const sample = readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url));
let app: ReturnType<typeof createApp>;
let store: Store;
const list = async () => (await request(app).get("/api/contacts")).body as { name: string; email: string; escalation: unknown; lateCount: number; inContacts: boolean }[];
const one = (c: Awaited<ReturnType<typeof list>>, name: string) => c.find((x) => x.name === name)!;
beforeEach(async () => {
  store = new Store();
  await store.load("items.xlsx", sample);
  app = createApp({ store });
});

describe("the contacts list", () => {
  it("includes everyone, sorted by how many items they owe", async () => {
    const c = await list();
    expect(c.length).toBeGreaterThanOrEqual(18);
    expect(c[0]!.lateCount).toBeGreaterThanOrEqual(c[1]!.lateCount);
    expect(one(c, "Felix Arsenault").email).toBe("");
  });

  it("needs a file first", async () => {
    expect((await request(createApp()).get("/api/contacts")).status).toBe(404);
  });
});

describe("editing a contact", () => {
  it("saves a new email and uses it everywhere", async () => {
    const res = await request(app).patch("/api/contacts/Felix Arsenault").send({ email: "felix@delta.example" });
    expect(res.status).toBe(200);
    expect(one(res.body, "Felix Arsenault").email).toBe("felix@delta.example");
    // The person now gets an email instead of a phone call.
    const drafts = (await request(app).get("/api/drafts")).body as { calls: { person: string }[] };
    expect(drafts.calls.some((c) => c.person === "Felix Arsenault")).toBe(false);
  });

  it("adds an escalation contact", async () => {
    const res = await request(app).patch("/api/contacts/Omar Haddad").send({ escalationName: "Dana Lee", escalationEmail: "dana.lee@velloway.example" });
    expect(one(res.body, "Omar Haddad").escalation).toEqual({ name: "Dana Lee", email: "dana.lee@velloway.example" });
  });

  it("refuses a bad email and an unknown person", async () => {
    expect((await request(app).patch("/api/contacts/Felix Arsenault").send({ email: "not valid" })).status).toBe(400);
    expect((await request(app).patch("/api/contacts/Nobody At All").send({ email: "x@y.example" })).status).toBe(404);
  });
});

describe("adding a contact", () => {
  it("adds a new person", async () => {
    const res = await request(app).post("/api/contacts").send({ name: "Grace Lin", organisation: "Lin Studio", email: "grace@lin.example" });
    expect(res.status).toBe(200);
    expect(one(res.body, "Grace Lin")).toMatchObject({ organisation: "Lin Studio", email: "grace@lin.example", lateCount: 0 });
  });

  it("refuses a duplicate or an empty name", async () => {
    expect((await request(app).post("/api/contacts").send({ name: "Omar Haddad" })).status).toBe(409);
    expect((await request(app).post("/api/contacts").send({ name: "  " })).status).toBe(400);
  });
});
