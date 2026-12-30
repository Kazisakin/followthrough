import { useState } from "react";
import type { Dashboard, Drafts } from "../api";
import { count } from "../dates";
import { useRemembered } from "../remembered";
import type { Work } from "../useWork";
import { CompareView } from "./CompareView";
import { Conversation } from "./Conversation";
import { BackIcon, Spinner, WriteIcon } from "./icons";
import { PersonList } from "./PersonList";

type Props = { work: Work; data: Dashboard; drafts: Drafts; person: string; onPerson: (person: string) => void };

export function InboxScreen({ work, data, drafts, person, onPerson }: Props) {
  const [comparing, setComparing] = useState(false);
  const [details, setDetails] = useRemembered("details-open", false);
  const { writing } = work;
  const { emails, progress } = drafts;
  const { people } = data;
  const current = people.find((p) => p.name === person) ?? people[0];
  const toWrite = emails.filter((e) => !e.draft || e.draft.outdated).map((e) => e.person);
  const firstError = toWrite.map((p) => work.emailErrors[p]).find(Boolean);

  return (
    <div className="h-full md:flex">
      <div className={`h-full shrink-0 flex-col border-line md:flex md:w-68 md:border-r xl:w-76 ${comparing || person ? "hidden" : "flex"}`}>
        <header className="space-y-3 border-b border-line px-5 py-5">
          <h1 className="title">{people.length === 0 ? "Nobody is late" : `${count(people.length, "person is", "people are")} late`}</h1>
          {toWrite.length > 0
            ? (
              <button type="button" className="btn-main w-full" disabled={writing.size > 0} onClick={() => void work.writeAll(toWrite)}>
                {writing.size > 0 ? <><Spinner className="size-4.5" /> Writing</> : <><WriteIcon className="size-4.5" /> Write {count(toWrite.length, "email")}</>}
              </button>
            )
            : emails.length > 0 && (
              <div>
                <p className="flex justify-between"><span>{progress.approved} of {emails.length} approved</span>
                  <button type="button" aria-pressed={comparing} className="link" onClick={() => setComparing(!comparing)}>{comparing ? "Stop comparing" : "Compare two"}</button>
                </p>
                <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-green" style={{ width: `${(progress.approved / emails.length) * 100}%` }} /></div>
              </div>
            )}
          {firstError && <p role="alert" className="font-semibold text-red-ink">{firstError}</p>}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PersonList people={people} emails={emails} writing={writing} selected={comparing ? "" : (current?.name ?? "")} onSelect={(name) => { setComparing(false); onPerson(name); }} />
        </div>
      </div>
      {comparing && <div className="h-full min-w-0 flex-1 overflow-y-auto"><button type="button" className="btn m-2 md:hidden" onClick={() => setComparing(false)}><BackIcon className="size-4" /> Back</button><CompareView emails={emails} /></div>}
      {!comparing && current && (
        <Conversation
          key={current.name}
          chosen={person !== ""}
          details={details}
          onDetails={setDetails}
          onBack={() => onPerson("")}
          group={current}
          email={emails.find((e) => e.person === current.name)}
          notices={work.notices.filter((n) => n.person === current.name)}
          settings={data.settings}
          busy={work.busy}
          writing={writing.has(current.name)}
          error={work.emailErrors[current.name]}
          onWrite={(again, item) => void work.write(current.name, again, item)}
          onChange={work.changeDraft}
          onType={work.typeDraft}
          onItem={work.changeItem}
          onAccepted={async (text) => { await work.reload(); work.say(text); }}
        />
      )}
      {!comparing && !current && <p className="p-10 text-soft">Everything you asked for has arrived.</p>}
    </div>
  );
}
