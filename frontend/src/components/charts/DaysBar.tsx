import { KINDS, type Kind } from "../../stages";

/** How late something is, as a bar with its number. */
export function DaysBar({ days, max, kind }: { days: number; max: number; kind: Kind }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="bar h-2 flex-1"><span className={`block h-full rounded-r-sm ${KINDS[kind].dot}`} style={{ width: `${(days / max) * 100}%` }} /></span>
      <span className="w-20 shrink-0 text-right text-sm text-soft tabular-nums">{days} days late</span>
    </span>
  );
}
