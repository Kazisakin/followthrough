import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(cleanup);
const reply = (items: () => Response) =>
  vi.stubGlobal("fetch", async (url: string) => (url.endsWith("/health") ? Response.json({ claudeKeySet: false }) : items()));

it("asks for a file when nothing is loaded", async () => {
  reply(() => Response.json({ error: "Upload an Excel file first." }, { status: 404 }));
  render(<App />);
  expect(await screen.findByText("Choose your Excel file")).toBeTruthy();
  expect(await screen.findByText(/No AI key yet/)).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("says so when the backend is down", async () => {
  vi.stubGlobal("fetch", async () => { throw new TypeError("failed"); });
  render(<App />);
  expect((await screen.findByRole("alert")).textContent).toContain("not reachable");
});
