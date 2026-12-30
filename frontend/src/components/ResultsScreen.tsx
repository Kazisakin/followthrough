import { useEffect, useState, type ReactNode } from "react";
import { api, type Results } from "../api";
import { messageOf } from "../dates";

const LOOK = {
  blocked: ["Blocked", "bg-green", "text-green-ink"],
  "pointed out": ["Pointed out", "bg-amber", "text-amber-ink"],
  missed: ["Missed", "bg-red", "text-red-ink"],
} as const;

function Score({ value, of, label, children }: { value: number; of: number; label: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-bold">{label}</h3>
      <p className="mt-1 text-4xl font-bold tabular-nums">{value} <span className="text-2xl text-soft">of {of}</span></p>
      <div aria-hidden className="mt-3 flex gap-1">{Array.from({ length: of }, (_, i) => <span key={i} className={`h-3 flex-1 rounded-sm ${i < value ? "bg-green" : "bg-red"}`} />)}</div>
      <p className="mt-2.5 text-sm text-soft">{children}</p>
    </div>
  );
}

function AiResults({ ai }: { ai: NonNullable<Results["ai"]> }) {
  const { emails, replies, writing } = ai;
  return (
    <div className="space-y-8">
      <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-3">
        <Score label="Emails that passed the check" value={emails.firstTry + emails.fixed} of={emails.written}>
          {emails.firstTry} passed first time, {emails.fixed} after the AI fixed them, {emails.notFixed} stayed blocked. About {(emails.averageMs / 1000).toFixed(1)} seconds each.
        </Score>
        <Score label="Replies read correctly" value={replies.filter((r) => r.correct).length} of={replies.length}>Made-up replies, compared with answers written beforehand.</Score>
        {writing && <Score label="Writing checked correctly" value={writing.filter((w) => w.correct).length} of={writing.length}>Emails with rude, misspelled or unclear wording, and correct ones to leave alone.</Score>}
      </div>
      {emails.problems.length > 0 && (
        <div>
          <h3 className="font-bold">Mistakes caught in first drafts</h3>
          <ul className="mt-2 text-sm">
            {emails.problems.map((p) => (
              <li key={p.person} className="border-t border-line py-2.5">
                <p className="font-semibold">{p.person}, {p.afterFix?.length ? "not fixed" : "fixed"}</p>
                {p.first.map((x) => <p key={x} className="text-soft">{x}</p>)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <details>
        <summary className="font-bold">See all {replies.length} replies</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-2xl text-left text-sm">
            <thead className="text-soft"><tr><th className="py-2 font-medium">Reply</th><th className="px-4 py-2 font-medium">Expected</th><th className="px-4 py-2 font-medium">AI</th><th className="py-2 font-medium">Result</th></tr></thead>
            <tbody>
              {replies.map((r) => (
                <tr key={r.reply} className="border-t border-line align-top">
                  <td className="w-2/5 py-2.5">{r.reply}</td>
                  <td className="px-4 py-2.5 text-soft">{r.expected.map((x) => <p key={x}>{x}</p>)}{r.expected.length === 0 && "No update"}</td>
                  <td className="px-4 py-2.5 text-soft">{r.got.map((x) => <p key={x}>{x}</p>)}{r.got.length === 0 && "No update"}</td>
                  <td className={`py-2.5 font-bold ${r.correct ? "text-green-ink" : "text-red-ink"}`}>{r.correct ? "Correct" : "Wrong"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {writing && (
        <details>
          <summary className="font-bold">See all {writing.length} writing checks</summary>
          <ul className="mt-3 text-sm">
            {writing.map((w) => (
              <li key={w.name} className="flex gap-4 border-t border-line py-2.5">
                <span className="w-2/5 shrink-0">{w.name}<span className="block text-soft">Should be {w.expected}</span></span>
                <span className="flex-1 text-soft">{w.got.length === 0 ? "Left alone" : w.got.map((g) => <span key={g} className="block">{g}</span>)}</span>
                <span className={`font-bold ${w.correct ? "text-green-ink" : "text-red-ink"}`}>{w.correct ? "Correct" : "Wrong"}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-sm text-soft">Tested {new Date(ai.at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })} with {ai.model}, on the supplied sample file.</p>
    </div>
  );
}

function CheckerResults({ checker }: { checker: Results["checker"] }) {
  const { mistakes, correctEmails, falseAlarms } = checker;
  const number = (result: keyof typeof LOOK) => mistakes.filter((m) => m.result === result).length;
  return (
    <section className="border-t border-line pt-6">
      <h2 className="text-xl font-bold">{number("blocked")} of {mistakes.length} mistakes blocked, {number("pointed out")} pointed out, {number("missed")} missed</h2>
      <p className="mt-1 text-soft">We put {mistakes.length} mistakes into correct emails to test the fact checker. It also passed {correctEmails - falseAlarms} of {correctEmails} correct emails.</p>
      <div aria-hidden className="mt-4 flex max-w-xl gap-1">{(Object.keys(LOOK) as (keyof typeof LOOK)[]).flatMap((r) => mistakes.filter((m) => m.result === r)).map((m) => <span key={m.name} className={`h-6 flex-1 rounded-sm ${LOOK[m.result][1]}`} />)}</div>
      <ul className="mt-5 gap-x-12 text-sm md:columns-2">
        {mistakes.map((m) => {
          const [name, dot, text] = LOOK[m.result];
          return (
            <li key={m.name} className="flex break-inside-avoid items-center gap-3 border-t border-line py-2">
              <span aria-hidden className={`size-2.5 rounded-full ${dot}`} /><span className="flex-1">{m.name}</span><span className={`font-bold ${text}`}>{name}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ResultsScreen() {
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load(job: () => Promise<Results>) {
    setBusy(true);
    setError("");
    try {
      setResults(await job());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { void load(api.results); }, []);

  return (
    <div><div className="max-w-5xl space-y-10 px-4 md:px-8 pt-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="title">Can you trust it?</h1>
          <p className="mt-1 text-soft">Tested on the supplied file, with real calls to the AI.</p>
        </div>
        <button type="button" className="btn-main" disabled={busy || !results} onClick={() => void load(api.runAiTest)}>{busy && results ? "Testing, about a minute" : results?.ai ? "Test again" : "Run the test"}</button>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-tint px-4 py-3 text-sm font-semibold text-red-ink">{error}</p>}
      {results && (
        <>
          {results.ai ? <AiResults ai={results.ai} /> : <p className="rounded-lg bg-raised p-5">Not tested yet. The test writes 13 emails and reads 10 replies.</p>}
          <CheckerResults checker={results.checker} />
          <section className="border-t border-line pt-6">
            <h2 className="text-xl font-bold">What does not work yet</h2>
            <ul className="mt-3 max-w-2xl list-disc space-y-1.5 pl-5">
              <li>It never sends an email. The manager copies it and sends it.</li>
              <li>The fact checker cannot judge tone. The AI checks that, and can miss some. The manager's read comes last.</li>
              <li>It works for one manager on one computer.</li>
              <li>All people, projects and replies here are made up.</li>
            </ul>
          </section>
        </>
      )}
    </div></div>
  );
}
