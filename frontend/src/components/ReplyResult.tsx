import { useState } from "react";
import { api, type AcceptedUpdate, type Suggestion } from "../api";
import { messageOf, shortName } from "../dates";

const MEANING = {
  received: ["Received", "text-green-ink"],
  promise: ["New date promised", "text-amber-ink"],
  delay: ["Still delayed", "text-red-ink"],
} as const;

type OnAccepted = (message: string) => Promise<void>;

function Row({ suggestion: s, onAccepted }: { suggestion: Suggestion; onAccepted: OnAccepted }) {
  const [date, setDate] = useState(s.date ?? "");
  const [state, setState] = useState<"open" | "saving" | "accepted" | "ignored">("open");
  const [error, setError] = useState("");

  async function accept() {
    const update: AcceptedUpdate =
      s.kind === "received" ? { itemId: s.itemId, kind: "received" }
      : s.kind === "promise" ? { itemId: s.itemId, kind: "promise", date }
      : { itemId: s.itemId, kind: "delay", quote: s.quote.slice(0, 300) };
    setState("saving");
    setError("");
    try {
      await api.acceptUpdate(update);
      setState("accepted");
      await onAccepted(s.kind === "received" ? `${shortName(s.item)} received. It is off the list.` : `Noted for ${shortName(s.item)}`);
    } catch (e) {
      setError(messageOf(e));
      setState("open");
    }
  }

  const [name, look] = MEANING[s.kind];
  return (
    <li aria-label={`Suggestion for ${s.itemId}`} className="border-t border-line py-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className={`font-bold ${look}`}>{name}</span>
        <p className="font-bold">{shortName(s.item)}</p>
      </div>
      <p className="mt-1.5 text-soft">Because they wrote "{s.quote}"</p>
      {s.problems.map((p) => <p key={p} className="mt-1.5 font-semibold text-amber-ink">{p}</p>)}
      {error && <p role="alert" className="mt-1.5 font-semibold text-red-ink">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {s.kind === "promise" && <input type="date" aria-label={`Promised date for ${s.itemId}`} value={date} onChange={(e) => setDate(e.target.value)} disabled={state !== "open"} className="field" />}
        {state === "accepted" || state === "ignored"
          ? <p className="font-bold">{state === "accepted" ? "Saved to the list" : "Ignored"}</p>
          : (
            <>
              <button type="button" className="btn-main" disabled={state === "saving" || (s.kind === "promise" && !date)} onClick={() => void accept()}>Accept</button>
              <button type="button" className="btn" disabled={state === "saving"} onClick={() => setState("ignored")}>Ignore</button>
            </>
          )}
      </div>
    </li>
  );
}

/** Their reply, then what Claude thinks it means for each item. */
export function ReplyResult({ reply, suggestions, onAccepted }: { reply: string; suggestions: Suggestion[]; onAccepted: OnAccepted }) {
  return (
    <section aria-label="Reply" className="rounded-lg bg-raised px-6 pt-5 pb-3">
      <h3 className="text-xl font-bold">Their reply</h3>
      <p className="mt-2 mb-4 leading-relaxed whitespace-pre-line">{reply}</p>
      {suggestions.length === 0 && <p className="mb-3 font-semibold">There is no clear update in this reply. Please read it yourself.</p>}
      <ul>{suggestions.map((s, i) => <Row key={i} suggestion={s} onAccepted={onAccepted} />)}</ul>
    </section>
  );
}
