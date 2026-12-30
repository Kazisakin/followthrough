import { FileDrop } from "./FileDrop";
import { CalendarIcon, SendIcon, WriteIcon } from "./icons";
import { Logo } from "./Logo";

const STEPS = [
  [CalendarIcon, "See who is late", "By person and by project, longest wait first."],
  [WriteIcon, "One email written for each person", "Friendly, firm or escalated. Code checks every fact."],
  [SendIcon, "You approve", "Nothing goes out without you."],
] as const;

export function UploadScreen({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 p-6">
      <div className="flex items-center gap-2.5"><Logo /><p className="text-lg font-bold">Followthrough</p></div>
      <div >
        <h1 className="text-4xl leading-tight font-bold">Who still owes you something?</h1>
        <p className="mt-2 mb-7 text-lg text-soft">Load your Excel list to find out, and chase them all in a few minutes.</p>
        <FileDrop busy={busy} label="Choose your Excel file" onFile={onFile} />
        <ol className="mt-9 space-y-5">
          {STEPS.map(([Glyph, title, text]) => (
            <li key={title} className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised"><Glyph className="size-5.5" /></span>
              <div><p className="font-bold">{title}</p><p className="text-soft">{text}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
