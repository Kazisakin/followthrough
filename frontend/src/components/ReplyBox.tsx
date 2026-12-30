import { useState } from "react";
import { api, type Suggestion } from "../api";
import { messageOf } from "../dates";

export function ReplyBox({ person, onCancel, onRead }: { person: string; onCancel: () => void; onRead: (reply: string, suggestions: Suggestion[]) => void }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function read() {
    setBusy(true);
    setError("");
    try {
      onRead(reply, (await api.readReply(person, reply)).suggestions);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void read(); }}>
      <textarea required rows={4} autoFocus maxLength={5000} aria-label="Their reply" placeholder={`Paste what ${person.split(" ")[0]} wrote back. The AI works out what it means.`} value={reply} onChange={(e) => setReply(e.target.value)} className="field block w-full leading-relaxed" />
      <div className="mt-2 flex items-center gap-3">
        <button type="submit" className="btn-main" disabled={busy}>{busy ? "Reading" : "Read reply"}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        {error && <p role="alert" className="font-semibold text-red-ink">{error}</p>}
      </div>
    </form>
  );
}
