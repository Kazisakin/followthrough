/** How long the overdue items have been waiting, in day bands. Older bands are redder. */
export const AGE_BANDS: { label: string; min: number; max: number; dot: string; text: string }[] = [
  { label: "1–7 days", min: 1, max: 7, dot: "bg-green", text: "text-green-ink" },
  { label: "8–14 days", min: 8, max: 14, dot: "bg-amber", text: "text-amber-ink" },
  { label: "15–21 days", min: 15, max: 21, dot: "bg-brand", text: "text-red-ink" },
  { label: "22+ days", min: 22, max: Infinity, dot: "bg-red", text: "text-red-ink" },
];

type Band = (typeof AGE_BANDS)[number];

export function OverdueAging({ late, active, onPick }: { late: { daysLate: number }[]; active?: string | null; onPick?: (b: Band) => void }) {
  const bars = AGE_BANDS.map((b) => ({ ...b, n: late.filter((i) => i.daysLate >= b.min && i.daysLate <= b.max).length }));
  const max = Math.max(1, ...bars.map((b) => b.n));
  return (
    <div className="flex items-stretch gap-4" style={{ height: "11rem" }}>
      {bars.map((b) => {
        const dim = active != null && active !== b.label;
        return (
          <button key={b.label} type="button" disabled={!onPick} aria-pressed={active === b.label} onClick={() => onPick?.(b)} className={`flex flex-1 flex-col items-center rounded-lg transition ${onPick ? "cursor-pointer hover:bg-hover" : ""} ${dim ? "opacity-40" : ""}`}>
            <span className="flex w-full flex-1 items-end justify-center">
              <span className={`relative w-9 rounded-t-md ${b.n === 0 ? "bg-raised" : b.dot}`} style={{ height: `${Math.max((b.n / max) * 100, b.n ? 6 : 2)}%` }}>
                <span className={`absolute -top-6 left-1/2 -translate-x-1/2 text-base font-bold tabular-nums ${b.n ? b.text : "text-soft"}`}>{b.n}</span>
              </span>
            </span>
            <span className="mt-2 text-center text-xs text-soft">{b.label}</span>
          </button>
        );
      })}
    </div>
  );
}
