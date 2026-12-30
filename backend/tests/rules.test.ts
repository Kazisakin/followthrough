import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { readRegister } from "../src/model/excel.js";
import { analyse, isOverdue, stageOf } from "../src/model/rules.js";
import type { Item, Register } from "../src/model/types.js";

let register: Register;
beforeAll(async () => {
  register = await readRegister(readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url)));
});
const person = (name: string, r = register) => analyse(r).people.find((p) => p.name === name)!;
const withSettings = (change: object): Register => ({ ...register, settings: { ...register.settings, ...change } });

describe("the supplied file", () => {
  it("loads every item, contact and rule", () => {
    expect(register.items).toHaveLength(42);
    expect(register.contacts).toHaveLength(18);
    expect(register.settings).toEqual({ today: "2026-12-29", daysBetweenReminders: 7, remindersBeforeEscalation: 2, headsUpDays: 3 });
  });

  it("finds 24 overdue items at the right stages", () => {
    const { totals } = analyse(register);
    expect(totals.overdue).toBe(24);
    expect(totals.stages).toEqual({ friendly: 9, firm: 7, escalate: 4, wait: 4 });
    expect(totals.peopleOverdue).toBe(17);
  });

  it("needs 13 emails and 1 phone call", () => {
    const { totals } = analyse(register);
    expect([totals.emails, totals.calls]).toEqual([13, 1]);
    expect(person("Felix Arsenault").action).toBe("call");
  });

  it("groups by project", () => {
    expect(analyse(register).projects.map((p) => [p.name, p.overdue.length])).toEqual([
      ["Project Alder", 11], ["Project Cedar", 5], ["Project Birch", 3], ["Project Dogwood", 3], ["Project Elm", 2],
    ]);
  });

  it("lists open items due in the next 3 days", () => {
    expect(analyse(register).headsUp.map((i) => i.id)).toEqual(["OI-008", "OI-014", "OI-030", "OI-038"]);
  });

  it("flags exactly the missing and wrong details", () => {
    expect(analyse(register).issues.map((i) => [i.code, i.itemId ?? i.person]).sort()).toEqual([
      ["due_before_requested", "OI-032"],
      ["no_due_date", "OI-020"],
      ["no_email", "Felix Arsenault"],
      ["no_escalation", "Omar Haddad"],
      ["no_escalation", "Wesley Tan"],
    ]);
  });
});

describe("one email per person", () => {
  it("covers all of Avery's items at the highest stage", () => {
    const avery = person("Avery Stone");
    expect(avery.toChase.map((i) => i.id).sort()).toEqual(["OI-001", "OI-002", "OI-003", "OI-004"]);
    expect(avery.stage).toBe("escalate");
    expect(avery.escalation?.name).toBe("Renee Okafor");
    expect([avery.sender, avery.otherRequesters]).toEqual(["Dana Kessler", ["Reid Calloway"]]);
  });

  it("leaves out an item that was reminded recently", () => {
    expect(person("Tomas Lindqvist").toChase.map((i) => i.id)).toEqual(["OI-005"]);
  });

  it("leaves out an item whose date is wrong, but still lists it as overdue", () => {
    const bianca = person("Bianca Rossi");
    expect(bianca.toChase.map((i) => i.id)).toEqual(["OI-031"]);
    expect(bianca.overdue).toHaveLength(2);
  });

  it("asks for review when nobody is listed to escalate to", () => {
    expect(person("Omar Haddad").needsReview).toHaveLength(1);
    expect(person("Omar Haddad").escalation).toBeNull();
  });
});

describe("changing the rules", () => {
  it("7 to 10 days between reminders", () => {
    const { totals } = analyse(withSettings({ daysBetweenReminders: 10 }));
    expect(totals.stages.wait).toBe(8);
    expect(totals.emails + totals.calls).toBe(10);
  });

  const base = () => ({ ...register.items[0]!, dateDue: "2026-12-01", status: "Open" }) as Item;
  it.each([
    [0, null, "friendly"],
    [1, "2026-12-23", "wait"],
    [1, "2026-12-22", "firm"],
    [1, "2026-12-21", "firm"],
    [2, "2026-12-22", "escalate"],
    [2, "2026-12-23", "wait"],
    [5, "2026-12-01", "escalate"],
  ])("%i reminders, last on %s: %s", (remindersSent, lastReminder, expected) => {
    expect(stageOf({ ...base(), remindersSent, lastReminder }, register.settings)).toBe(expected);
  });

  it("due today is not overdue, yesterday is", () => {
    expect(isOverdue({ ...base(), dateDue: "2026-12-29" }, register.settings)).toBe(false);
    expect(isOverdue({ ...base(), dateDue: "2026-12-28" }, register.settings)).toBe(true);
    expect(isOverdue({ ...base(), status: "Received" }, register.settings)).toBe(false);
  });
});

it.each([
  ["not valid", "sofia.marchetti at tessaly", undefined],
  ["different in Contacts", undefined, "someone.else@tessaly.example"],
])("no email is offered when the address is %s", (_name, everywhere, contactOnly) => {
  const changed = structuredClone(register);
  if (everywhere) for (const i of changed.items) if (i.owedBy === "Sofia Marchetti") i.email = everywhere;
  changed.contacts.find((c) => c.name === "Sofia Marchetti")!.email = everywhere ?? contactOnly!;
  expect(person("Sofia Marchetti", changed).action).toBe("fix");
  expect(analyse(changed).issues.some((i) => i.person === "Sofia Marchetti")).toBe(true);
});
