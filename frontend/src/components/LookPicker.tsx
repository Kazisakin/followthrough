import { LOOKS, useLook } from "../look";

export function LookPicker() {
  const [look, setLook] = useLook();
  return (
    <div role="group" aria-label="Look" className="grid max-w-md grid-cols-2 gap-3">
      {LOOKS.map(([id, name, [back, middle, accent]]) => (
        <button key={id} type="button" aria-pressed={look === id} onClick={() => setLook(id)} className={`rounded-xl border-2 p-1.5 text-left ${look === id ? "border-brand" : "border-line hover:border-soft"}`}>
          <span aria-hidden style={{ backgroundColor: back }} className="flex h-16 items-end gap-1.5 rounded-lg p-2.5">
            <span style={{ backgroundColor: accent }} className="h-9 flex-1 rounded-sm" /><span style={{ backgroundColor: middle }} className="h-6 flex-1 rounded-sm" /><span style={{ backgroundColor: middle }} className="h-3 flex-1 rounded-sm" />
          </span>
          <span className="block px-1 pt-1.5 font-semibold">{name}</span>
        </button>
      ))}
    </div>
  );
}
