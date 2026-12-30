import type { Contact } from "../api";
import { shortDate, shortName } from "../dates";
import { KINDS } from "../stages";
import { CalendarIcon, CrossIcon, SendIcon, TickIcon, WriteIcon, type Icon } from "./icons";

const COLORS = ["#3f6f8f", "#8a5a2b", "#5b6b2f", "#7a4664", "#2f7270", "#a04c33", "#55569a", "#6a6257"];
function Avatar({ name, size }: { name: string; size: string }) {
  const n = [...name].reduce((s, c) => s * 3 + c.charCodeAt(0), 0) % COLORS.length;
  return <span aria-hidden style={{ backgroundColor: COLORS[n] }} className={`grid ${size} shrink-0 place-items-center rounded-full font-semibold text-white`}>{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;
}

const isReceived = (i: Contact["items"][number]) => i.status !== "Open" || i.dateReceived !== null;

/** One item's dated events, oldest first. All of it comes from the Excel file. */
function events(i: Contact["items"][number]): { date: string; name: string; icon: Icon; good?: boolean }[] {
  const list: { date: string; name: string; icon: Icon; good?: boolean }[] = [];
  if (i.dateRequested) list.push({ date: i.dateRequested, name: "Requested", icon: WriteIcon });
  if (i.dateDue) list.push({ date: i.dateDue, name: isReceived(i) ? "Due" : "Was due", icon: CalendarIcon });
  if (i.remindersSent > 0 && i.lastReminder) list.push({ date: i.lastReminder, name: i.remindersSent === 1 ? "First reminder sent" : `${i.remindersSent} reminders sent (latest)`, icon: SendIcon });
  if (isReceived(i) && i.dateReceived) list.push({ date: i.dateReceived, name: "Received", icon: TickIcon, good: true });
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

/** A right-side panel: everything known about one contact, with a dated timeline per item. */
export function ContactDrawer({ contact, onClose, onChase }: { contact: Contact; onClose: () => void; onChase: (name: string) => void }) {
  const c = contact;
  const open = c.items.filter((i) => !isReceived(i));
  const done = c.items.filter(isReceived);
  const reminders = c.items.reduce((n, i) => n + i.remindersSent, 0);
  const oldest = Math.max(0, ...c.items.map((i) => i.daysLate ?? 0));
  const byRecent = [...c.items].sort((a, b) => Number(isReceived(a)) - Number(isReceived(b)) || (b.daysLate ?? 0) - (a.daysLate ?? 0));

  const stats: [string, string | number][] = [
    ["Overdue now", open.length],
    ["Delivered", done.length],
    ["Reminders sent", reminders],
    ["Oldest overdue", oldest ? `${oldest}d` : "—"],
  ];

  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-20 bg-black/30 lg:bg-transparent" />
      <aside aria-label={`${c.name} details`} className="fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col overflow-y-auto border-l border-line bg-paper shadow-xl">
        <header className="flex items-start gap-3 border-b border-line px-5 py-5">
          <Avatar name={c.name} size="size-12 text-base" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-bold">{c.name}</h2>
            <p className="truncate text-sm text-soft">{c.organisation || "No organization"}</p>
            <p className="truncate text-sm text-soft">{c.email || <span className="font-semibold text-amber-ink">No email on file</span>}</p>
            {c.escalation && <p className="truncate text-sm text-soft">Escalates to {c.escalation.name}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-soft hover:bg-hover"><CrossIcon className="size-5" /></button>
        </header>

        <div className="grid grid-cols-4 divide-x divide-line border-b border-line">
          {stats.map(([label, value]) => (
            <div key={label} className="px-2 py-3 text-center">
              <div className="text-xl font-bold tabular-nums">{value}</div>
              <div className="text-xs text-soft">{label}</div>
            </div>
          ))}
        </div>

        {c.lateCount > 0 && (
          <div className="border-b border-line px-5 py-3">
            <button type="button" className="btn-main w-full" onClick={() => onChase(c.name)}>Chase {c.name.split(" ")[0]}</button>
          </div>
        )}

        <div className="flex-1 px-5 py-4">
          <h3 className="mb-3 text-sm font-semibold text-soft">Timeline of each item</h3>
          <ul className="space-y-4">
            {byRecent.map((i) => {
              const received = isReceived(i);
              const kind = i.stage ?? "wait";
              return (
                <li key={i.id} className="rounded-xl border border-line">
                  <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
                    <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${received ? "bg-green" : KINDS[kind].dot}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{shortName(i.item)}</span>
                      <span className="text-xs text-soft">{i.project}</span>
                    </span>
                    <span className={`shrink-0 text-sm font-semibold ${received ? "text-green-ink" : KINDS[kind].text}`}>
                      {received ? "Delivered" : i.daysLate != null ? `${i.daysLate}d late` : "Open"}
                    </span>
                  </div>
                  <ol className="px-3.5 py-3">
                    {events(i).map((e, n) => (
                      <li key={n} className="relative flex gap-3 pb-3 last:pb-0 before:absolute before:top-7 before:bottom-0 before:left-[13px] before:w-px before:bg-line last:before:hidden">
                        <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full ${e.good ? "bg-green-tint text-green-ink" : "bg-raised text-soft"}`}><e.icon className="size-3.5" /></span>
                        <span className="flex min-w-0 flex-1 items-center justify-between gap-2 pt-1 text-sm">
                          <span className="font-semibold">{e.name}</span>
                          <time dateTime={e.date} className="text-soft">{shortDate(e.date)}</time>
                        </span>
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
            {c.items.length === 0 && <li className="py-4 text-soft">No items on file for this contact.</li>}
          </ul>
        </div>
      </aside>
    </>
  );
}
