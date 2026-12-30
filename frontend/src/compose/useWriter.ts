import { useEffect, useRef, useState } from "react";
import type { EmailContent, Review, Tip } from "../../../backend/src/model/draft-types";
import { contentOf, plainLayout, type LayoutNode } from "../../../backend/src/model/layout";
import { api, type Email } from "../api";
import { messageOf } from "../dates";
import { findRange, fromDom, toDom } from "./dom";

const SAVE_AFTER = 600;
const REVIEW_AFTER = 900;
const RETRY_AFTER = 2500;
const TRIES = 5;
/** An email that has not changed is never sent to Claude twice. */
const reviews = new Map<string, Review>();

type Typed = { subject: string; body: LayoutNode[] };
type Proposal = { content: EmailContent; problems: string[] };
type Options = { person: string; draft: Email["draft"]; onType: (typed: Typed) => Promise<boolean>; onReplace: (content: EmailContent) => Promise<boolean> };

/** The open email: typing, saving, and Claude's suggestions about it. */
export function useWriter({ person, draft, onType, onReplace }: Options) {
  const subject = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const waiting = useRef<Typed | null>(null);
  const saving = useRef(false);
  const shown = useRef("");
  const failures = useRef(0);
  const saveTimer = useRef<number>(undefined);
  const [state, setState] = useState<"saved" | "typing" | "failed">("saved");
  const [review, setReview] = useState<Review | null>(null);
  const [ignored, setIgnored] = useState<ReadonlySet<string>>(new Set());
  const [reading, setReading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [options, setOptions] = useState<{ list: string[]; left: number; top: number } | null>(null);
  const [rephrasing, setRephrasing] = useState(false);
  const rRange = useRef<Range | null>(null);
  const rText = useRef("");
  const [version, setVersion] = useState(0);
  const open = draft?.status === "draft" && !draft.outdated;
  const key = draft ? JSON.stringify(draft.content) : "";
  const latest = useRef({ onType, key });
  latest.current = { onType, key };

  // Fill the page when the email opens, or when something other than typing changed it.
  useEffect(() => {
    if (!open || proposal || !draft || !subject.current || !body.current) return;
    if (waiting.current || saving.current || (shown.current === key && body.current.childNodes.length > 0)) return;
    subject.current.textContent = draft.content.subject;
    body.current.replaceChildren();
    toDom(draft.body ?? plainLayout(draft.content), body.current);
    shown.current = key;
    setVersion((v) => v + 1);
  }, [open, key, proposal]);

  async function save(): Promise<void> {
    window.clearTimeout(saveTimer.current);
    if (saving.current || !waiting.current) return;
    saving.current = true;
    let done = true;
    while (waiting.current) {
      const typed: Typed = waiting.current;
      waiting.current = null;
      shown.current = JSON.stringify(contentOf(typed.subject, typed.body));
      done = await latest.current.onType(typed);
      failures.current = done ? 0 : failures.current + 1;
      if (done) continue;
      // Keep the words and try again, unless newer ones are already waiting.
      waiting.current ??= typed;
      if (failures.current < TRIES) saveTimer.current = window.setTimeout(() => void save(), RETRY_AFTER);
      break;
    }
    saving.current = false;
    setState(done ? "saved" : "failed");
  }

  function typed(): void {
    if (!subject.current || !body.current) return;
    failures.current = 0;
    waiting.current = { subject: (subject.current.textContent ?? "").replace(/\s+/g, " "), body: fromDom(body.current) };
    setState("typing");
    setVersion((v) => v + 1);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void save(), SAVE_AFTER);
  }

  // Leaving the email saves what was just typed.
  useEffect(() => () => void save(), []);

  async function check(): Promise<void> {
    const known = reviews.get(person + key);
    setError("");
    if (known) return setReview(known);
    setReading(true);
    try {
      const next = await api.reviewDraft(person);
      reviews.set(person + key, next);
      if (latest.current.key === key) setReview(next);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setReading(false);
    }
  }

  // Claude reads the email shortly after the typing stops.
  useEffect(() => {
    if (!open || state !== "saved" || proposal) return;
    const timer = window.setTimeout(() => void check(), REVIEW_AFTER);
    return () => window.clearTimeout(timer);
  }, [open, state, key, proposal !== null]);

  const idOf = (tip: Tip) => `${tip.part}|${tip.quote}`;
  const placeOf = (tip: Tip) => {
    const root = tip.part === "subject" ? subject.current : body.current;
    return root && findRange(root, tip.part, tip.quote);
  };
  // Worked out on every change, so a suggestion goes away as soon as its words do.
  const tips = open && !proposal ? (review?.tips ?? []).filter((t) => !ignored.has(idOf(t)) && placeOf(t)) : [];

  /** Sentences the fact check cannot confirm, found on the page. */
  const closely = open && !proposal && draft && body.current
    ? draft.readClosely.flatMap((words) => ["opening", ...draft.content.items.map((i) => i.itemId), "closing"].flatMap((part) => findRange(body.current!, part, words) ?? []))
    : [];

  function use(tip: Tip): void {
    const range = placeOf(tip);
    const root = tip.part === "subject" ? subject.current : body.current;
    if (!range || !root) return;
    root.focus();
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    // Typed by the browser itself, so Undo works on it too.
    document.execCommand(tip.replacement ? "insertText" : "delete", false, tip.replacement);
    typed();
  }

  /** Ask Claude for a few ways to word the selected text. Pass a range the first time; a re-roll reuses it. */
  async function rephraseSel(range: Range | null, text: string): Promise<void> {
    if (range) { rRange.current = range.cloneRange(); rText.current = text; }
    if (!rRange.current) return;
    setRephrasing(true);
    setError("");
    try {
      const { options: list } = await api.rephrase(person, rText.current);
      const box = rRange.current.getBoundingClientRect();
      const top = box.bottom + 300 < window.innerHeight ? box.bottom + 8 : Math.max(12, box.top - 300);
      setOptions({ list, left: Math.max(12, Math.min(box.left, window.innerWidth - 360)), top });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setRephrasing(false);
    }
  }
  function applyOption(text: string): void {
    const range = rRange.current;
    if (!range || !body.current) return;
    body.current.focus();
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand("insertText", false, text);
    rRange.current = null;
    setOptions(null);
    typed();
  }
  const closeRephrase = () => { rRange.current = null; setOptions(null); };

  async function ask(request?: string): Promise<void> {
    setAsking(true);
    setError("");
    try {
      await save();
      setProposal(await api.askAboutDraft(person, request));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setAsking(false);
    }
  }

  return {
    subject, body, state, tips, closely, version, reading, asking, error, proposal,
    options, rephrasing,
    tones: open ? (review?.tones ?? []) : [],
    checked: review !== null,
    dismissed: ignored.size > 0,
    typed, check, use, ask, placeOf, rephraseSel, applyOption, closeRephrase,
    ignore: (tip: Tip) => setIgnored((all) => new Set(all).add(idOf(tip))),
    useAll: () => tips.forEach(use),
    acceptProposal: async () => { if (proposal && (await onReplace(proposal.content))) setProposal(null); },
    dropProposal: () => { shown.current = ""; setProposal(null); },
  };
}
export type Writer = ReturnType<typeof useWriter>;
