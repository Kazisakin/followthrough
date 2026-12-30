import { useState } from "react";
import { SparkIcon } from "./icons";

const QUICK = [
  ["Shorter", "Make it shorter."],
  ["Warmer", "Make it warmer and friendlier."],
  ["Firmer", "Make it firmer and more direct, but still polite."],
  ["Simpler", "Use simpler, everyday words."],
] as const;

type Props = { busy: boolean; /** Only these words change, if some were selected. */ words: string; onAsk: (request: string) => void; onStartOver: () => void; onCancel: () => void };

export function AskClaude({ busy, words, onAsk, onStartOver, onCancel }: Props) {
  const [request, setRequest] = useState("");
  return (
    <form aria-label="Ask" onSubmit={(e) => { e.preventDefault(); onAsk(request); }}>
      {words && <p className="mb-2 truncate text-soft">Changing only: <span className="font-semibold">{words}</span></p>}
      <div className="mb-3 -ml-3 flex flex-wrap items-center gap-1">
        {QUICK.map(([name, text]) => <button key={name} type="button" className="btn" disabled={busy} onClick={() => onAsk(text)}>{name}</button>)}
        {!words && <button type="button" className="btn" disabled={busy} onClick={onStartOver}>Start over</button>}
        <button type="button" className="btn ml-auto" onClick={onCancel}>Cancel</button>
      </div>
      <div className="flex gap-2">
        <input autoFocus required maxLength={500} aria-label="What should change?" placeholder="Or say what to change, such as: thank them for the last drawings" value={request} onChange={(e) => setRequest(e.target.value)} className="field min-w-0 flex-1" />
        <button type="submit" className="btn-main" disabled={busy}><SparkIcon className="size-4" /> {busy ? "Working" : "Ask"}</button>
      </div>
    </form>
  );
}
