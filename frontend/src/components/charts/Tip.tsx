import { useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";

type Point = { x: number; y: number; content: ReactNode };

/** One small label that follows whichever mark is pointed at or focused. */
export function useTip() {
  const [tip, setTip] = useState<Point | null>(null);
  const hide = () => setTip(null);
  const on = (content: ReactNode) => {
    const show = (e: MouseEvent<Element> | FocusEvent<Element>) => {
      const box = e.currentTarget.getBoundingClientRect();
      setTip({ x: Math.min(Math.max(box.left + box.width / 2, 130), window.innerWidth - 130), y: box.top, content });
    };
    return { onMouseEnter: show, onFocus: show, onMouseLeave: hide, onBlur: hide };
  };
  const label = tip && (
    <div role="tooltip" style={{ left: tip.x, top: tip.y - 8 }} className="pointer-events-none fixed z-20 max-w-60 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-3 py-2 text-sm text-paper">{tip.content}</div>
  );
  return { on, label };
}
