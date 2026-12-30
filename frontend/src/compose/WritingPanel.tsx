import type { Email } from "../api";
import { SparkIcon, Spinner, TickIcon, WarnIcon } from "../components/icons";
import { GROUPS, TIP_KINDS } from "./kinds";
import { TipCard } from "./TipCard";
import type { Writer } from "./useWriter";

const SOUR = ["rude", "impatient", "sarcastic"];

/** Every suggestion in one list, with how the email sounds. */
export function WritingPanel({ draft, writer }: { draft: NonNullable<Email["draft"]>; writer: Writer }) {
  const { tips, tones, reading, asking, checked, error } = writer;
  const problems = draft.checks.flatMap((c) => c.problems);
  return (
    <div className="space-y-6 pt-5">
      {tones.length > 0 && (
        <section aria-label="Tone">
          <h3 className="text-sm text-soft">Sounds</h3>
          <p className="mt-2 flex flex-wrap gap-2">{tones.map((t) => <span key={t} className={`rounded-full px-3 py-1 font-semibold capitalize ${SOUR.includes(t) ? "bg-red-tint text-red-ink" : "bg-raised"}`}>{t}</span>)}</p>
        </section>
      )}
      {problems.length > 0 && (
        <section aria-label="Wrong facts" className="rounded-xl bg-red-tint p-4">
          <h3 className="flex items-center gap-2 font-semibold text-red-ink"><WarnIcon className="size-5" /> Does not match your Excel file</h3>
          {problems.map((p) => <p key={p} className="mt-1.5 text-sm">{p}</p>)}
          <button type="button" className="btn-main mt-3 px-4!" disabled={asking} onClick={() => void writer.ask()}><SparkIcon className="size-4" /> {asking ? "Fixing" : "Fix it"}</button>
        </section>
      )}
      {draft.readClosely.length > 0 && (
        <section aria-label="Read closely" className="rounded-xl bg-amber-tint p-4">
          <h3 className="font-semibold text-amber-ink">Read this closely</h3>
          <p className="mt-1 text-sm">Your Excel file cannot confirm it.</p>
          {draft.readClosely.map((s) => <p key={s} className="mt-1.5">"{s}"</p>)}
        </section>
      )}
      {GROUPS.map(([mark, name]) => {
        const list = tips.filter((t) => TIP_KINDS[t.kind].mark === mark);
        return list.length > 0 && (
          <section key={mark} aria-label={name}>
            <h3 className="mb-2 font-semibold">{name} <span className="font-normal text-soft">{list.length}</span></h3>
            <ul className="space-y-2">{list.map((t) => <li key={t.part + t.quote} className="rounded-xl border border-line p-4"><TipCard tip={t} onUse={() => writer.use(t)} onIgnore={() => writer.ignore(t)} /></li>)}</ul>
          </section>
        );
      })}
      {tips.length > 1 && <button type="button" className="btn w-full" onClick={writer.useAll}><TickIcon className="size-4" /> Accept all</button>}
      {reading && <p className="flex items-center gap-2 text-soft"><Spinner className="size-4" /> Reading it</p>}
      {!reading && checked && tips.length === 0 && problems.length === 0 && <p className="flex items-center gap-2 font-semibold text-green-ink"><TickIcon className="size-4" /> {writer.dismissed ? "No suggestions left" : "The writing looks good"}</p>}
      {error && <p role="alert" className="font-semibold text-red-ink">{error}</p>}
    </div>
  );
}
