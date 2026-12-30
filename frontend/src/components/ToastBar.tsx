import { useEffect } from "react";
import type { Toast } from "../useWork";
import { CrossIcon, TickIcon } from "./icons";

export function ToastBar({ toast, onClose }: { toast: Toast | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [toast?.id]);

  return (
    <div role="status" className="fixed z-40 max-md:inset-x-3 max-md:top-3 md:right-6 md:bottom-24 md:w-72">
      {toast && (
        <div className="rounded-2xl bg-ink p-4 font-semibold text-paper [&_:focus-visible]:outline-white">
          <div className="flex items-start gap-2.5">
            <TickIcon className="mt-1 size-4" />
            <p className="flex-1">{toast.text}</p>
            <button type="button" aria-label="Close" className="-mt-1 -mr-1.5 rounded-full p-2 hover:bg-soft/40" onClick={onClose}><CrossIcon className="size-3" /></button>
          </div>
          {toast.undo && <button type="button" className="mt-2.5 w-full rounded-full bg-paper py-1.5 text-ink" onClick={() => { toast.undo!(); onClose(); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}
