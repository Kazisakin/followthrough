import { useEffect, useState } from "react";
import { api } from "./api";
import { HomeScreen } from "./components/HomeScreen";
import { InboxScreen } from "./components/InboxScreen";
import { ContactsScreen } from "./components/ContactsScreen";
import { LateScreen } from "./components/LateScreen";
import { NotificationsScreen } from "./components/NotificationsScreen";
import { ResultsScreen } from "./components/ResultsScreen";
import { SettingsScreen } from "./components/SettingsScreen";
import { Sidebar, type Screen } from "./components/Sidebar";
import { DashboardSkeleton } from "./components/Skeleton";
import { ToastBar } from "./components/ToastBar";
import { UploadScreen } from "./components/UploadScreen";
import { useWork } from "./useWork";

export function App() {
  const work = useWork();
  const { data, drafts, notices } = work;
  const [screen, setScreen] = useState<Screen>("home");
  const [person, setPerson] = useState("");
  const [keyMissing, setKeyMissing] = useState(false);

  useEffect(() => {
    api.health().then((h) => setKeyMissing(!h.claudeKeySet)).catch(() => {});
  }, []);

  const openPerson = (name: string) => {
    setPerson(name);
    setScreen("inbox");
  };
  const loadFile = async (file: File) => {
    if (!(await work.load(file))) return;
    setPerson("");
    setScreen("home");
  };
  const banners = (
    <>
      {work.error && <p role="alert" className="bg-red-tint px-6 py-2.5 font-semibold text-red-ink">{work.error}</p>}
      {keyMissing && <p className="bg-amber-tint px-6 py-2.5 text-amber-ink">No AI key yet. Add it to backend/.env, then restart npm run dev. Writing emails and reading replies need it.</p>}
    </>
  );

  if (!data || !drafts) return <main className="h-dvh">{banners}{work.ready ? <UploadScreen busy={work.busy} onFile={(file) => void loadFile(file)} /> : <DashboardSkeleton />}</main>;

  return (
    <div className="flex h-dvh flex-col">
      {banners}
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <Sidebar
          screen={screen}
          data={data}
          unread={notices.filter((n) => !n.read).length}
          onScreen={setScreen}
        />
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {screen === "home" && <HomeScreen work={work} data={data} drafts={drafts} onScreen={setScreen} onPerson={openPerson} />}
          {screen === "inbox" && <InboxScreen work={work} data={data} drafts={drafts} person={person} onPerson={setPerson} />}
          {screen === "late" && <LateScreen data={data} busy={work.busy} onReceiveMany={work.receiveMany} onPerson={openPerson} />}
          {screen === "contacts" && <ContactsScreen onChanged={() => void work.reload()} onPerson={openPerson} />}
          {screen === "notifications" && <NotificationsScreen notices={notices} busy={work.busy} onRead={work.markRead} onFix={work.changeItem} onPerson={openPerson} people={new Set(data.people.map((p) => p.name))} />}
          {screen === "results" && <ResultsScreen />}
          {screen === "settings" && <SettingsScreen data={data} busy={work.busy} onSave={work.changeSettings} onReset={work.reset} onFile={(file) => void loadFile(file)} />}
        </main>
      </div>
      <ToastBar toast={work.toast} onClose={() => work.setToast(null)} />
    </div>
  );
}
