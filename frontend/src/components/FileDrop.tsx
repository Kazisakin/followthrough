import { useState } from "react";

type Props = { busy: boolean; label: string; onFile: (file: File) => void };

export function FileDrop({ busy, label, onFile }: Props) {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className={`flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border-2 border-dashed p-5 focus-within:border-ink ${over ? "border-ink bg-note" : "border-grey bg-paper hover:border-ink"}`}
    >
      <span className="btn-main">{busy ? "Reading the file" : label}</span>
      <span className="text-soft">or drop it here. An .xlsx file, up to 2 MB.</span>
      <input
        type="file"
        accept=".xlsx"
        aria-label={label}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </label>
  );
}
