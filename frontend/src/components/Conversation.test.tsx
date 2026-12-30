import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OverdueItem, PersonGroup } from "../../../backend/src/model/types";
import type { Email, Notice } from "../api";
import { Conversation } from "./Conversation";

afterEach(cleanup);
const person = "Omar Haddad";
const item: OverdueItem = {
  id: "OI-011", project: "Project Birch", item: "Traffic study, final", type: "Report", owedBy: person, organisation: "Velloway", partyType: "Consultant",
  email: "omar@velloway.example", requestedBy: "Dana Kessler", dateRequested: "2026-11-01", dateDue: "2026-12-01", status: "Open", dateReceived: null,
  remindersSent: 2, lastReminder: "2026-12-15", priority: "", blocking: "", notes: "No reply to either reminder", daysLate: 28, stage: "escalate", held: false,
};
const groupOf = (change: Partial<PersonGroup> = {}): PersonGroup => ({
  name: person, organisation: "Velloway", partyType: "Consultant", email: "omar@velloway.example", overdue: [item], toChase: [item],
  stage: "escalate", action: "email", sender: "Dana Kessler", otherRequesters: [], escalation: null, needsReview: [], ...change,
});
type Draft = NonNullable<Email["draft"]>;
const emailOf = (draftChange: Partial<Draft> | null = {}, change: Partial<Email> = {}): Email => ({
  person, organisation: "Velloway", to: "omar@velloway.example", stage: "escalate", sender: "Dana Kessler", copy: null, needsReview: [],
  items: [{ id: "OI-011", item: "Traffic study, final", project: "Project Birch", dateDue: "2026-12-01", blocking: "", notes: "" }],
  draft: draftChange && {
    person, status: "draft", edited: false, factsKey: "k", outdated: false, readClosely: [],
    run: { model: "m", ms: 900, first: { content: { subject: "", opening: "", items: [], closing: "" }, problems: [] }, repair: null },
    content: { subject: "Traffic study", opening: "Hello.", items: [{ itemId: "OI-011", text: "The study is late." }], closing: "When?" },
    checks: [{ id: "dates", label: "Dates match each item", passed: true, problems: [] }],
    text: "Hi Omar,", ...draftChange,
  },
  ...change,
});
const show = (email?: Email, group = groupOf(), notices: Notice[] = []) => {
  const spies = { onChange: vi.fn(async () => true), onType: vi.fn(async () => true), onWrite: vi.fn(), onItem: vi.fn(async () => true), onAccepted: vi.fn(async () => {}) };
  const settings = { today: "2026-12-29", daysBetweenReminders: 7, remindersBeforeEscalation: 2, headsUpDays: 3 };
  render(<Conversation chosen details onDetails={() => {}} onBack={() => {}} group={group} email={email} notices={notices} settings={settings} busy={false} writing={false} {...spies} />);
  return spies;
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

describe("an email", () => {
  it("can be written", async () => {
    const { onWrite } = show(emailOf(null));
    await userEvent.click(button("Write email"));
    expect(onWrite).toHaveBeenCalledWith(false);
  });

  it("can be approved when it passed", async () => {
    const { onChange } = show(emailOf());
    await userEvent.click(button("Approve"));
    expect(onChange).toHaveBeenCalledWith({ action: "approve", person, reviewed: false });
  });

  it("cannot be approved when a check failed, and says why", async () => {
    show(emailOf({ checks: [{ id: "dates", label: "Dates match each item", passed: false, problems: ["OI-011 mentions January 5."] }] }));
    expect(button("Approve").disabled).toBe(true);
    await userEvent.click(button("Blocked: this does not match your Excel file"));
    expect(screen.getByText("OI-011 mentions January 5.")).toBeTruthy();
  });

  it("needs a review tick when nobody can be copied", async () => {
    const { onChange } = show(emailOf({}, { needsReview: ["Nobody is listed to escalate to."] }));
    expect(button("Approve").disabled).toBe(true);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(button("Approve"));
    expect(onChange).toHaveBeenCalledWith({ action: "approve", person, reviewed: true });
  });

  it("is hidden once the data changes, until it is written again", () => {
    show(emailOf({ outdated: true }));
    expect(screen.getByText("The data changed after this email was written.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("can be recorded as sent only after approval", async () => {
    const { onChange } = show(emailOf({ status: "approved" }));
    await userEvent.click(button("I sent it"));
    expect(onChange).toHaveBeenCalledWith({ action: "sent", person });
  });

  it("shows the email ready for typing, with its formatting", () => {
    show(emailOf({ body: [{ tag: "p", part: "opening", children: [{ tag: "b", children: ["Hello."] }] }] }));
    expect(screen.getByRole("textbox", { name: "Subject" }).textContent).toBe("Traffic study");
    expect(screen.getByRole("textbox", { name: "Message" }).querySelector("b")?.textContent).toBe("Hello.");
  });
});

describe("the next step without an email", () => {
  it("says when to write again", () => {
    show(undefined, groupOf({ action: "wait", overdue: [{ ...item, stage: "wait", lastReminder: "2026-12-24" }] }));
    expect(screen.getByText("Wait until December 31")).toBeTruthy();
  });

  it("asks for a phone call, and takes a new address", async () => {
    const { onItem } = show(undefined, groupOf({ action: "call", email: "" }));
    expect(screen.getByRole("heading", { name: "Phone Omar Haddad" })).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Email for Omar Haddad"), "omar@new.example");
    await userEvent.click(button("Save"));
    expect(onItem).toHaveBeenCalledWith("OI-011", { email: "omar@new.example" });
  });
});

it("shows the history and the note from the file", async () => {
  show(emailOf());
  await userEvent.click(button("History"));
  expect(screen.getByText(/2 reminders sent/)).toBeTruthy();
  expect(screen.getByText("No reply to either reminder")).toBeTruthy();
});
