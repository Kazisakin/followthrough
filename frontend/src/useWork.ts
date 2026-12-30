import { useEffect, useState } from "react";
import { desktopAlert } from "./alerts";
import { api, type Dashboard, type DraftChange, type Drafts, type ItemChange, type Notice, type Settings } from "./api";
import { count, messageOf } from "./dates";

const AT_ONCE = 4;
export type Toast = { id: number; text: string; undo?: () => void };

/** Everything the screens share: the list, the emails and the notifications. */
export function useWork() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [drafts, setDrafts] = useState<Drafts | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [writing, setWriting] = useState<ReadonlySet<string>>(new Set());
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<Toast | null>(null);

  const say = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo });

  async function refreshRest(): Promise<Notice[]> {
    const [nextDrafts, nextNotices] = await Promise.all([api.drafts(), api.notifications()]);
    setDrafts(nextDrafts);
    setNotices(nextNotices);
    return nextNotices;
  }

  /** Runs one change to the list, then reloads what depends on it. */
  async function run(job: () => Promise<Dashboard | null>): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const next = await job();
      if (next) await refreshRest();
      setData(next);
      setReady(true);
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void run(async () => {
      const next = await api.items();
      if (next) {
        const urgent = (await api.notifications()).filter((n) => n.when === "now" && !n.read);
        if (urgent[0]) desktopAlert(`${count(urgent.length, "thing needs", "things need")} you today`, urgent[0].title);
      }
      return next;
    });
  }, []);

  /** Runs one change to a person's email. */
  async function email(person: string, job: () => Promise<Drafts>): Promise<boolean> {
    setWriting((w) => new Set(w).add(person));
    setEmailErrors(({ [person]: _old, ...rest }) => rest);
    try {
      setDrafts(await job());
      setNotices(await api.notifications());
      return true;
    } catch (e) {
      setEmailErrors((all) => ({ ...all, [person]: messageOf(e) }));
      return false;
    } finally {
      setWriting((w) => new Set([...w].filter((p) => p !== person)));
    }
  }

  const write = (person: string, again: boolean, item?: string) => email(person, () => api.writeDraft(person, again, item));

  async function writeAll(people: string[]) {
    const queue = [...people];
    let done = 0;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let person = queue.shift(); person; person = queue.shift()) if (await write(person, false)) done++;
    }));
    // Answers can arrive out of order, so finish with the latest state.
    await refreshRest().catch(() => {});
    if (done === 0) return;
    say(`${count(done, "email")} written. Read and approve each one.`);
    if (document.hidden) desktopAlert(`${count(done, "email is", "emails are")} written`, "Read and approve each one.");
  }

  async function changeDraft(change: DraftChange): Promise<boolean> {
    const done = await email(change.person, () => api.changeDraft(change));
    if (!done) return false;
    const undo = () => void changeDraft({ action: "reopen", person: change.person });
    if (change.action === "approve") say(`Approved the email to ${change.person}`, undo);
    if (change.action === "skip") say(`Skipped ${change.person}`, undo);
    if (change.action === "sent") {
      await run(api.items);
      say(`Reminder to ${change.person} recorded`);
    }
    return true;
  }

  /** Saves typing without showing the person as busy. */
  async function typeDraft(change: DraftChange): Promise<boolean> {
    try {
      setDrafts(await api.changeDraft(change));
      setNotices(await api.notifications());
      setEmailErrors(({ [change.person]: _old, ...rest }) => rest);
      return true;
    } catch (e) {
      setEmailErrors((all) => ({ ...all, [change.person]: messageOf(e) }));
      return false;
    }
  }

  /** Marks several items received at once, with one undo for all of them. */
  async function receiveMany(ids: string[]): Promise<void> {
    if (!ids.length) return;
    for (const id of ids) { try { await api.changeItem(id, { status: "Received" }); } catch (e) { setError(messageOf(e)); } }
    await run(api.items);
    say(`${count(ids.length, "item")} received. Off the list.`, async () => {
      for (const id of ids) { try { await api.changeItem(id, { status: "Open" }); } catch { /* already open */ } }
      await run(api.items);
    });
  }

  async function changeItem(id: string, change: ItemChange): Promise<boolean> {
    const done = await run(() => api.changeItem(id, change));
    if (!done) return false;
    if (change.status === "Received") say(`${id} received. It is off the list.`, () => void changeItem(id, { status: "Open" }));
    else say(change.status === "Open" ? `${id} is back on the list` : "Saved");
    return true;
  }

  return {
    data, drafts, notices, ready, busy, error, writing, emailErrors, toast, setToast, say,
    write, writeAll, changeDraft, typeDraft, changeItem, receiveMany,
    reload: () => run(api.items),
    load: (file: File) => run(() => api.importFile(file)),
    changeSettings: (settings: Settings) => run(() => api.changeSettings(settings)),
    reset: () => run(api.reset),
    markRead: (ids: string[]) => void (ids.length && api.markRead(ids).then(setNotices).catch(() => {})),
  };
}
export type Work = ReturnType<typeof useWork>;
