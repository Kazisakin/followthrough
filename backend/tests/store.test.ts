import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { Store } from "../src/model/store.js";

const sample = readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url));

it("keeps the work after a restart", async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "ft-")), "test.db");
  const first = new Store(file);
  await first.load("items.xlsx", sample);
  first.change("OI-007 marked received", (r) => { r.items.find((i) => i.id === "OI-007")!.status = "Received"; });
  const before = first.current;
  first.close();

  const second = new Store(file);
  expect(second.current).toEqual(before);
  expect(second.log.map((l) => l.action)).toEqual(["OI-007 marked received", "Loaded items.xlsx"]);
  second.close();
});

it("a change that fails leaves nothing half done", async () => {
  const store = new Store();
  await store.load("items.xlsx", sample);
  const before = structuredClone(store.current!.register);
  expect(() => store.change("broken", (r) => { r.items[0]!.status = "Received"; (r.items[1] as { status: unknown }).status = {}; })).toThrow();
  expect(store.current!.register).toEqual(before);
  expect(store.log).toHaveLength(1);
});
