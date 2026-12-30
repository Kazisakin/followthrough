import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { COLOR_CODES, FACES, rememberParts, SIZES } from "./dom";
import * as Icons from "./toolbar-icons";

type Props = { body: RefObject<HTMLDivElement | null>; onChange: () => void };
const WATCHED = ["bold", "italic", "underline", "strikeThrough", "insertOrderedList", "insertUnorderedList", "justifyCenter", "justifyRight"];

/** The formatting bar. Every action goes through the browser's own editor, so Undo and the usual shortcuts work. */
export function Toolbar({ body, onChange }: Props) {
  const range = useRef<Range | null>(null);
  const [on, setOn] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<"color" | "link" | null>(null);
  const [link, setLink] = useState("");

  useEffect(() => {
    const look = () => {
      const selection = document.getSelection();
      if (!selection?.rangeCount || !body.current?.contains(selection.anchorNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      setOn(new Set(WATCHED.filter((c) => document.queryCommandState(c))));
    };
    document.addEventListener("selectionchange", look);
    return () => document.removeEventListener("selectionchange", look);
  }, []);

  function run(command: string, value?: string): void {
    const root = body.current;
    if (!root) return;
    // Typing in the link box or opening a menu moves the cursor out of the email. Put it back.
    const spot = root.contains(document.activeElement) ? null : range.current;
    root.focus();
    if (spot) {
      const selection = document.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(spot);
    }
    const restore = rememberParts(root);
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);
    restore();
    setOn(new Set(WATCHED.filter((c) => document.queryCommandState(c))));
    onChange();
  }

  const button = (name: string, glyph: ReactNode, command: string, value?: string) => (
    <button key={name} type="button" title={name} aria-label={name} aria-pressed={WATCHED.includes(command) ? on.has(command) : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => run(command, value)} className={`grid size-7.5 shrink-0 place-items-center rounded-md hover:bg-line ${on.has(command) ? "bg-line text-ink" : ""}`}>{glyph}</button>
  );
  const line = <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-line" />;
  const select = "h-7.5 w-16 shrink-0 rounded-md bg-transparent px-1 text-sm text-body hover:bg-line";

  return (
    <div className="relative">
      <div role="toolbar" aria-label="Formatting" className="flex items-center overflow-x-auto rounded-xl bg-raised p-1 lg:flex-wrap">
        {button("Undo", <Icons.Undo />, "undo")}
        {button("Redo", <Icons.Redo />, "redo")}
        {line}
        <select aria-label="Font" className={select} value="" onChange={(e) => run("fontName", e.target.value)}>
          <option value="" hidden>Font</option><option value="Geist">Sans</option><option value={FACES.serif}>Serif</option><option value={FACES.mono}>Fixed width</option>
        </select>
        <select aria-label="Size" className={select} value="" onChange={(e) => run("fontSize", e.target.value)}>
          <option value="" hidden>Size</option><option value={SIZES.small}>Small</option><option value="3">Normal</option><option value={SIZES.large}>Large</option><option value={SIZES.huge}>Huge</option>
        </select>
        {line}
        {button("Bold", <b className="font-bold">B</b>, "bold")}
        {button("Italic", <i className="font-serif">I</i>, "italic")}
        {button("Underline", <u className="underline-offset-2">U</u>, "underline")}
        {button("Strikethrough", <s>S</s>, "strikeThrough")}
        <button type="button" title="Text colour" aria-label="Text colour" aria-expanded={open === "color"} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(open === "color" ? null : "color")} className="grid size-7.5 shrink-0 place-items-center rounded-md hover:bg-line"><Icons.Color /></button>
        {line}
        {button("Align left", <Icons.Left />, "justifyLeft")}
        {button("Align centre", <Icons.Centre />, "justifyCenter")}
        {button("Align right", <Icons.Right />, "justifyRight")}
        {button("Numbered list", <Icons.Numbers />, "insertOrderedList")}
        {button("Bulleted list", <Icons.Bullets />, "insertUnorderedList")}
        {button("Indent less", <Icons.Less />, "outdent")}
        {button("Indent more", <Icons.More />, "indent")}
        {button("Quote", <Icons.Quote />, "formatBlock", "blockquote")}
        {line}
        <button type="button" title="Insert link" aria-label="Insert link" aria-expanded={open === "link"} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(open === "link" ? null : "link")} className="grid size-7.5 shrink-0 place-items-center rounded-md hover:bg-line"><Icons.Link /></button>
        {button("Remove formatting", <Icons.Clear />, "removeFormat")}
      </div>
      {open === "color" && (
        <div role="group" aria-label="Choose a colour" className="absolute bottom-full left-0 z-10 mb-2 flex gap-1.5 rounded-xl border border-line bg-paper p-2.5 shadow-xl">
          {Object.entries(COLOR_CODES).map(([name, code]) => <button key={name} type="button" title={name} aria-label={name} style={{ backgroundColor: code }} onMouseDown={(e) => e.preventDefault()} onClick={() => { run("foreColor", code); setOpen(null); }} className="size-7 rounded-full" />)}
        </div>
      )}
      {open === "link" && (
        <form className="absolute bottom-full left-0 z-10 mb-2 flex w-96 max-w-full gap-2 rounded-xl border border-line bg-paper p-2.5 shadow-xl" onSubmit={(e) => { e.preventDefault(); run("createLink", /^(?:https?:\/\/|mailto:)/i.test(link) ? link : `https://${link}`); setOpen(null); setLink(""); }}>
          <input autoFocus required aria-label="Link address" placeholder="Select words first, then paste a link" value={link} onChange={(e) => setLink(e.target.value)} className="field min-w-0 flex-1" />
          <button type="submit" className="btn-main px-4!">Add</button>
        </form>
      )}
    </div>
  );
}
