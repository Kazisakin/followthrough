import type { Dashboard } from "../api";
import { useRemembered } from "../remembered";
import { BellIcon, ContactIcon, DownloadIcon, HomeIcon, InboxIcon, LateIcon, PanelIcon, RulesIcon, TestIcon, type Icon } from "./icons";
import { Logo } from "./Logo";

export type Screen = "home" | "inbox" | "late" | "contacts" | "notifications" | "results" | "settings";
type Props = { screen: Screen; data: Dashboard; unread: number; onScreen: (screen: Screen) => void };

/** A bar at the bottom on a phone, icons on a tablet, and names on a wide screen unless hidden. */
export function Sidebar({ screen, data, unread, onScreen }: Props) {
  const [wide, setWide] = useRemembered("sidebar-open", true);
  const named = wide ? "hidden lg:block" : "hidden";
  const row = `relative flex items-center gap-3 rounded-lg p-3 text-left max-md:flex-1 max-md:justify-center md:w-full ${wide ? "md:max-lg:justify-center lg:py-2.5" : "md:justify-center"}`;
  const links: [Screen, string, Icon, number?][] = [
    ["home", "Dashboard", HomeIcon],
    ["inbox", "Chase", InboxIcon, data.people.length],
    ["late", "Late items", LateIcon, data.totals.overdue],
    ["contacts", "Contacts", ContactIcon],
    ["notifications", "Notifications", BellIcon, unread],
    ["results", "Test results", TestIcon],
    ["settings", "Settings", RulesIcon],
  ];
  return (
    <aside className={`flex shrink-0 bg-shell max-md:border-t max-md:border-line max-md:px-2 max-md:py-1 md:w-18 md:flex-col md:px-3 md:py-4 ${wide ? "lg:w-56" : ""}`}>
      <div className={`mb-5 flex items-center gap-2.5 max-md:hidden ${wide ? "md:max-lg:justify-center lg:pl-2" : "flex-col gap-4"}`}>
        <Logo /><p className={`flex-1 text-lg font-bold ${named}`}>Followthrough</p>
        <button type="button" aria-label={wide ? "Hide the sidebar" : "Show the sidebar"} title={wide ? "Hide the sidebar" : "Show the sidebar"} className="hidden size-9 place-items-center rounded-lg text-soft hover:bg-line hover:text-ink lg:grid" onClick={() => setWide(!wide)}><PanelIcon /></button>
      </div>
      <nav aria-label="Screens" className="flex flex-1 gap-1 md:flex-none md:flex-col">
        {links.map(([id, name, Glyph, n]) => (
          <button key={id} type="button" aria-label={name} title={name} aria-current={screen === id ? "page" : undefined} onClick={() => onScreen(id)} className={`${row} ${screen === id ? "bg-active font-semibold" : "font-medium hover:bg-line"}`}>
            <Glyph className="size-5" /><span className={`flex-1 ${named}`}>{name}</span>
            {n !== undefined && n > 0 && (id === "notifications"
              ? <span aria-label={`${n} unread`} className={`min-w-5 rounded-full bg-red px-1 text-center text-xs leading-5 font-bold text-white tabular-nums ${wide ? "max-lg:absolute max-lg:top-1 max-lg:right-1" : "absolute top-1 right-1"}`}>{n}</span>
              : <span className={`text-soft tabular-nums ${named}`}>{n}</span>)}
          </button>
        ))}
      </nav>
      <a href="/api/export" aria-label="Download Excel" title="Download Excel" className={`${row} mt-auto font-medium hover:bg-line max-md:hidden`}><DownloadIcon className="size-5" /><span className={named}>Download Excel</span></a>
    </aside>
  );
}
