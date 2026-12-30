import { useState } from "react";
import type { Email } from "../api";
import { KINDS } from "../stages";
import { EmailText } from "./EmailText";

function Side({ label, emails, start }: { label: string; emails: Email[]; start: string }) {
  const [person, setPerson] = useState(start);
  const email = emails.find((e) => e.person === person) ?? emails[0];
  if (!email?.draft) return null;
  return (
    <section aria-label={label} className="flex-1 p-8">
      <div className="mb-7 flex items-center gap-3">
        <select aria-label={`${label}: choose a person`} value={email.person} onChange={(e) => setPerson(e.target.value)} className="field flex-1 font-semibold">
          {emails.map((e) => <option key={e.person} value={e.person}>{e.person} ({KINDS[e.stage].name})</option>)}
        </select>
      </div>
      <EmailText email={email} draft={email.draft} />
    </section>
  );
}

/** Two emails side by side. It starts with a friendly one next to a firm one. */
export function CompareView({ emails }: { emails: Email[] }) {
  const written = emails.filter((e) => e.draft && !e.draft.outdated);
  if (written.length < 2) return <p className="p-8 text-soft">Write at least two emails to compare them.</p>;
  const first = written.find((e) => e.stage === "friendly") ?? written[0]!;
  const second = written.find((e) => e.stage === "firm" && e !== first) ?? written.find((e) => e !== first)!;
  return (
    <div className="divide-line max-lg:divide-y lg:flex lg:min-h-full lg:divide-x">
      <Side label="First email" emails={written} start={first.person} />
      <Side label="Second email" emails={written} start={second.person} />
    </div>
  );
}
