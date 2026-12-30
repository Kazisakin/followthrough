import { useState } from "react";
import { WritingPanel } from "../compose/WritingPanel";
import type { Writer } from "../compose/useWriter";
import type { PersonGroup } from "../../../backend/src/model/types";
import type { Email } from "../api";
import { count, shortDate, shortName } from "../dates";
import { KINDS } from "../stages";
import { CalendarIcon, ChevronIcon, CrossIcon, SendIcon, TickIcon, WriteIcon, type Icon } from "./icons";

type Draft = NonNullable<Email["draft"]>;
export type DetailsTab = "Writing" | "Items" | "Checks" | "History";
type Props = { group: PersonGroup; draft: Draft | null; writer: Writer; tab: DetailsTab; onTab: (tab: DetailsTab) => void; busy: boolean; onReceived: (id: string) => void; onClose: () => void };

function Items({ group, busy, onReceived }: Pick<Props, "group" | "busy" | "onReceived">) {
  return (
    <ul className="divide-y divide-line">
      {group.overdue.map((i) => {
        const kind = i.held ? "fix" : i.stage;
        return (
          <li key={i.id} className="flex items-start gap-3 py-4">
            <span className="w-12 shrink-0 text-center" aria-label={`${i.daysLate} days late`}>
              <span className={`block text-xl leading-none font-bold tabular-nums ${KINDS[kind].text}`}>{i.daysLate}</span>
              <span className="text-xs text-soft">days late</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="leading-snug font-semibold">{shortName(i.item)}</p>
              <p className="mt-0.5 text-sm text-soft">Due {shortDate(i.dateDue!)} · {i.lastReminder ? `last chased ${shortDate(i.lastReminder)}` : "not chased yet"}</p>
              <p className="text-sm text-soft">Asked by {i.requestedBy}{i.blocking ? ` · holds up ${i.blocking}` : ""}</p>
            </div>
            <button type="button" disabled={busy} aria-label={`Mark ${i.id} received`} onClick={() => onReceived(i.id)} className="btn shrink-0 px-3! py-1! text-sm"><TickIcon className="size-3.5" /> Received</button>
          </li>
        );
      })}
    </ul>
  );
}

function Checks({ draft: { checks, run } }: { draft: Draft }) {
  return (
    <>
      <ul className="divide-y divide-line">
        {checks.map((c) => (
          <li key={c.id} className="flex items-center gap-4 py-3.5 font-semibold">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-white ${c.passed ? "bg-green" : "bg-red"}`}>{c.passed ? <TickIcon label="Passed" className="size-3.5" /> : <CrossIcon label="Failed" className="size-3.5" />}</span>{c.label}
          </li>
        ))}
      </ul>
      {run.repair && (
        <div className="mt-4 rounded-lg bg-raised p-4 text-sm">
          <p className="font-bold">{run.repair.problems.length ? "The AI could not fix its mistake" : "The AI made a mistake, then fixed it"}</p>
          {run.first.problems.map((p) => <p key={p}>{p}</p>)}
        </div>
      )}
    </>
  );
}

/** Everything that happened on each late item, as a tidy collapsible timeline. All of it comes from the Excel file. */
function History({ group }: { group: PersonGroup }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(group.overdue[0] ? [group.overdue[0].id] : []));
  const allOpen = open.size === group.overdue.length;
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(group.overdue.map((i) => i.id)));

  const events = (i: PersonGroup["overdue"][number]): { date: string; name: string; icon: Icon }[] => {
    const list: { date: string; name: string; icon: Icon }[] = [];
    if (i.dateRequested) list.push({ date: i.dateRequested, name: `Requested by ${i.requestedBy}`, icon: WriteIcon });
    if (i.dateDue) list.push({ date: i.dateDue, name: "Was due", icon: CalendarIcon });
    if (i.remindersSent > 0 && i.lastReminder) list.push({ date: i.lastReminder, name: i.remindersSent === 1 ? "First reminder sent" : `${i.remindersSent} reminders sent (latest)`, icon: SendIcon });
    return list.sort((a, b) => a.date.localeCompare(b.date));
  };

  return (
    <div className="pt-3">
      {group.overdue.length > 1 && (
        <div className="mb-2 flex items-center justify-end">
          <button type="button" className="link text-sm" onClick={toggleAll}>{allOpen ? "Collapse all" : "Expand all"}</button>
        </div>
      )}
      <ul className="space-y-2">
        {group.overdue.map((i) => {
          const kind = i.held ? "fix" : i.stage;
          const isOpen = open.has(i.id);
          return (
            <li key={i.id} className="overflow-hidden rounded-xl border border-line">
              <button type="button" aria-expanded={isOpen} onClick={() => toggle(i.id)} className={`flex w-full items-center gap-3 px-3.5 py-3 text-left ${isOpen ? "bg-raised" : "hover:bg-hover"}`}>
                <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${KINDS[kind].dot}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{shortName(i.item)}</span>
                  <span className="text-sm text-soft">{count(i.daysLate, "day")} late · {KINDS[kind].name}</span>
                </span>
                <ChevronIcon className={`size-4 shrink-0 text-soft transition-transform duration-200 ${isOpen ? "" : "-rotate-90"}`} />
              </button>
              {isOpen && (
                <div className="border-t border-line px-3.5 py-3">
                  <ol>
                    {events(i).map((e, n) => (
                      <li key={n} className="relative flex gap-3 pb-4 last:pb-0 before:absolute before:top-7 before:bottom-0 before:left-[13px] before:w-px before:bg-line last:before:hidden">
                        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-raised text-soft"><e.icon className="size-3.5" /></span>
                        <span className="min-w-0 flex-1 pt-1">
                          <span className="flex justify-between gap-2 text-sm"><span className="font-semibold">{e.name}</span><time dateTime={e.date} className="text-soft">{shortDate(e.date)}</time></span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  {i.notes && <p className="mt-2 rounded-lg bg-note px-3 py-2 text-sm"><span className="font-semibold">Note:</span> {i.notes}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Extra detail about one person, one thing at a time. Beside the email on a wide screen, over it on a small one. */
export function Details({ group, draft, writer, tab, onTab, busy, onReceived, onClose }: Props) {
  const tabs = (["Writing", "Items", "Checks", "History"] as const).filter((t) => draft?.status === "draft" || (t !== "Writing" && (t !== "Checks" || draft)));
  const current = tabs.includes(tab) ? tab : "Items";
  return (
    <>
      <div aria-hidden className="fixed inset-0 z-20 bg-black/40 xl:hidden" onClick={onClose} />
      <aside aria-label="Details" className="fixed inset-y-0 right-0 z-30 flex w-88 max-w-[92vw] shrink-0 flex-col border-l border-line bg-paper xl:static xl:z-auto">
        <header className="flex items-center gap-1 border-b border-line px-4 py-3">
          <div role="group" aria-label="Choose what to see" className="flex flex-1 gap-1">
            {tabs.map((t) => <button key={t} type="button" aria-pressed={current === t} onClick={() => onTab(t)} className={`rounded-lg px-2.5 py-1.5 ${current === t ? "bg-ink font-bold text-paper" : "font-semibold text-soft hover:text-ink"}`}>{t}</button>)}
          </div>
          <button type="button" aria-label="Hide details" className="grid size-10 place-items-center rounded-lg hover:bg-raised" onClick={onClose}><CrossIcon className="size-4" /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {current === "Writing" && draft && <WritingPanel draft={draft} writer={writer} />}
          {current === "Items" && <Items group={group} busy={busy} onReceived={onReceived} />}
          {current === "Checks" && draft && <Checks draft={draft} />}
          {current === "History" && <History group={group} />}
        </div>
      </aside>
    </>
  );
}
