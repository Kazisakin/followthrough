import type { Stage } from "../../../../backend/src/model/types";
import { KINDS } from "../../stages";
import { ChevronIcon } from "../icons";

/** The chase lifecycle, in the order an item moves through it. Each phase is one reminder stage. */
const PHASES: { key: Stage; label: string; sub: string }[] = [
  { key: "friendly", label: "First reminder", sub: "Not chased yet" },
  { key: "wait", label: "Waiting", sub: "Chased, in cooldown" },
  { key: "firm", label: "Second reminder", sub: "Due a firm follow-up" },
  { key: "escalate", label: "Escalation", sub: "Loop in a manager" },
];

type Props = { stages: Record<Stage, number>; active: string | null; onPick: (s: Stage) => void };

/** A left-to-right pipeline of the chase stages, so the whole situation reads at a glance. */
export function ChasePipeline({ stages, active, onPick }: Props) {
  return (
    <ol className="flex items-stretch gap-0 overflow-x-auto pb-1">
      {PHASES.map((p, i) => {
        const n = stages[p.key];
        const on = active === p.key;
        const dim = active !== null && !on;
        return (
          <li key={p.key} className="flex flex-1 items-stretch">
            <button
              type="button"
              aria-pressed={on}
              aria-label={`${p.label}: ${n}`}
              title={KINDS[p.key].hint}
              onClick={() => onPick(p.key)}
              className={`flex min-w-[8.5rem] flex-1 flex-col gap-1.5 rounded-2xl border px-4 py-4 text-left transition ${on ? "border-ink bg-raised" : "border-line hover:bg-hover"} ${dim ? "opacity-45" : ""}`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden className={`size-2.5 rounded-full ${KINDS[p.key].dot}`} />
                <span className="text-sm font-semibold">{p.label}</span>
              </span>
              <span className={`text-4xl leading-none font-bold tabular-nums ${n === 0 ? "text-soft" : KINDS[p.key].text}`}>{n}</span>
              <span className="text-xs text-soft">{p.sub}</span>
            </button>
            {i < PHASES.length - 1 && (
              <span aria-hidden className="flex w-7 shrink-0 items-center justify-center text-grey">
                <ChevronIcon className="size-4 -rotate-90" />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
