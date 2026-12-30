import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import type { EmailContent } from "../../../backend/src/model/draft-types";
import type { Email } from "../api";
import { toDom } from "../compose/dom";
import { wordDiff } from "../diff";
import { KINDS } from "../stages";
import { TickIcon, WarnIcon } from "./icons";

type Props = {
  email: Email;
  draft: NonNullable<Email["draft"]>;
  /** Claude's version of a change, marked in the current text. */
  proposal?: EmailContent;
};

/** The email as its reader would see it. It cannot be typed in. */
export function EmailText({ email, draft, proposal }: Props) {
  const { content, body, text } = draft;
  const page = useRef<HTMLDivElement>(null);
  const formatted = !proposal && body;
  useEffect(() => {
    if (!formatted || !page.current) return;
    page.current.replaceChildren();
    toDom(formatted, page.current);
  }, [formatted]);

  const problems = draft.checks.flatMap((c) => c.problems);
  const lines = text.split("\n");
  const partOf = (from: EmailContent, part: string) => (part === "subject" || part === "opening" || part === "closing" ? from[part] : (from.items.find((i) => i.itemId === part)?.text ?? ""));
  const show = (part: string): ReactNode => (!proposal ? partOf(content, part) : wordDiff(partOf(content, part), partOf(proposal, part)).map((p, i) =>
    p.kind === "same" ? p.text : p.kind === "added" ? <ins key={i} className="rounded-sm bg-green-tint text-green-ink no-underline">{p.text}</ins> : <del key={i} className="text-soft decoration-red">{p.text}</del>));

  return (
    <section aria-label={`Email to ${email.person}`}>
      <p className={`mb-1 font-semibold ${KINDS[email.stage].text}`}>{email.stage === "escalate" ? "Escalation" : `${KINDS[email.stage].name} email`}{email.copy && `, with a copy to ${email.copy.name}`}</p>
      <h3 className="text-xl leading-snug font-bold">{show("subject")}</h3>
      <div className="email mt-4 text-base leading-relaxed">
        <p>{lines[0]}</p>
        {formatted ? <div ref={page} /> : (
          <>
            <p>{show("opening")}</p>
            {content.items.length === 1
              ? <p>{show(content.items[0]!.itemId)}</p>
              : <ul>{content.items.map((i) => <li key={i.itemId}>{show(i.itemId)}</li>)}</ul>}
            <p>{show("closing")}</p>
          </>
        )}
        <p className="whitespace-pre-line">{lines.slice(-2).join("\n")}</p>
      </div>
      {!proposal && (problems.length > 0
        ? <p className="mt-6 flex items-center gap-2 font-semibold text-red-ink"><WarnIcon className="size-5" /> Blocked: this does not match your Excel file</p>
        : <p className="mt-6 flex items-center gap-2 font-semibold text-green-ink"><TickIcon className="size-4" /> Every fact matches your Excel file</p>)}
    </section>
  );
}
