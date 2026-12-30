import type { contactView } from "../../backend/src/controllers/contacts";
import type { notificationView } from "../../backend/src/controllers/notifications";
import type { draftView } from "../../backend/src/controllers/drafts";
import type { AiTestResult } from "../../backend/src/evaluation/ai-test";
import type { testChecker } from "../../backend/src/evaluation/mistakes";
import type { EmailContent, Review } from "../../backend/src/model/draft-types";
import type { LayoutNode } from "../../backend/src/model/layout";
import type { Suggestion } from "../../backend/src/model/replies";
import type { Analysis } from "../../backend/src/model/rules";
import type { Settings } from "../../backend/src/model/types";

export type Dashboard = Analysis & { fileName: string; settings: Settings; log: { at: string; action: string }[] };
export type ItemChange = { status?: "Open" | "Received"; dateDue?: string; email?: string };
export type Drafts = ReturnType<typeof draftView>;
export type Email = Drafts["emails"][number];
export type Call = Drafts["calls"][number];
export type Notice = ReturnType<typeof notificationView>[number];
export type Contact = ReturnType<typeof contactView>[number];
export type ContactEdit = { organisation?: string; email?: string; escalationName?: string; escalationEmail?: string };
export type DraftChange =
  | { action: "edit"; person: string; content: EmailContent }
  | { action: "type"; person: string; subject: string; body: LayoutNode[] }
  | { action: "approve"; person: string; reviewed: boolean }
  | { action: "skip" | "reopen" | "sent"; person: string };
export type AcceptedUpdate = { itemId: string } & ({ kind: "received" } | { kind: "promise"; date: string } | { kind: "delay"; quote: string });
export type Results = { checker: ReturnType<typeof testChecker>; ai: AiTestResult | null };
export type { Settings, Suggestion };

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const down = "The backend is not reachable. Is npm run dev still running?";
  const res = await fetch(`/api${url}`, init).catch(() => {
    throw new Error(down);
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? down);
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export const api = {
  health: () => call<{ claudeKeySet: boolean }>("/health"),
  /** The loaded work, or null if no file has been uploaded yet. */
  items: async (): Promise<Dashboard | null> => {
    const res = await fetch("/api/items").catch(() => null);
    return res?.status === 404 ? null : call<Dashboard>("/items");
  },
  importFile: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return call<Dashboard>("/import", { method: "POST", body });
  },
  changeItem: (id: string, change: ItemChange) => call<Dashboard>(`/items/${encodeURIComponent(id)}`, json("PATCH", change)),
  changeSettings: (settings: Settings) => call<Dashboard>("/settings", json("PATCH", settings)),
  reset: () => call<Dashboard>("/reset", { method: "POST" }),
  drafts: () => call<Drafts>("/drafts"),
  writeDraft: (person: string, again: boolean, item?: string) => call<Drafts>("/drafts", json("POST", { person, again, ...(item ? { item } : {}) })),
  changeDraft: (change: DraftChange) => call<Drafts>("/drafts", json("PATCH", change)),
  contacts: () => call<Contact[]>("/contacts"),
  addContact: (fields: ContactEdit & { name: string }) => call<Contact[]>("/contacts", json("POST", fields)),
  updateContact: (name: string, fields: ContactEdit) => call<Contact[]>(`/contacts/${encodeURIComponent(name)}`, json("PATCH", fields)),
  notifications: () => call<Notice[]>("/notifications"),
  markRead: (ids: string[]) => call<Notice[]>("/notifications/read", json("POST", { ids })),
  reviewDraft: (person: string) => call<Review>("/drafts/review", json("POST", { person })),
  rephrase: (person: string, text: string) => call<{ options: string[] }>("/drafts/rephrase", json("POST", { person, text })),
  /** With no request, Claude fixes what the fact check found. */
  askAboutDraft: (person: string, request?: string) => call<{ content: EmailContent; problems: string[] }>("/drafts/ask", json("POST", { person, request })),
  readReply: (person: string, reply: string) => call<{ suggestions: Suggestion[] }>("/replies", json("POST", { person, reply })),
  acceptUpdate: (update: AcceptedUpdate) => call<{ ok: true }>("/replies/accept", json("POST", update)),
  results: () => call<Results>("/results"),
  runAiTest: () => call<Results>("/results", { method: "POST" }),
};
