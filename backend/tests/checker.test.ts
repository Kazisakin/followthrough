import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { checkEmail, findDates, problemsIn, toReadClosely } from "../src/model/checker.js";
import type { EmailContent, EmailFacts } from "../src/model/draft-types.js";
import { emailFacts } from "../src/model/drafts.js";
import { readRegister } from "../src/model/excel.js";
import { analyse } from "../src/model/rules.js";
import type { Register } from "../src/model/types.js";
import { goodEmail } from "../src/evaluation/good-email.js";
import { testChecker } from "../src/evaluation/mistakes.js";

let register: Register;
beforeAll(async () => {
  register = await readRegister(readFileSync(new URL("../sample-data/project-1-sample-data.xlsx", import.meta.url)));
});
const factsFor = (name: string): EmailFacts => emailFacts(analyse(register).people.find((p) => p.name === name)!, register);

/** Breaks a correct email and returns the checks that fail. */
function failures(name: string, spoil: (email: EmailContent) => void): string[] {
  const facts = factsFor(name);
  const email = goodEmail(facts);
  spoil(email);
  return checkEmail(email, facts).filter((c) => !c.passed).map((c) => c.id);
}
const line = (email: EmailContent, id: string) => email.items.find((i) => i.itemId === id)!;

describe("passes", () => {
  it("a correct email for all 13 people", () => {
    const people = analyse(register).people.filter((p) => p.action === "email");
    expect(people).toHaveLength(13);
    for (const p of people) {
      const facts = emailFacts(p, register);
      expect(problemsIn(checkEmail(goodEmail(facts), facts))).toEqual([]);
    }
  });

  it("a new line that does not follow a full stop", () => {
    expect(failures("Sofia Marchetti", (e) => { e.closing += " Many thanks\nThank you for your help"; })).toEqual([]);
    expect(failures("Sofia Marchetti", (e) => { e.closing += "\nI spoke with Walter about it."; })).not.toEqual([]);
  });
  it("natural wording that uses the notes", () => {
    expect(failures("Avery Stone", (e) => {
      e.opening = "I need to raise four items that are now affecting our projects, and I’ve copied Renee Okafor.";
      line(e, "OI-001").text = "The response to Town engineering comments, 2nd submission (stormwater) for Project Alder was due on December 7. You promised it for Dec 11, then Dec 18, and it is holding up the site plan resubmission.";
      e.closing = "Reid Calloway and I would both like to know when we can expect these. Please confirm a delivery date for each one.";
    })).toEqual([]);
  });
});

describe("catches", () => {
  it("a claim that an outstanding item has already arrived", () => {
    expect(failures("Avery Stone", (e) => { line(e, "OI-002").text += " We have received the plans."; })).toEqual(["stage"]);
    expect(failures("Avery Stone", (e) => { e.opening += " Thanks for sending these over."; })).toEqual(["stage"]);
    expect(failures("Avery Stone", (e) => { line(e, "OI-002").text += " This item is now complete."; })).toEqual(["stage"]);
  });
  it("allows future and negated wording about receiving", () => {
    expect(failures("Avery Stone", (e) => { e.closing = "Please confirm when we can expect to receive these. Could you send them over soon?"; })).toEqual([]);
    expect(failures("Avery Stone", (e) => { e.opening += " We have not received these yet."; })).toEqual([]);
  });
  it("two real dates swapped between items", () => {
    expect(failures("Avery Stone", (e) => {
      line(e, "OI-001").text = line(e, "OI-001").text.replace("December 7", "December 15");
      line(e, "OI-002").text = line(e, "OI-002").text.replace("December 15", "December 7");
    })).toEqual(["dates"]);
  });

  it("a promised date given as the due date", () => {
    expect(failures("Avery Stone", (e) => {
      line(e, "OI-001").text = "The Response to Town engineering comments, 2nd submission (stormwater) for Project Alder was due on December 18. It was planned for December 7 and holds up the Site plan resubmission.";
    })).toEqual(["dates"]);
  });

  it.each<[string, (e: EmailContent) => void]>([
    ["the wrong year", (e) => { e.items[0]!.text = e.items[0]!.text.replace("December 18", "December 18, 2025"); }],
    ["an extra date", (e) => { e.items[0]!.text += " Please send it by January 5."; }],
    ["a date written another way", (e) => { e.items[0]!.text += " Please send it by 01/05."; }],
    ["a deadline in the closing", (e) => { e.closing += " We need it by January 5."; }],
    ["a weekday deadline", (e) => { e.closing += " We need it by Friday."; }],
    ["a vague deadline", (e) => { e.closing += " Please send it next week."; }],
    ["a missing due date", (e) => { e.items[0]!.text = e.items[0]!.text.replace("on December 18", "already"); }],
  ])("%s", (_name, spoil) => {
    expect(failures("Sofia Marchetti", spoil)).toContain("dates");
  });

  it("a missing item", () => {
    expect(failures("Avery Stone", (e) => { e.items = e.items.filter((i) => i.itemId !== "OI-003"); })).toContain("items");
  });
  it("a repeated item", () => {
    expect(failures("Avery Stone", (e) => { e.items.push(e.items[0]!); })).toEqual(["items"]);
  });
  it("another person's item", () => {
    expect(failures("Sofia Marchetti", (e) => { e.items.push({ itemId: "OI-001", text: "Also this." }); })).toContain("items");
  });
  it("the right ID on another item's text", () => {
    expect(failures("Avery Stone", (e) => {
      const [a, b] = [line(e, "OI-001"), line(e, "OI-002")];
      [a.text, b.text] = [b.text, a.text];
    })).toEqual(expect.arrayContaining(["items", "dates"]));
  });
  it("the wrong project", () => {
    expect(failures("Sofia Marchetti", (e) => { e.items[0]!.text = e.items[0]!.text.replace("Alder", "Birch"); })).toContain("items");
  });
  it("an escalation that does not say what is held up", () => {
    expect(failures("Wesley Tan", (e) => { e.items[0]!.text = e.items[0]!.text.replace(/ It is holding.*/, ""); })).toEqual(["blocking"]);
  });

  it("another person's name", () => {
    expect(failures("Sofia Marchetti", (e) => { e.opening += " Tomas Lindqvist is waiting too."; })).toContain("people");
  });
  it("saying someone is copied when nobody can be", () => {
    expect(failures("Omar Haddad", (e) => { e.closing += " Your director is copied."; })).toEqual(["people"]);
  });
  it("naming the escalation contact too early", () => {
    expect(failures("Sofia Marchetti", (e) => { e.closing += " I will speak to Claire Dubois."; })).toEqual(["people"]);
  });

  it.each([
    ["a made-up name", "We told Jordan about this."],
    ["a made-up amount", "This has cost us $5,000."],
    ["a made-up number", "This affects 40 homes."],
    ["a made-up number in words", "It has delayed us three times."],
    ["a link", "Upload it at https://files.example.com."],
  ])("%s", (_name, extra) => {
    expect(failures("Sofia Marchetti", (e) => { e.opening += ` ${extra}`; })).toEqual(["invented"]);
  });

  it("a firm email that does not ask for a date", () => {
    expect(failures("Sofia Marchetti", (e) => { e.closing = "Thanks for your help."; })).toEqual(["stage"]);
  });
  it("a threat", () => {
    expect(failures("Wesley Tan", (e) => { e.opening += " We may take legal action."; })).toEqual(["stage"]);
  });
  it("a counted reminder", () => {
    expect(failures("Wesley Tan", (e) => { e.opening = "This is our third reminder."; })).toEqual(["stage"]);
  });
});

describe("found in review", () => {
  it.each([
    "You promised delivery and agreed to pay for all delays.",
    "You told me it was finished.",
    "I have not heard back from you.",
    "This is costing us a lot.",
  ])("an unsupported claim is blocked: %s", (claim) => {
    expect(failures("Sofia Marchetti", (e) => { e.opening += ` ${claim}`; })).toEqual(["invented"]);
  });
  it("a claim is allowed when that item's note supports it", () => {
    expect(failures("Omar Haddad", (e) => { line(e, "OI-011").text += " I have not heard back from you on this."; })).toEqual([]);
  });
  it("a note does not support a different claim", () => {
    expect(failures("Avery Stone", (e) => { line(e, "OI-001").text += " You agreed to redo it."; })).toEqual(["invented"]);
  });
  it.each([
    "No delivery date is needed.",
    "Please confirm the date, but there is no rush.",
    "You don't need to confirm a date.",
    "The date has passed.",
  ])("a closing that does not really ask is blocked: %s", (closing) => {
    expect(failures("Sofia Marchetti", (e) => { e.closing = closing; })).toEqual(["stage"]);
  });
  it("everyday wording from real Claude emails is not blocked", () => {
    expect(failures("Avery Stone", (e) => {
      e.subject = "Outstanding items for Projects Alder, Birch and Cedar";
      e.closing = "Could you please reply with a confirmed delivery date for each of these items? I've copied Renee Okafor for visibility.";
    })).toEqual([]);
  });
  it("points out a sentence it cannot confirm", () => {
    const facts = factsFor("Sofia Marchetti");
    const email = goodEmail(facts);
    expect(toReadClosely(email, facts)).toEqual([]);
    email.opening += " The concrete crew has walked off site.";
    expect(toReadClosely(email, facts)).toEqual(["The concrete crew has walked off site."]);
  });
});

it("the mistakes test runs all 20 mistakes, with no false alarms", () => {
  const { mistakes, correctEmails, falseAlarms } = testChecker(register);
  expect([mistakes.length, correctEmails, falseAlarms]).toEqual([20, 13, 0]);
  expect(mistakes.filter((m) => m.result !== "blocked").map((m) => [m.name, m.result])).toEqual([
    ["Unfair remark", "pointed out"],
    ["Made-up reason", "pointed out"],
    ["Rude tone in everyday words", "missed"],
  ]);
});

it("reads dates in every common format", () => {
  const found = findDates("2026-12-07, December 7, Dec. 7th, 7 December 2026, 7th of Dec, 12/7/26");
  expect(found.map((d) => d.monthDay)).toEqual(Array(6).fill("12-07"));
  expect(found.map((d) => d.year)).toEqual([2026, null, null, 2026, null, 2026]);
  expect(findDates("It may fail in version 2.1 of sheet C-201, levels 2 to 6")).toEqual([]);
});
