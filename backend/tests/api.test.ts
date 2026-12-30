import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { readRegister } from "../src/model/excel.js";

const sample = readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url));
let app: ReturnType<typeof createApp>;
const load = () => request(app).post("/api/import").attach("file", sample, "items.xlsx");
beforeEach(() => { app = createApp(); });

describe("import", () => {
  it("loads the supplied file", async () => {
    const res = await load();
    expect(res.status).toBe(200);
    expect(res.body.totals.overdue).toBe(24);
  });

  it.each([
    ["a text file", Buffer.from("hello"), "notes.txt"],
    ["a text file renamed to .xlsx", Buffer.from("hello"), "fake.xlsx"],
    ["a broken .xlsx", Buffer.from("PK\u0003\u0004broken"), "broken.xlsx"],
  ])("refuses %s", async (_name, data, fileName) => {
    const res = await request(app).post("/api/import").attach("file", data, fileName);
    expect(res.status).toBe(400);
  });

  it("refuses a file over 2 MB", async () => {
    const res = await request(app).post("/api/import").attach("file", Buffer.alloc(2 * 1024 * 1024 + 1), "big.xlsx");
    expect(res.status).toBe(413);
  });

  it("names the missing column", async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(sample as unknown as ArrayBuffer);
    book.getWorksheet("Register")!.getCell("K1").value = "Something else";
    const res = await request(app).post("/api/import").attach("file", Buffer.from(await book.xlsx.writeBuffer()), "x.xlsx");
    expect(res.body.error).toContain("Date due");
  });

  it("keeps the loaded file when a bad one follows", async () => {
    await load();
    await request(app).post("/api/import").attach("file", Buffer.from("hello"), "fake.xlsx");
    expect((await request(app).get("/api/items")).body.totals.overdue).toBe(24);
  });
});

describe("changes", () => {
  it("asks for a file first", async () => {
    expect((await request(app).get("/api/items")).status).toBe(404);
  });

  it("a received item leaves the list", async () => {
    await load();
    const res = await request(app).patch("/api/items/OI-007").send({ status: "Received" });
    expect(res.body.totals.overdue).toBe(23);
    expect(res.body.people.some((p: { name: string }) => p.name === "Sofia Marchetti")).toBe(false);
  });

  it("fixing OI-032's date puts it in Bianca's email", async () => {
    await load();
    const res = await request(app).patch("/api/items/OI-032").send({ dateDue: "2026-12-21" });
    expect(res.body.people.find((p: { name: string }) => p.name === "Bianca Rossi").toChase).toHaveLength(2);
    expect(res.body.issues.some((i: { itemId?: string }) => i.itemId === "OI-032")).toBe(false);
  });

  it("adding Felix's email turns the call into an email", async () => {
    await load();
    const res = await request(app).patch("/api/items/OI-019").send({ email: "felix@merrowby.example" });
    expect([res.body.totals.emails, res.body.totals.calls]).toEqual([14, 0]);
  });

  it.each([
    ["/api/items/OI-007", { status: "Deleted" }],
    ["/api/items/OI-007", { dateDue: "2026-02-30" }],
    ["/api/items/OI-007", { notes: "not allowed" }],
    ["/api/items/OI-007", {}],
    ["/api/settings", { daysBetweenReminders: 0 }],
    ["/api/settings", { daysBetweenReminders: "10" }],
  ])("refuses a bad change to %s: %j", async (url, body) => {
    await load();
    expect((await request(app).patch(url).send(body)).status).toBe(400);
  });

  it("reset brings the original data back", async () => {
    await load();
    await request(app).patch("/api/items/OI-007").send({ status: "Received" });
    expect((await request(app).post("/api/reset")).body.totals.overdue).toBe(24);
  });

  it("export contains the changes and nothing else changes", async () => {
    await load();
    await request(app).patch("/api/items/OI-007").send({ status: "Received" });
    const res = await request(app).get("/api/export").buffer().parse((r, done) => {
      const parts: Buffer[] = [];
      r.on("data", (c: Buffer) => parts.push(c));
      r.on("end", () => done(null, Buffer.concat(parts)));
    });
    const before = await readRegister(sample);
    const after = await readRegister(res.body);
    const changed = before.items.map((i) => (i.id === "OI-007" ? { ...i, status: "Received", dateReceived: "2026-12-29" } : i));
    expect(after).toEqual({ ...before, items: changed });
  });
});
