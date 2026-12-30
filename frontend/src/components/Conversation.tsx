import { useEffect, useRef, useState } from "react";
import type { PersonGroup } from "../../../backend/src/model/types";
import type { DraftChange, Email, ItemChange, Notice, Settings, Suggestion } from "../api";
import { count, plusDays, showDate, shortName } from "../dates";
import { AskClaude } from "./AskClaude";
import { Badge } from "../compose/Badge";
import { Composer } from "../compose/Composer";
import { Reveal } from "../compose/Reveal";
import { selectedWords } from "../compose/dom";
import { Toolbar } from "../compose/Toolbar";
import { useWriter } from "../compose/useWriter";
import { useRemembered } from "../remembered";
import { Details, type DetailsTab } from "./Details";
import { EmailActions } from "./EmailActions";
import { EmailText } from "./EmailText";
import { FixForm } from "./FixForm";
import { BackIcon, LateIcon, ReplyIcon, TickIcon, WarnIcon, WriteIcon } from "./icons";
import { ReplyBox } from "./ReplyBox";
import { ReplyResult } from "./ReplyResult";

type Props = {
  /** On a phone, a conversation is only shown once it is chosen from the list. */
  chosen: boolean;
  details: boolean;
  onDetails: (open: boolean) => void;
  onBack: () => void;
  group: PersonGroup;
  email?: Email;
  notices: Notice[];
  settings: Settings;
  busy: boolean;
  writing: boolean;
  error?: string;
  onWrite: (again: boolean, item?: string) => void;
  onChange: (change: DraftChange) => Promise<boolean>;
  /** Saves typing in the background. */
  onType: (change: DraftChange) => Promise<boolean>;
  onItem: (id: string, change: ItemChange) => Promise<boolean>;
  onAccepted: (message: string) => Promise<void>;
};

/** What to do when there is no email to write. */
function NextStep({ group, settings, busy, onItem }: Pick<Props, "group" | "settings" | "busy" | "onItem">) {
  if (group.action === "call") {
    return (
      <section aria-label="Next step">
        <h3 className="text-xl font-bold">Phone {group.name}</h3>
        <p className="mt-1">There is no email address in the file. {group.sender ?? "The requester"} should call and ask for a date for the {shortName(group.toChase[0]!.item).toLowerCase()}.</p>
        <p className="mt-6 mb-2 font-semibold">Or add an email address</p>
        <FixForm fix={{ itemId: group.overdue[0]!.id, field: "email" }} name={group.name} busy={busy} onFix={onItem} />
      </section>
    );
  }
  if (group.action === "fix") {
    return <section aria-label="Next step"><h3 className="text-xl font-bold">Fix the details first</h3><p className="mt-1">The email can be written once they are right.</p></section>;
  }
  const last = group.overdue.map((i) => i.lastReminder).filter((d) => d !== null).sort()[0];
  return (
    <section aria-label="Next step">
      <h3 className="text-xl font-bold">{last ? `Wait until ${showDate(plusDays(last, settings.daysBetweenReminders))}` : "Nothing to send yet"}</h3>
      {last && <p className="mt-1">The last reminder was {showDate(last)}. Your rule is {count(settings.daysBetweenReminders, "day")} between reminders.</p>}
    </section>
  );
}

export function Conversation(props: Props) {
  const { chosen, details, onDetails, onBack, group, email, notices, busy, writing, error, onWrite, onChange, onType, onItem, onAccepted } = props;
  const [mode, setMode] = useState<"read" | "reply" | "ask">("read");
  const [found, setFound] = useState<{ id: number; reply: string; suggestions: Suggestion[] } | null>(null);
  const draft = email?.draft && !email.draft.outdated ? email.draft : null;
  const writer = useWriter({
    person: group.name,
    draft,
    onType: (typed) => onType({ action: "type", person: group.name, ...typed }),
    onReplace: (content) => onChange({ action: "edit", person: group.name, content }),
  });
  const [toolbar, setToolbar] = useRemembered("toolbar-open", true);
  const [tab, setTab] = useState<DetailsTab>("Items");
  const [words, setWords] = useState("");
  const open = draft?.status === "draft";
  const wrote = useRef(false);
  const prevWriting = useRef(writing);
  const [reveal, setReveal] = useState<string | null>(null);
  useEffect(() => {
    if (prevWriting.current && !writing && wrote.current) {
      wrote.current = false;
      if (draft && draft.status === "draft" && !draft.outdated) setReveal(draft.text);
    }
    prevWriting.current = writing;
  });
  const problems = draft?.checks.flatMap((c) => c.problems).length ?? 0;
  const closely = draft?.readClosely.length ?? 0;
  const showWriting = () => { setTab("Writing"); onDetails(true); };
  const fixes = notices.filter((n) => n.fix?.field === "dateDue");
  const missed = notices.find((n) => n.kind === "promise");

  return (
    <>
      <article aria-label={`Conversation with ${group.name}`} className={`h-full min-w-0 flex-1 flex-col md:flex ${chosen ? "flex" : "hidden"}`}>
        <header className="border-b border-line px-4 py-4 md:px-8">
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <button type="button" aria-label="Back to the list" className="-ml-2 grid size-10 shrink-0 place-items-center rounded-lg hover:bg-raised md:hidden" onClick={onBack}><BackIcon /></button>
            <div className="min-w-0 flex-1">
              <h2 className="title truncate">{group.name}</h2>
              <p className={missed ? "font-semibold text-red-ink" : "truncate text-soft"}>{missed ? "Missed a promised date" : group.organisation}</p>
            </div>
            <button type="button" aria-label="Paste a reply" className="btn shrink-0" onClick={() => setMode("reply")}><ReplyIcon className="size-4" /> <span className="max-sm:hidden">Paste a reply</span></button>
            <button type="button" aria-expanded={details} className={`btn shrink-0 ${details ? "bg-raised" : ""}`} onClick={() => { setTab("Items"); onDetails(!details || tab !== "Items"); }}><LateIcon className="size-4.5" /> {count(group.overdue.length, "item")}</button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto max-w-3xl space-y-8">
            {found && <ReplyResult key={found.id} {...found} onAccepted={onAccepted} />}
            {!email && <NextStep {...props} />}
            {email && !draft && (
              <section aria-label="Next step" className="space-y-5">
                <div>
                  <h3 className="text-xl font-bold">{email.draft ? "Write this email again" : "No email written yet"}</h3>
                  <p className="mt-1">{email.draft ? "The data changed after this email was written." : email.items.length > 1 ? `${group.name} has ${count(email.items.length, "overdue item")}. Chase them in one email, or write about a single item.` : `One email will be written about ${shortName(email.items[0]!.item).toLowerCase()}.`}</p>
                </div>
                <button type="button" className="btn-main" disabled={writing} onClick={() => { wrote.current = true; onWrite(false); }}><WriteIcon className="size-4.5" /> {writing ? "Writing" : email.items.length > 1 ? `Write one email about all ${email.items.length}` : "Write email"}</button>
                {email.items.length > 1 && (
                  <div>
                    <p className="mb-2 text-sm font-semibold text-soft">Or write about a single item</p>
                    <ul className="space-y-2">
                      {email.items.map((it) => (
                        <li key={it.id} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{shortName(it.item)}</span>
                            <span className="block truncate text-sm text-soft">{it.project}{it.dateDue ? ` · due ${showDate(it.dateDue)}` : ""}</span>
                          </span>
                          <button type="button" className="btn shrink-0" disabled={writing} onClick={() => { wrote.current = true; onWrite(false, it.id); }}><WriteIcon className="size-4" /> <span className="max-sm:hidden">Write about this</span></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {email.copy && <p className="text-sm text-soft">A copy goes to {email.copy.name}.</p>}
                {error && <p role="alert" className="font-semibold text-red-ink">{error}</p>}
              </section>
            )}
            {email && draft && (open && !writer.proposal
              ? (
                <div className="relative">
                  <Composer email={email} draft={draft} writer={writer} />
                  {reveal !== null && <div className="absolute inset-0 z-10 bg-paper"><Reveal text={reveal} onDone={() => setReveal(null)} /></div>}
                </div>
              )
              : <EmailText email={email} draft={draft} proposal={writer.proposal?.content} />)}
            {fixes.map((n) => (
              <section key={n.id} aria-label={n.title} className="border-t border-line pt-6">
                <h3 className="text-lg font-bold">{n.title}</h3>
                <p className="mb-3">{n.text}</p>
                <FixForm fix={n.fix!} name={group.name} busy={busy} onFix={onItem} />
              </section>
            ))}
          </div>
        </div>

        {(mode === "reply" || draft) && (
          <footer className="border-t border-line px-4 py-3 md:px-8">
            <div className="mx-auto max-w-3xl">
              {writer.proposal
                ? (
                  <div>
                    {writer.proposal.problems.length > 0 && (
                      <div className="mb-3 text-red-ink"><p className="font-bold">This version cannot be used. It does not match your Excel file.</p>{writer.proposal.problems.map((p) => <p key={p}>{p}</p>)}</div>
                    )}
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" className="btn-main mr-2" disabled={writing || writer.proposal.problems.length > 0} onClick={() => void writer.acceptProposal()}><TickIcon className="size-4" /> Use this version</button>
                      <button type="button" className="btn" onClick={writer.dropProposal}>Keep mine</button>
                    </div>
                  </div>
                )
                : mode === "reply"
                  ? <ReplyBox person={group.name} onCancel={() => setMode("read")} onRead={(reply, suggestions) => { setFound({ id: Date.now(), reply, suggestions }); setMode("read"); }} />
                  : mode === "ask"
                    ? <AskClaude busy={writer.asking} words={words} onCancel={() => setMode("read")} onAsk={(request) => void writer.ask(words ? `Change only these words: "${words}". ${request}` : request).then(() => setMode("read"))} onStartOver={() => { wrote.current = true; setMode("read"); onWrite(true); }} />
                    : email && draft && (
                      <div className="space-y-3">
                        {open && toolbar && <Toolbar body={writer.body} onChange={writer.typed} />}
                        {open && (
                          <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                            {problems > 0
                              ? <button type="button" className="flex items-center gap-2 text-red-ink" onClick={showWriting}><WarnIcon className="size-5" /> Blocked: this does not match your Excel file</button>
                              : closely > 0
                                ? <button type="button" className="flex items-center gap-2 text-amber-ink" onClick={showWriting}><WarnIcon className="size-5" /> Read {count(closely, "sentence")} closely</button>
                                : <p className="flex items-center gap-2 text-green-ink"><TickIcon className="size-4" /> Every fact matches your Excel file</p>}
                            <Badge writer={writer} problems={problems} onOpen={showWriting} />
                          </div>
                        )}
                        <EmailActions
                          email={email}
                          draft={draft}
                          busy={writing}
                          ready={writer.state === "saved"}
                          error={error ?? writer.error}
                          onAsk={() => { setWords(selectedWords(writer.body.current)); setMode("ask"); }}
                          onChange={onChange}
                          before={<button type="button" aria-label="Formatting options" title="Formatting options" aria-pressed={toolbar} className={`btn px-2.5! ${toolbar ? "bg-raised" : ""}`} onClick={() => setToolbar(!toolbar)}><span className="underline underline-offset-3">A</span></button>}
                        />
                      </div>
                    )}
            </div>
          </footer>
        )}
      </article>
      {details && <Details group={group} draft={draft} writer={writer} tab={tab} onTab={setTab} busy={busy} onReceived={(id) => void onItem(id, { status: "Received" })} onClose={() => onDetails(false)} />}
    </>
  );
}
