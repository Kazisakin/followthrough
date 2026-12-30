import { expect, it } from "vitest";
import { wordDiff } from "./diff";

it("marks only the words that changed", () => {
  expect(wordDiff("Could you please confirm the date?", "Could you confirm the new date?")).toEqual([
    { kind: "same", text: "Could you " }, { kind: "removed", text: "please " }, { kind: "same", text: "confirm the " },
    { kind: "added", text: "new " }, { kind: "same", text: "date?" },
  ]);
});

it("shows a rewritten sentence as a whole", () => {
  expect(wordDiff("This is late.", "Could you send it?").map((p) => p.kind)).toEqual(["removed", "added"]);
});

it("handles empty text", () => {
  expect(wordDiff("", "Hi")).toEqual([{ kind: "added", text: "Hi" }]);
  expect(wordDiff("Hi", "")).toEqual([{ kind: "removed", text: "Hi" }]);
});
