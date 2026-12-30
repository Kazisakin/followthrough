import type { PersonGroup } from "../../../backend/src/model/types";
import type { Email } from "../api";
import { KINDS, ORDER, kindOf } from "../stages";
import { count, showDate, shortName } from "../dates";
import { DaysBar } from "./charts/DaysBar";
import { AgainIcon, Spinner, TickIcon, WarnIcon } from "./icons";

/** Shown only when it says something the group heading does not. */
function Mark({ email, writing }: { email?: Email; writing: boolean }) {
  const draft = email?.draft;
  if (writing) return <Spinner label="Writing" className="size-4" />;
  if (!draft) return null;
  if (draft.outdated) return <AgainIcon label="Needs writing again" className="size-4 text-amber-ink" />;
  if (draft.checks.some((c) => !c.passed)) return <WarnIcon label="Blocked" className="size-4.5 text-red" />;
  if (draft.status === "approved") return <TickIcon label="Approved" className="size-4 text-green" />;
  return draft.status === "skipped" ? <span className="text-sm text-soft">Skipped</span> : null;
}

type Props = { people: PersonGroup[]; emails: Email[]; writing: ReadonlySet<string>; selected: string; onSelect: (person: string) => void };

export function PersonList({ people, emails, writing, selected, onSelect }: Props) {
  const max = Math.max(...people.map((p) => p.overdue[0]!.daysLate));
  return (
    <nav aria-label="People" className="pb-6">
      {ORDER.map((kind) => {
        const group = people.filter((p) => kindOf(p) === kind);
        if (group.length === 0) return null;
        return (
          <section key={kind} aria-label={KINDS[kind].name}>
            <h2 className="flex items-center gap-2 px-5 pt-5 pb-1.5 text-sm font-bold">
              <span aria-hidden className={`size-2.5 rounded-full ${KINDS[kind].dot}`} />{KINDS[kind].name}<span className="font-normal text-soft">{group.length}</span>
            </h2>
            {group.map((p) => (
              <button key={p.name} type="button" aria-label={p.name} aria-current={selected === p.name || undefined} onClick={() => onSelect(p.name)} className={`block w-full px-5 py-2.5 text-left ${selected === p.name ? "bg-raised" : "hover:bg-hover"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate font-semibold text-ink">{p.name}</span>
                  <Mark email={emails.find((e) => e.person === p.name)} writing={writing.has(p.name)} />
                </span>
                <span className="block truncate text-sm text-soft">{p.overdue.length === 1 ? shortName(p.overdue[0]!.item) : count(p.overdue.length, "item")} · {p.organisation}</span>
                <span className="mt-1 block"><DaysBar days={p.overdue[0]!.daysLate} max={max} kind={kind} /></span>
              </button>
            ))}
          </section>
        );
      })}
    </nav>
  );
}
