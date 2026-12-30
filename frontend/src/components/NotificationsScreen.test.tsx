import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { Notice } from "../api";
import { NotificationsScreen } from "./NotificationsScreen";

afterEach(cleanup);
const missed: Notice = { id: "a", kind: "promise", when: "now", title: "Avery missed a promised date", text: "It was promised for December 18.", person: "Avery", fix: null, read: false };
const noDate: Notice = { id: "b", kind: "date", when: "now", title: "The plan has no due date", text: "Add a date.", person: "Naomi", fix: { itemId: "OI-020", field: "dateDue" }, read: true };
const show = (notices: Notice[]) => {
  const spies = { onRead: vi.fn(), onFix: vi.fn(async () => true), onPerson: vi.fn() };
  render(<NotificationsScreen notices={notices} people={new Set(["Avery"])} busy={false} {...spies} />);
  return spies;
};

it("opens the person and marks it read", async () => {
  const { onRead, onPerson } = show([missed, noDate]);
  expect(screen.getByRole("heading", { name: "2 things need you" })).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: /^Open/ }));
  expect(onRead).toHaveBeenCalledWith(["a"]);
  expect(onPerson).toHaveBeenCalledWith("Avery");
});

it("fixes a missing date on the spot", async () => {
  const { onFix } = show([noDate]);
  await userEvent.click(screen.getByRole("button", { name: /^Fix/ }));
  await userEvent.type(screen.getByLabelText("Due date for OI-020"), "2027-01-10");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onFix).toHaveBeenCalledWith("OI-020", { dateDue: "2027-01-10" });
});

it("says so when nothing is waiting", () => {
  show([]);
  expect(screen.getByRole("heading", { name: "Nothing needs you right now" })).toBeTruthy();
});
