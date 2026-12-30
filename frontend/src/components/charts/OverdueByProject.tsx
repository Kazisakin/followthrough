import type { Dashboard } from "../../api";
import { KINDS } from "../../stages";
import type { Stage } from "../../../../backend/src/model/types";

const SEGMENTS: Stage[] = ["escalate", "firm", "friendly", "wait"];

/** One horizontal bar per project, split into its reminder stages. Bar length is the project's share of the most overdue project. */
export function OverdueByProject({ projects, active, onPick }: { projects: Dashboard["projects"]; active: string | null; onPick: (s: Stage) => void }) {
  const rows = projects
    .map((p) => {
      const by: Record<Stage, number> = { escalate: 0, firm: 0, friendly: 0, wait: 0 };
      for (const i of p.overdue) by[i.stage]++;
      return { name: p.name, total: p.overdue.length, by };
    })
    .sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[7.5rem_1fr_1.75rem] items-center gap-3">
          <span className="truncate text-sm text-body" title={r.name}>{r.name}</span>
          <span className="flex h-5 items-stretch rounded-md" style={{ width: `${(r.total / max) * 100}%` }}>
            {SEGMENTS.filter((s) => r.by[s] > 0).map((s) => (
              <button
                key={s}
                type="button"
                title={`${KINDS[s].name}: ${r.by[s]}`}
                aria-label={`${r.name}, ${KINDS[s].name}: ${r.by[s]}`}
                onClick={() => onPick(s)}
                style={{ flexGrow: r.by[s] }}
                className={`${KINDS[s].dot} border-r-2 border-paper transition first:rounded-l-md last:rounded-r-md last:border-0 ${active && active !== s ? "opacity-35" : ""}`}
              />
            ))}
          </span>
          <span className="text-right text-sm font-bold tabular-nums">{r.total}</span>
        </li>
      ))}
    </ul>
  );
}
