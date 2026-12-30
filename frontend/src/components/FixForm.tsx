import { useState } from "react";
import type { ItemChange, Notice } from "../api";

type Props = { fix: NonNullable<Notice["fix"]>; name: string; busy: boolean; onFix: (id: string, change: ItemChange) => Promise<boolean> };

export function FixForm({ fix, name, busy, onFix }: Props) {
  const [value, setValue] = useState("");
  const isEmail = fix.field === "email";
  return (
    <form className="flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); void onFix(fix.itemId, { [fix.field]: value }); }}>
      <input
        type={isEmail ? "email" : "date"}
        aria-label={isEmail ? `Email for ${name}` : `Due date for ${fix.itemId}`}
        placeholder={isEmail ? "name@company.example" : undefined}
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="field min-w-0 flex-1"
      />
      <button type="submit" disabled={busy} className="btn-main">Save</button>
    </form>
  );
}
