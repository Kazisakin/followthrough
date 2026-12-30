import type { Tip } from "../../../backend/src/model/draft-types";
import { TIP_KINDS } from "./kinds";

type Props = { tip: Tip; onUse: () => void; onIgnore: () => void };

export function TipCard({ tip, onUse, onIgnore }: Props) {
  const { name, dot } = TIP_KINDS[tip.kind];
  return (
    <div onMouseDown={(e) => e.preventDefault()}>
      <p className="flex items-center gap-2 text-sm text-soft"><span aria-hidden className={`size-2 rounded-full ${dot}`} /><span className="font-semibold">{name}</span> {tip.reason}</p>
      <p className="mt-2 leading-snug"><del className="text-soft">{tip.quote}</del> <ins className="font-semibold no-underline">{tip.replacement || "Remove these words"}</ins></p>
      <div className="mt-3 flex gap-1">
        <button type="button" className="btn-main px-4! py-1.5!" onClick={onUse}>Accept</button>
        <button type="button" className="btn py-1.5!" onClick={onIgnore}>Dismiss</button>
      </div>
    </div>
  );
}
