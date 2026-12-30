import { useState, type ReactNode } from "react";
import type { DraftChange, Email } from "../api";
import { copyEmail } from "../compose/copy";
import { PagesIcon, SkipIcon, SparkIcon, TickIcon } from "./icons";

type Props = {
  email: Email;
  draft: NonNullable<Email["draft"]>;
  busy: boolean;
  error?: string;
  /** Typing that is not saved yet cannot be approved. */
  ready: boolean;
  /** The formatting button. */
  before: ReactNode;
  onAsk: () => void;
  onChange: (change: DraftChange) => Promise<boolean>;
};

export function EmailActions({ email, draft, busy, error, ready, before, onAsk, onChange }: Props) {
  const [reviewed, setReviewed] = useState(false);
  const [copied, setCopied] = useState(false);
  const { person } = email;
  const passed = draft.checks.every((c) => c.passed);
  const problem = error && <p role="alert" className="mb-2 font-semibold text-red-ink">{error}</p>;

  if (draft.status !== "draft") {
    const approved = draft.status === "approved";
    return (
      <div>
        {problem}
        <p className={`mb-2.5 font-bold ${approved ? "text-green-ink" : "text-soft"}`}>{approved ? "Approved. Demo, not sent." : "Skipped"}</p>
        <div className="flex flex-wrap items-center gap-1 max-sm:[&_.btn]:px-2">
          {approved && (
            <>
              <button type="button" className="btn-main" onClick={() => void copyEmail(draft).then(() => setCopied(true))}><PagesIcon className="size-4" /> {copied ? "Copied" : "Copy email"}</button>
              <button type="button" className="btn" disabled={busy} title="Use this after you send the email yourself. The items then wait before the next reminder." onClick={() => void onChange({ action: "sent", person })}>I sent it</button>
            </>
          )}
          <button type="button" className="btn" disabled={busy} onClick={() => void onChange({ action: "reopen", person })}>Undo</button>
          </div>
      </div>
    );
  }
  return (
    <div>
      {problem}
      {email.needsReview.map((note) => (
        <label key={note} className="mb-3 flex items-start gap-2.5 font-semibold text-amber-ink">
          <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-ink" />
          {note} I have reviewed this.
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-1 max-sm:[&_.btn]:px-2">
        <button type="button" className="btn-main px-5 sm:mr-2 sm:px-8" disabled={busy || !ready || !passed || (email.needsReview.length > 0 && !reviewed)} onClick={() => void onChange({ action: "approve", person, reviewed })}><TickIcon className="size-4" /> Approve</button>
        {before}
        <button type="button" className="btn" disabled={busy} onClick={onAsk}><SparkIcon className="size-4" /> {busy ? "Working" : "Ask"}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => void onChange({ action: "skip", person })}><SkipIcon className="size-4" /> Skip</button>
      </div>
    </div>
  );
}
