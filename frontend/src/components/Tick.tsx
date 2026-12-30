import { TickIcon } from "./icons";

/** An empty circle to tick when an item arrives. */
export function Tick({ id, busy, onReceived }: { id: string; busy: boolean; onReceived: (id: string) => void }) {
  return (
    <button type="button" disabled={busy} aria-label={`Mark ${id} received`} title="Tick when received" onClick={() => onReceived(id)} className="group grid size-6 shrink-0 place-items-center rounded-full border-2 border-grey hover:border-green hover:bg-green">
      <TickIcon className="size-3 text-white opacity-0 group-hover:opacity-100 group-focus-visible:text-ink group-focus-visible:opacity-100" />
    </button>
  );
}
