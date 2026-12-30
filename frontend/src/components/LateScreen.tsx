import { useState } from "react";
import type { OverdueItem } from "../../../backend/src/model/types";
import type { Dashboard } from "../api";
import { count, showDate, shortName } from "../dates";
import { KINDS, STAGE_ORDER, type Kind } from "../stages";
import { TickIcon } from "./icons";
import { Tag } from "./Tag";

type Props = { data: Dashboard; busy: boolean; onReceiveMany: (ids: string[]) => void; onPerson: (person: string) => void };
type By = "project" | "person" | "organization";

/** A late item as a two-line row: what it is and its stage, then who owes it, when it was due, and when it was last chased. */
function LateRow({ item, by, chosen, onToggle, onPerson }: { item: OverdueItem; by: By; chosen: boolean; onToggle: () => void; onPerson: (p: string) => void }) {
  const kind: Kind = item.held ? "fix" : item.stage;
  return (
    <li className={`flex items-center gap-3 border-t border-line py-3 ${chosen ? "bg-raised" : "hover:bg-hover"}`}>
      <input type="checkbox" aria-label={`Select ${item.id}`} checked={chosen} onChange={onToggle} className="size-4.5 shrink-0 accent-ink" />
      <div className="w-16 shrink-0 text-center">
        <div className={`text-xl leading-none font-bold tabular-nums ${KINDS[kind].text}`}>{item.daysLate}</div>
        <div className="mt-0.5 text-xs text-soft">days late</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span className="font-semibold">{shortName(item.item)}</span>
          <Tag kind={kind} />
        </div>
        <div className="mt-0.5 text-sm text-soft">
          {by === "person"
            ? item.project
            : <button type="button" className="font-medium text-ink hover:underline" onClick={() => onPerson(item.owedBy)}>{item.owedBy}</button>}
          {" · due "}{showDate(item.dateDue!)}
          {" · "}{item.lastReminder ? `last chased ${showDate(item.lastReminder)}` : "not chased yet"}
        </div>
      </div>
    </li>
  );
}

export function LateScreen({ data, busy, onReceiveMany, onPerson }: Props) {
  const [by, setBy] = useState<By>("project");
  const [stage, setStage] = useState<Kind | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { totals, settings } = data;

  const byOrg = (): { name: string; overdue: OverdueItem[] }[] => {
    const map = new Map<string, OverdueItem[]>();
    for (const p of data.people) for (const i of p.overdue) map.set(p.organisation, [...(map.get(p.organisation) ?? []), i]);
    return [...map].map(([name, overdue]) => ({ name, overdue })).sort((a, b) => b.overdue.length - a.overdue.length || a.name.localeCompare(b.name));
  };
  const all = by === "project" ? data.projects.map((p) => ({ name: p.name, overdue: p.overdue })) : by === "person" ? data.people.map((p) => ({ name: p.name, overdue: p.overdue })) : byOrg();
  const groups = all.map((g) => ({ ...g, items: g.overdue.filter((i) => !stage || i.stage === stage) })).filter((g) => g.items.length > 0);

  const visible = groups.flatMap((g) => g.items.map((i) => i.id));
  const chosen = visible.filter((id) => selected.has(id));
  const allChosen = visible.length > 0 && chosen.length === visible.length;
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(allChosen ? new Set() : new Set(visible));
  const choice = (on: boolean) => `rounded-lg px-3 py-1.5 ${on ? "bg-raised font-bold" : "font-medium text-soft hover:text-ink"}`;

  return (
    <div className="pb-24">
      <header className="sticky top-0 z-1 border-b border-line bg-paper px-4 py-5 md:px-8">
        <h1 className="title">{totals.overdue === 0 ? "Nothing is late" : `${count(totals.overdue, "item is", "items are")} late`}</h1>
        <p className="text-soft">Tick what has arrived, then mark it received. Today is {showDate(settings.today)}.</p>
        <div className="mt-4 -ml-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <div role="group" aria-label="Group by" className="flex flex-wrap gap-1.5">
            {(["project", "person", "organization"] as const).map((v) => <button key={v} type="button" aria-pressed={by === v} onClick={() => setBy(v)} className={choice(by === v)}>By {v}</button>)}
          </div>
          <div role="group" aria-label="Show one stage" className="flex flex-wrap gap-1.5">
            {STAGE_ORDER.filter((s) => totals.stages[s] > 0).map((s) => (
              <button key={s} type="button" title={KINDS[s].hint} aria-pressed={stage === s} onClick={() => setStage(stage === s ? null : s)} className={`flex items-center gap-2 ${choice(stage === s)}`}>
                <span aria-hidden className={`size-2.5 rounded-full ${KINDS[s].dot}`} />{KINDS[s].name} <span className="tabular-nums">{totals.stages[s]}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="px-4 py-3 md:px-8">
        {visible.length > 0 && (
          <label className="flex w-fit items-center gap-2.5 py-2 text-sm font-medium text-soft">
            <input type="checkbox" aria-label="Select all shown" checked={allChosen} onChange={toggleAll} className="size-4.5 accent-ink" />
            Select all shown ({visible.length})
          </label>
        )}
        {groups.map((g) => (
          <section key={g.name} aria-label={g.name} className="mt-4">
            <h2 className="text-lg font-bold">{g.name} <span className="ml-1 text-base font-normal text-soft">{count(g.items.length, "late item")}</span></h2>
            <ul>{g.items.map((i) => <LateRow key={i.id} item={i} by={by} chosen={selected.has(i.id)} onToggle={() => toggle(i.id)} onPerson={onPerson} />)}</ul>
          </section>
        ))}
      </div>

      {chosen.length > 0 && (
        <div role="group" aria-label="Selected items" className="fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 md:bottom-6">
          <div className="flex items-center gap-3 rounded-full border border-line bg-paper py-2 pr-2 pl-5 shadow-xl">
            <span className="font-semibold">{count(chosen.length, "item")} selected</span>
            <button type="button" className="btn" onClick={() => setSelected(new Set())}>Clear</button>
            <button type="button" className="btn-main" disabled={busy} onClick={() => { onReceiveMany(chosen); setSelected(new Set()); }}><TickIcon className="size-4" /> Mark received</button>
          </div>
        </div>
      )}
    </div>
  );
}
