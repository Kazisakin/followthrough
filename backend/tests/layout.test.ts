import { readFileSync } from "node:fs";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { contentOf, plainLayout, type LayoutNode } from "../src/model/layout.js";
import { Store } from "../src/model/store.js";
import { standInWriter } from "./stand-in-writer.js";

const content = { subject: "Plans", opening: "Hello.", items: [{ itemId: "A", text: "The plan." }, { itemId: "B", text: "The brief." }], closing: "When?" };

describe("the text inside a formatted email", () => {
  it("is the same before and after a round trip", () => {
    expect(contentOf(content.subject, plainLayout(content))).toEqual(content);
  });

  it("ignores formatting, and keeps a new line with the block before it", () => {
    const body: LayoutNode[] = [
      { tag: "p", part: "opening", children: ["Hel", { tag: "b", children: ["lo", { tag: "i", children: ["."] }] }] },
      { tag: "p", children: ["More."] },
      { tag: "quote", children: [{ tag: "p", part: "A", align: "center", children: ["The\u00a0plan."] }] },
      { tag: "ol", children: [{ tag: "li", part: "B", children: ["The", { tag: "br" }, "brief.", { tag: "ul", children: [{ tag: "li", children: ["Inside"] }] }] }] },
      { tag: "p", part: "closing", children: [] },
    ];
    expect(contentOf(" Plans ", body)).toEqual({ subject: "Plans", opening: "Hello.\nMore.", items: [{ itemId: "A", text: "The plan." }, { itemId: "B", text: "The\nbrief.\nInside" }], closing: "" });
  });
});

describe("typing in an email", () => {
  const person = "Sofia Marchetti";
  let app: ReturnType<typeof createApp>;
  let store: Store;
  const type = (subject: string, body: unknown) => request(app).patch("/api/drafts").send({ action: "type", person, subject, body });
  const draftIn = (res: request.Response) => res.body.emails.find((e: { person: string }) => e.person === person).draft;
  let body: LayoutNode[];
  beforeEach(async () => {
    store = new Store();
    await store.load("items.xlsx", readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url)));
    app = createApp({ store, write: standInWriter });
    body = plainLayout(draftIn(await request(app).post("/api/drafts").send({ person })).content);
  });

  it("checks the typed text, whatever its formatting", async () => {
    expect(draftIn(await type("Plans", body)).checks.every((c: { passed: boolean }) => c.passed)).toBe(true);
    const wrong = JSON.parse(JSON.stringify(body).replace("December 18", "December 28"));
    const draft = draftIn(await type("Plans", [{ tag: "quote", children: wrong }]));
    expect(draft.checks.some((c: { passed: boolean }) => !c.passed)).toBe(true);
    expect((await request(app).patch("/api/drafts").send({ action: "approve", person })).status).toBe(409);
  });

  it("blocks an empty subject or a deleted item", async () => {
    expect(JSON.stringify(draftIn(await type("", body)).checks)).toContain("The subject is empty.");
    expect(JSON.stringify(draftIn(await type("Plans", [])).checks)).toContain("is missing");
  });

  it.each([
    ["a script", [{ tag: "script", children: ["alert(1)"] }]],
    ["an event handler", [{ tag: "p", onclick: "alert(1)", children: [] }]],
    ["a link that runs code", [{ tag: "a", href: "javascript:alert(1)", children: ["x"] }]],
  ])("refuses %s", async (_name, bad) => {
    expect((await type("Plans", bad)).status).toBe(400);
  });

  it("does not fill the history while typing", async () => {
    await type("One", body);
    const before = store.log.length;
    await type("Two", body);
    expect(store.log.length).toBe(before);
  });
});
