import { useState } from "react";
import type { Dashboard, Settings } from "../api";
import { count } from "../dates";
import { KINDS, STAGE_ORDER } from "../stages";
import { FileDrop } from "./FileDrop";
import { LookPicker } from "./LookPicker";

const NUMBERS = [
  ["daysBetweenReminders", "Days between reminders", 1, 90],
  ["remindersBeforeEscalation", "Reminders before escalation", 1, 20],
  ["headsUpDays", "Heads-up window (days)", 0, 60],
] as const;

type Props = {
  data: Dashboard;
  busy: boolean;
  onSave: (settings: Settings) => Promise<boolean>;
  onReset: () => Promise<boolean>;
  onFile: (file: File) => void;
};

export function SettingsScreen({ data, busy, onSave, onReset, onFile }: Props) {
  const [value, setValue] = useState(data.settings);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { totals } = data;

  return (
    <div className="min-h-full xl:flex">
      <div className="flex-1 space-y-10 px-4 md:px-8 pt-5 pb-10">
        <section className="max-w-2xl">
          <h1 className="title">Reminder rules</h1>
          <p className="mt-1 text-soft">These came from the Settings tab in the Excel file. Change one and the whole list updates.</p>
          <form className="mt-6" onSubmit={async (e) => { e.preventDefault(); setSaved(await onSave(value)); }}>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold">Today
                <input type="date" required value={value.today} onChange={(e) => { setSaved(false); setValue({ ...value, today: e.target.value }); }} className="field mt-1.5 block w-full text-base" />
              </label>
              {NUMBERS.map(([key, name, min, max]) => (
                <label key={key} className="text-sm font-semibold">{name}
                  <input type="number" required min={min} max={max} value={value[key]} onChange={(e) => { setSaved(false); setValue({ ...value, [key]: e.target.valueAsNumber || 0 }); }} className="field mt-1.5 block w-full text-base" />
                </label>
              ))}
            </div>
            <div className="mt-5 flex items-center gap-4">
              <button type="submit" className="btn-main" disabled={busy}>Save rules</button>
              <p role="status" className="text-sm font-semibold text-green-ink">{saved && "Saved"}</p>
            </div>
          </form>
          <div className="mt-8 rounded-lg bg-raised p-5">
            <p className="font-bold">With these rules: {count(totals.emails, "email")} and {count(totals.calls, "call")}</p>
            <div aria-hidden className="mt-3 flex h-6 gap-0.5">{STAGE_ORDER.map((k) => totals.stages[k] > 0 && <span key={k} style={{ flexGrow: totals.stages[k] }} className={`first:rounded-l-md last:rounded-r-md ${KINDS[k].dot}`} />)}</div>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">{STAGE_ORDER.map((k) => <li key={k} className="flex items-center gap-2"><span aria-hidden className={`size-2.5 rounded-full ${KINDS[k].dot}`} />{KINDS[k].name}<span className="font-bold">{totals.stages[k]}</span></li>)}</ul>
          </div>
        </section>
        <section className="max-w-2xl space-y-4 border-t border-line pt-6">
          <h2 className="text-xl font-bold">Look</h2>
          <LookPicker />
        </section>
        <section className="max-w-2xl space-y-4 border-t border-line pt-6">
          <h2 className="text-xl font-bold">Data</h2>
          <p className="text-soft">Loaded: {data.fileName}. <a href="/api/export" className="link">Download it with your changes</a></p>
          <FileDrop busy={busy} label="Load a different file" onFile={onFile} />
          {confirming
            ? (
              <div role="group" aria-label="Confirm reset" className="flex flex-wrap items-center gap-2 rounded-xl bg-red-tint p-4 text-sm">
                <p className="mr-auto font-semibold text-red-ink">This removes every change, email and approval.</p>
                <button type="button" className="btn" disabled={busy} onClick={async () => { if (await onReset()) setConfirming(false); }}>Yes, reset</button>
                <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            )
            : <button type="button" className="btn" onClick={() => setConfirming(true)}>Reset to the uploaded file</button>}
        </section>
      </div>
      <aside aria-label="Activity" className="border-line px-6 py-5 max-xl:border-t xl:w-72 xl:border-l xl:shrink-0">
        <h2 className="mb-3 text-lg font-bold">Activity</h2>
        <ol className="text-sm">
          {data.log.slice(0, 60).map((entry, i) => (
            <li key={`${entry.at}-${i}`} className="border-t border-line py-2.5">
              <p className="font-semibold">{entry.action}</p>
              <time dateTime={entry.at} className="text-soft">{new Date(entry.at).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
