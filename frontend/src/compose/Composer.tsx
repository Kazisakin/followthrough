import { useEffect, useRef, useState } from "react";
import type { Tip } from "../../../backend/src/model/draft-types";
import type { Email } from "../api";
import { AgainIcon, CrossIcon, SparkIcon, Spinner, TickIcon } from "../components/icons";
import { fromDom, toDom } from "./dom";
import { GROUPS, TIP_KINDS } from "./kinds";
import { TipCard } from "./TipCard";
import type { Writer } from "./useWriter";

type Props = { email: Email; draft: NonNullable<Email["draft"]>; writer: Writer };
type Card = { tip: Tip; left: number; top: number };

function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return <div className="flex min-h-11 items-center gap-3 border-b border-line py-2"><span className="w-14 shrink-0 text-soft">{name}</span>{children}</div>;
}
const Chip = ({ name, address }: { name: string; address: string }) => <span title={address} className="truncate rounded-full border border-line px-3 py-0.5"><span className="font-semibold">{name}</span> <span className="text-soft max-sm:hidden">{address}</span></span>;

/** A compose window: click anywhere in the email and type. */
export function Composer({ email, draft, writer }: Props) {
  const [card, setCard] = useState<Card | null>(null);
  const [launch, setLaunch] = useState<{ text: string; left: number; top: number } | null>(null);
  const selRange = useRef<Range | null>(null);
  const closing = useRef<number>(undefined);
  const { tips, version, placeOf } = writer;
  const lines = draft.text.split("\n");

  /** Offer a "Rephrase" button when the manager selects text inside the message. */
  function onSelect(): void {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return setLaunch(null);
    const r = sel.getRangeAt(0);
    if (!writer.body.current?.contains(r.commonAncestorContainer) || !r.toString().trim()) return setLaunch(null);
    selRange.current = r.cloneRange();
    const box = r.getBoundingClientRect();
    setLaunch({ text: r.toString(), left: Math.max(12, Math.min(box.left, window.innerWidth - 150)), top: Math.max(8, box.top - 44) });
  }

  // Underlines are painted over the text by the browser. They never change the email itself.
  useEffect(() => {
    if (typeof Highlight === "undefined" || !CSS.highlights) return;
    for (const [mark] of GROUPS) {
      const ranges = tips.filter((t) => TIP_KINDS[t.kind].mark === mark).flatMap((t) => placeOf(t) ?? []);
      CSS.highlights.set(mark, new Highlight(...ranges));
    }
    const closely = new Highlight(...writer.closely);
    closely.priority = -1;
    CSS.highlights.set("closely", closely);
    return () => ["closely", ...GROUPS.map(([mark]) => mark)].forEach((mark) => CSS.highlights.delete(mark));
  }, [version, draft.readClosely.join("|"), tips.map((t) => t.part + t.quote).join("|")]);

  function pointAt(x: number, y: number): void {
    for (const tip of tips) {
      for (const box of placeOf(tip)?.getClientRects() ?? []) {
        if (x < box.left || x > box.right || y < box.top - 2 || y > box.bottom + 4) continue;
        window.clearTimeout(closing.current);
        const below = box.bottom + 210 < window.innerHeight;
        setCard({ tip, left: Math.max(12, Math.min(box.left, window.innerWidth - 340)), top: below ? box.bottom + 8 : box.top - 8 });
        return;
      }
    }
    if (card) hideSoon();
  }
  const hideSoon = () => {
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(() => setCard(null), 250);
  };
  /** Keeps the formatting we support and drops the rest, so what is shown is what is saved. */
  function paste(e: React.ClipboardEvent): void {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    if (!html) return void document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
    const safe = document.createElement("div");
    toDom(fromDom(new DOMParser().parseFromString(html, "text/html").body), safe);
    safe.querySelectorAll("[data-part]").forEach((el) => el.removeAttribute("data-part"));
    document.execCommand("insertHTML", false, safe.innerHTML);
  }

  const current = card && tips.includes(card.tip) ? card : null;

  const typing = {
    contentEditable: true,
    suppressContentEditableWarning: true,
    role: "textbox",
    spellCheck: false,
    // Asks the Grammarly extension to stay out, so two sets of suggestions never overlap.
    "data-gramm": "false",
    "data-gramm_editor": "false",
    "data-enable-grammarly": "false",
    onInput: () => { setCard(null); setLaunch(null); writer.typed(); },
    onMouseMove: (e: React.MouseEvent) => pointAt(e.clientX, e.clientY),
    onMouseLeave: hideSoon,
    onDrop: (e: React.DragEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => pointAt(e.clientX, e.clientY),
  };

  return (
    <section aria-label={`Email to ${email.person}`}>
      <Row name="To"><Chip name={email.person} address={email.to} /><span role="status" className="ml-auto flex shrink-0 items-center gap-1.5 text-sm text-soft">{writer.state === "saved" ? <><TickIcon className="size-3.5" />Saved</> : writer.state === "typing" ? <><Spinner className="size-3.5" />Saving</> : "Not saved"}</span></Row>
      {email.copy && <Row name="Cc"><Chip name={email.copy.name} address={email.copy.email} /></Row>}
      <Row name="Subject">
        <div ref={writer.subject} {...typing} aria-label="Subject" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); writer.body.current?.focus(); } }} onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); }} className="min-w-0 flex-1 font-semibold outline-none" />
      </Row>
      <div className="email mt-5 text-base leading-relaxed">
        <p className="mb-4">{lines[0]}</p>
        <div ref={writer.body} {...typing} onMouseUp={onSelect} onKeyUp={onSelect} aria-label="Message" aria-multiline="true" onPaste={paste} className="outline-none" />
        <p className="mt-4 whitespace-pre-line">{lines.slice(-2).join("\n")}</p>
      </div>
      {current && (
        <div role="dialog" aria-label={`${TIP_KINDS[current.tip.kind].name} suggestion`} style={{ left: current.left, top: current.top }} onMouseEnter={() => window.clearTimeout(closing.current)} onMouseLeave={hideSoon} className={`fixed z-20 w-80 rounded-xl border border-line bg-paper p-4 shadow-xl ${current.top > window.innerHeight - 210 ? "-translate-y-full" : ""}`}>
          <TipCard tip={current.tip} onUse={() => { setCard(null); writer.use(current.tip); }} onIgnore={() => { setCard(null); writer.ignore(current.tip); }} />
        </div>
      )}
      {launch && !writer.options && (
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { void writer.rephraseSel(selRange.current, launch.text); setLaunch(null); }} style={{ left: launch.left, top: launch.top }} className="fixed z-20 flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm font-semibold shadow-lg hover:bg-hover">
          <SparkIcon className="size-4 icon-accent" /> Rephrase
        </button>
      )}
      {writer.options && (
        <div role="dialog" aria-label="Rephrase options" style={{ left: writer.options.left, top: writer.options.top }} className="fixed z-20 w-80 rounded-xl border border-line bg-paper p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Pick a rewrite</span>
            <span className="flex items-center gap-1">
              <button type="button" aria-label="Show other options" title="Try again" disabled={writer.rephrasing} onClick={() => void writer.rephraseSel(null, "")} className="rounded-lg p-1.5 text-soft hover:bg-hover disabled:opacity-50"><AgainIcon className="size-4" /></button>
              <button type="button" aria-label="Close" onClick={writer.closeRephrase} className="rounded-lg p-1.5 text-soft hover:bg-hover"><CrossIcon className="size-4" /></button>
            </span>
          </div>
          {writer.rephrasing ? (
            <p className="flex items-center gap-2 px-1 py-6 text-soft"><Spinner className="size-4" /> Rewriting</p>
          ) : (
            <ul className="space-y-1.5">
              {writer.options.list.map((o, i) => (
                <li key={i}><button type="button" onClick={() => writer.applyOption(o)} className="block w-full rounded-lg border border-line px-3 py-2 text-left text-sm hover:bg-hover">{o}</button></li>
              ))}
              {writer.options.list.length === 0 && <li className="px-1 py-2 text-sm text-soft">No suggestions came back. Try again.</li>}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
