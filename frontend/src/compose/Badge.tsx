import { Spinner, TickIcon } from "../components/icons";
import type { Writer } from "./useWriter";

/** How many suggestions are waiting. Click it to see them all. */
export function Badge({ writer, problems, onOpen }: { writer: Writer; problems: number; onOpen: () => void }) {
  const n = writer.tips.length + problems;
  const name = writer.reading ? "Reading it" : n > 0 ? `${n} ${n === 1 ? "suggestion" : "suggestions"}` : writer.checked ? "No suggestions" : "Check writing";
  return (
    <button type="button" aria-label={name} title={name} onClick={() => { if (!writer.checked && !writer.reading) void writer.check(); onOpen(); }} className={`grid size-9 place-items-center rounded-full font-bold tabular-nums ${n > 0 ? "bg-red text-white" : writer.checked && !writer.reading ? "bg-green text-white" : "bg-raised"}`}>
      {writer.reading ? <Spinner className="size-4.5" /> : n > 0 ? n : <TickIcon className="size-4" />}
    </button>
  );
}
