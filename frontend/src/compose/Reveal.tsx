import { useEffect, useMemo, useState } from "react";

/** Plays a freshly written email in, word by word, like Claude typing. Click to skip. */
export function Reveal({ text, onDone }: { text: string; onDone: () => void }) {
  const words = useMemo(() => text.match(/\S+\s*/g) ?? [], [text]);
  const [n, setN] = useState(0);
  const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduced || n >= words.length) {
      const t = setTimeout(onDone, reduced ? 0 : 160);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setN((v) => v + 1), 22);
    return () => clearTimeout(t);
  }, [n, words, reduced]);

  return (
    <section aria-label="Writing the email" className="email text-base leading-relaxed whitespace-pre-line" onClick={onDone} title="Click to skip">
      {words.slice(0, n).join("")}
      <span aria-hidden className="reveal-caret">▍</span>
    </section>
  );
}
