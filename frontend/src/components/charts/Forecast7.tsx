import { daysFrom, plusDays, shortDate } from "../../dates";

/** When each overdue item is next ready for a chase, over the coming week. Items not in a cooldown are ready today. */
export function Forecast7({ late, today, between, active, onPick }: { late: { stage: string; lastReminder: string | null }[]; today: string; between: number; active?: string | null; onPick?: (d: { label: string; date: string }) => void }) {
  const days = Array.from({ length: 7 }, (_, k) => ({ date: plusDays(today, k), label: k === 0 ? "Today" : shortDate(plusDays(today, k)), n: 0 }));
  for (const i of late) {
    const off = i.stage === "wait" && i.lastReminder ? Math.max(0, daysFrom(today, plusDays(i.lastReminder, between))) : 0;
    if (off <= 6) days[off]!.n++;
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div className="flex items-stretch gap-2" style={{ height: "11rem" }}>
      {days.map((d, k) => {
        const dim = active != null && active !== d.label;
        return (
          <button key={d.date} type="button" disabled={!onPick || d.n === 0} aria-pressed={active === d.label} onClick={() => onPick?.(d)} className={`flex flex-1 flex-col items-center rounded-lg transition ${onPick && d.n > 0 ? "cursor-pointer hover:bg-hover" : ""} ${dim ? "opacity-40" : ""}`}>
            <span className="flex w-full flex-1 items-end justify-center">
              <span className={`relative w-full max-w-10 rounded-t-md ${d.n === 0 ? "bg-raised" : k === 0 ? "bg-ink" : "bg-grey"}`} style={{ height: `${Math.max((d.n / max) * 100, d.n ? 6 : 2)}%` }}>
                <span className={`absolute -top-6 left-1/2 -translate-x-1/2 text-base font-bold tabular-nums ${d.n ? "" : "text-soft"}`}>{d.n}</span>
              </span>
            </span>
            <span className="mt-2 text-center text-xs text-soft">{d.label}</span>
          </button>
        );
      })}
    </div>
  );
}
