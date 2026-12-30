import { useState } from "react";
import { alertState, turnOnAlerts } from "../alerts";
import type { ItemChange, Notice } from "../api";
import { FixForm } from "./FixForm";
import { BellIcon, CalendarIcon, CopyToIcon, PhoneIcon, PromiseIcon, SendIcon, WaitIcon, WarnIcon, type Icon } from "./icons";

const ICONS: Record<Notice["kind"], Icon> = {
  promise: PromiseIcon, blocked: WarnIcon, problem: WarnIcon, date: CalendarIcon, copy: CopyToIcon, phone: PhoneIcon, send: SendIcon, due: CalendarIcon, remind: WaitIcon,
};

type Props = {
  notices: Notice[];
  /** People who have a conversation to open. */
  people: ReadonlySet<string>;
  busy: boolean;
  onRead: (ids: string[]) => void;
  onFix: (id: string, change: ItemChange) => Promise<boolean>;
  onPerson: (person: string) => void;
};

function Row({ notice: n, people, busy, onRead, onFix, onPerson }: Omit<Props, "notices"> & { notice: Notice }) {
  const [fixing, setFixing] = useState(false);
  const Glyph = ICONS[n.kind];
  return (
    <li className="flex gap-4 border-t border-line py-4">
      <Glyph className={`mt-0.5 size-6 ${n.kind === "promise" || n.kind === "blocked" ? "text-red" : ""}`} />
      <div className="min-w-0 flex-1">
        <h3 className={`flex items-center gap-2 text-base ${n.read ? "font-medium" : "font-bold"}`}>{n.title}{!n.read && <span role="img" aria-label="Unread" className="size-2 shrink-0 rounded-full bg-red" />}</h3>
        <p className="text-soft">{n.text}</p>
        {n.fix && fixing && <div className="mt-3"><FixForm fix={n.fix} name={n.person ?? ""} busy={busy} onFix={onFix} /></div>}
      </div>
      {n.fix && !fixing
        ? <button type="button" className="btn -mr-3 self-start" aria-label={`Fix: ${n.title}`} onClick={() => { onRead([n.id]); setFixing(true); }}>{n.fix.field === "email" ? "Add address" : "Set date"}</button>
        : n.person !== null && people.has(n.person) && <button type="button" className="btn -mr-3 self-start" aria-label={`Open ${n.person}: ${n.title}`} onClick={() => { onRead([n.id]); onPerson(n.person!); }}>Open</button>}
    </li>
  );
}

export function NotificationsScreen({ notices, ...props }: Props) {
  const [alerts, setAlerts] = useState(alertState);
  const unread = notices.filter((n) => !n.read);
  const now = notices.filter((n) => n.when === "now");
  const soon = notices.filter((n) => n.when === "soon");
  return (
    <div>
      <div className="max-w-4xl px-4 md:px-8 py-5">
        <header className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h1 className="title">{now.length === 0 ? "Nothing needs you right now" : now.length === 1 ? "1 thing needs you" : `${now.length} things need you`}</h1>
            <p className="text-soft">{unread.length} unread</p>
          </div>
          {alerts === "off" && <button type="button" className="btn" onClick={() => void turnOnAlerts().then(setAlerts)}><BellIcon className="size-4" /> Turn on desktop alerts</button>}
          {alerts === "on" && <p className="flex items-center gap-2 px-2 text-soft"><BellIcon className="size-4" /> Desktop alerts are on</p>}
          {unread.length > 0 && <button type="button" className="btn" onClick={() => props.onRead(unread.map((n) => n.id))}>Mark all as read</button>}
        </header>
        {([["Needs you today", now], ["Coming up", soon]] as const).map(([name, list]) => list.length > 0 && (
          <section key={name} aria-label={name} className="mt-7">
            <h2 className="mb-2 text-lg font-bold">{name}</h2>
            <ul>{list.map((n) => <Row key={n.id} notice={n} {...props} />)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
