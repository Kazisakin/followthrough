import { useState } from "react";
import type { Dashboard, Drafts, Notice } from "../api";
import { count, daysFrom, plusDays, shortName } from "../dates";
import { KINDS, STAGE_ORDER, type Kind } from "../stages";
import type { Work } from "../useWork";
import { ChasePipeline } from "./charts/ChasePipeline";
import { DueTimeline } from "./charts/DueTimeline";
import { EmailRing } from "./charts/EmailRing";
import { Forecast7 } from "./charts/Forecast7";
import { OverdueAging } from "./charts/OverdueAging";
import { OverdueByProject } from "./charts/OverdueByProject";
import { CalendarIcon, ContactIcon, CopyToIcon, CrossIcon, LateIcon, PagesIcon, PhoneIcon, PromiseIcon, SendIcon, Spinner, WaitIcon, WarnIcon, WriteIcon, type Icon } from "./icons";
import type { Screen } from "./Sidebar";
import { Tag } from "./Tag";

type Props = { work: Work; data: Dashboard; drafts: Drafts; onScreen: (screen: Screen) => void; onPerson: (person: string) => void };

const ALERTS: [name: string, icon: Icon, kinds: Notice["kind"][], loud?: boolean][] = [
  ["A wrong fact in an email", WarnIcon, ["blocked"], true],
  ["A missed promise", PromiseIcon, ["promise"], true],
  ["Ready to send", SendIcon, ["send"]],
  ["A date to fix", CalendarIcon, ["date", "problem"]],
  ["Nobody to copy", CopyToIcon, ["copy"]],
  ["Someone to phone", PhoneIcon, ["phone"]],
  ["Due soon", CalendarIcon, ["due"]],
  ["Can be reminded again", WaitIcon, ["remind"]],
];

const TABS = [
  ["stages", "Stages", "Every overdue item moves through these stages. Click one to filter the lists."],
  ["project", "By project", "Overdue items per project, split by stage. Click a bar to filter."],
  ["aging", "Aging", "How long each overdue item has been waiting."],
  ["forecast", "Forecast", "When each item is next ready for a chase, over the next 7 days."],
  ["timeline", "Timeline", "Each dot is one item, on the day it was due. Click one to open that person."],
] as const;
type ChartTab = (typeof TABS)[number][0];
type Filter = { kind: "stage"; value: Kind; label: string } | { kind: "age"; label: string; min: number; max: number } | { kind: "day"; label: string; date: string } | null;

export function HomeScreen({ work, data, drafts, onScreen, onPerson }: Props) {
  const { totals, settings, people } = data;
  const [filter, setFilter] = useState<Filter>(null);
  const [tab, setTab] = useState<ChartTab>("stages");
  const stage = filter?.kind === "stage" ? filter.value : null;
  const shows = (kind: Kind) => !stage || kind === stage;
  const pickStage = (s: Kind) => setFilter((f) => (f?.kind === "stage" && f.value === s ? null : { kind: "stage", value: s, label: KINDS[s].name }));
  const readyDate = (i: { stage: string; lastReminder: string | null }) => plusDays(settings.today, i.stage === "wait" && i.lastReminder ? Math.max(0, daysFrom(settings.today, plusDays(i.lastReminder, settings.daysBetweenReminders))) : 0);
  const late = data.projects.flatMap((p) => p.overdue);
  const toWrite = drafts.emails.filter((e) => !e.draft || e.draft.outdated).map((e) => e.person);
  const keep = (p: (typeof people)[number]): boolean => {
    if (!filter) return true;
    const top = p.overdue[0];
    if (!top) return false;
    if (filter.kind === "stage") return p.stage === filter.value;
    if (filter.kind === "age") return top.daysLate >= filter.min && top.daysLate <= filter.max;
    return readyDate(top) === filter.date;
  };
  const chaseFirst = [...people].filter(keep).sort((a, b) => b.overdue[0]!.daysLate - a.overdue[0]!.daysLate).slice(0, 8);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line px-5 py-4 md:px-8">
        <h1 className="flex items-baseline gap-3 text-2xl font-bold"><span className="text-5xl leading-none tabular-nums">{totals.overdue}</span>{totals.overdue === 1 ? "item overdue" : "items overdue"}<span className="text-lg font-normal text-soft">across {count(totals.peopleOverdue, "person", "people")}</span></h1>
      </header>

      <section aria-label="Overview" className="grid grid-cols-2 gap-3 border-b border-line px-5 py-5 md:grid-cols-4 md:px-8">
        {([["Items tracked", totals.items, PagesIcon], ["Overdue", totals.overdue, LateIcon], ["People to chase", totals.peopleOverdue, ContactIcon], ["Emails to send", totals.emails, SendIcon]] as [string, number, Icon][]).map(([label, value, Glyph]) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3.5">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised text-soft"><Glyph className="size-5" /></span>
            <span className="min-w-0">
              <span className="block text-2xl leading-none font-bold tabular-nums">{value}</span>
              <span className="block truncate text-sm text-soft">{label}</span>
            </span>
          </div>
        ))}
      </section>

      <div className="grid flex-1 divide-line max-lg:divide-y lg:grid-cols-[1.6fr_1fr] lg:grid-rows-[auto_minmax(0,1fr)]">
        <section aria-label="Charts" className="flex min-w-0 flex-col px-5 py-5 md:px-8 lg:border-r lg:border-b lg:border-line">
          <div role="tablist" aria-label="Chart" className="flex flex-wrap gap-1">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)} className={`btn ${tab === id ? "bg-raised font-semibold" : ""}`}>{label}</button>
            ))}
          </div>
          <p className="mt-3 mb-4 text-sm text-soft">{TABS.find(([id]) => id === tab)![2]}</p>
          <div className="flex flex-1 flex-col justify-center">
            {tab === "stages" && <ChasePipeline stages={totals.stages} active={stage} onPick={pickStage} />}
            {tab === "project" && (
              <div>
                <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-soft">
                  {STAGE_ORDER.map((s) => <span key={s} className="flex items-center gap-1.5"><span aria-hidden className={`size-2.5 rounded-full ${KINDS[s].dot}`} />{KINDS[s].name}</span>)}
                </div>
                <OverdueByProject projects={data.projects} active={stage} onPick={pickStage} />
              </div>
            )}
            {tab === "aging" && <OverdueAging late={late} active={filter?.kind === "age" ? filter.label : null} onPick={(b) => setFilter((f) => (f?.kind === "age" && f.label === b.label ? null : { kind: "age", label: b.label, min: b.min, max: b.max }))} />}
            {tab === "forecast" && <Forecast7 late={late} today={settings.today} between={settings.daysBetweenReminders} active={filter?.kind === "day" ? filter.label : null} onPick={(d) => setFilter((f) => (f?.kind === "day" && f.label === d.label ? null : { kind: "day", label: d.label, date: d.date }))} />}
            {tab === "timeline" && (late.length + data.headsUp.length > 0 ? <DueTimeline late={late} soon={data.headsUp} today={settings.today} shows={shows} onPerson={onPerson} /> : <p className="text-soft">Nothing is due.</p>)}
          </div>
        </section>

        <section aria-label="Emails" className="flex flex-col items-center justify-between gap-4 px-5 py-5 md:px-8 lg:border-b lg:border-line">
          <h2 className="self-start text-lg font-bold">Emails approved</h2>
          {drafts.emails.length > 0 && <EmailRing total={drafts.emails.length} ready={drafts.progress.ready} approved={drafts.progress.approved} />}
          {toWrite.length > 0
            ? <button type="button" className="btn-main w-full" disabled={work.writing.size > 0} onClick={() => void work.writeAll(toWrite)}>{work.writing.size > 0 ? <><Spinner className="size-4.5" /> Writing</> : <><WriteIcon className="size-4.5" /> Write {count(toWrite.length, "email")}</>}</button>
            : <button type="button" className="btn-main w-full" onClick={() => onScreen("inbox")}>Start chasing</button>}
        </section>

        <section aria-label="Who to chase first" className="min-w-0 px-5 py-5 md:px-8 lg:overflow-y-auto lg:border-r lg:border-line">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">Who to chase first</h2>
            {filter && <button type="button" onClick={() => setFilter(null)} className="flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-soft hover:bg-hover">{filter.label}<CrossIcon className="size-3" /></button>}
          </div>
          <p className="mb-2 text-sm text-soft">Longest wait at the top. Click to open them.</p>
          <ul className="divide-y divide-line">
            {chaseFirst.map((p) => {
              const first = p.overdue[0]!;
              const kind: Kind = p.action === "email" ? p.stage : p.action;
              return (
                <li key={p.name}>
                  <button type="button" aria-label={`${p.name}, ${p.organisation}, ${count(first.daysLate, "day")} late`} onClick={() => onPerson(p.name)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-hover">
                    <span className="w-14 shrink-0 text-center"><span className={`block text-lg leading-none font-bold tabular-nums ${KINDS[kind].text}`}>{first.daysLate}</span><span className="text-xs text-soft">days</span></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.name} <span className="font-normal text-soft">· {p.organisation}</span></span>
                      <span className="block truncate text-sm text-soft">owes {shortName(first.item)}{p.overdue.length > 1 ? ` and ${p.overdue.length - 1} more` : ""}</span>
                    </span>
                    <Tag kind={kind} />
                  </button>
                </li>
              );
            })}
            {chaseFirst.length === 0 && <li className="py-4 text-soft">{filter ? "No one matches this filter." : "Nobody to chase right now."}</li>}
          </ul>
        </section>

        <section aria-label="Needs you" className="px-5 py-5 md:px-8 lg:overflow-y-auto">
          <h2 className="text-lg font-bold">Needs your attention</h2>
          <p className="mb-2 text-sm text-soft">Only you can decide these. Click to handle them.</p>
          <ul>
            {ALERTS.map(([name, Glyph, kinds, loud]) => {
              const n = work.notices.filter((x) => kinds.includes(x.kind)).length;
              return n > 0 && (
                <li key={name}>
                  <button type="button" aria-label={`${name}: ${n}`} onClick={() => onScreen("notifications")} className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3.5 rounded-lg px-3 py-2 text-left hover:bg-hover">
                    <Glyph className={`size-5.5 ${loud ? "text-red" : ""}`} /><span className="flex-1 font-semibold">{name}</span><span className="text-lg font-bold tabular-nums">{n}</span>
                  </button>
                </li>
              );
            })}
            {work.notices.filter((x) => x.when === "now").length === 0 && <li className="py-4 text-soft">Nothing needs you right now.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
