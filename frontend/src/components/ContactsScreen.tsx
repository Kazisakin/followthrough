import { useEffect, useState } from "react";
import { api, type Contact, type ContactEdit } from "../api";
import { count, messageOf, shortName } from "../dates";
import { ContactDrawer } from "./ContactDrawer";
import { ContactsSkeleton } from "./Skeleton";
import { ContactIcon, PhoneIcon, Spinner, WarnIcon } from "./icons";

type Props = { onChanged: () => void; onPerson: (person: string) => void };
const COLORS = ["#3f6f8f", "#8a5a2b", "#5b6b2f", "#7a4664", "#2f7270", "#a04c33", "#55569a", "#6a6257"];

function Avatar({ name }: { name: string }) {
  const n = [...name].reduce((s, c) => s * 3 + c.charCodeAt(0), 0) % COLORS.length;
  return <span aria-hidden style={{ backgroundColor: COLORS[n] }} className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white">{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;
}

function Field({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block text-sm font-semibold">{label}<input {...rest} className="field mt-1 block w-full font-normal" /></label>;
}

/** Edit one contact's details. Changes flow through the whole app. */
function Editor({ contact, busy, onSave, onCancel }: { contact: Contact; busy: boolean; onSave: (fields: ContactEdit) => void; onCancel: () => void }) {
  const [v, setV] = useState({ organisation: contact.organisation, email: contact.email, escalationName: contact.escalationName, escalationEmail: contact.escalationEmail });
  return (
    <form className="mt-3 space-y-3 rounded-xl bg-raised p-4" onSubmit={(e) => { e.preventDefault(); onSave(v); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Organization" value={v.organisation} onChange={(e) => setV({ ...v, organisation: e.target.value })} />
        <Field label="Email" type="email" placeholder="name@company.example" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        <Field label="Escalation contact" placeholder="Who to copy if they do not reply" value={v.escalationName} onChange={(e) => setV({ ...v, escalationName: e.target.value })} />
        <Field label="Escalation email" type="email" placeholder="manager@company.example" value={v.escalationEmail} onChange={(e) => setV({ ...v, escalationEmail: e.target.value })} />
      </div>
      <div className="flex gap-2"><button type="submit" className="btn-main" disabled={busy}>Save</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

export function ContactsScreen({ onChanged, onPerson }: Props) {
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [query, setQuery] = useState("");
  const [openName, setOpenName] = useState<string | null>(null);
  const [drawerName, setDrawerName] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = () => api.contacts().then(setContacts).catch((e) => setError(messageOf(e)));
  useEffect(() => { void load(); }, []);

  async function run(job: () => Promise<Contact[]>, after?: () => void) {
    setBusy(true);
    setError("");
    try {
      setContacts(await job());
      onChanged();
      after?.();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  if (!contacts) return error ? <p role="alert" className="p-8 font-semibold text-red-ink">{error}</p> : <ContactsSkeleton />;
  const shown = contacts.filter((c) => `${c.name} ${c.organisation}`.toLowerCase().includes(query.toLowerCase().trim()));

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-1 border-b border-line bg-paper px-4 py-5 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="title mr-auto">{count(contacts.length, "contact")}</h1>
          <input type="search" aria-label="Search contacts" placeholder="Search name or organization" value={query} onChange={(e) => setQuery(e.target.value)} className="field w-full sm:w-64" />
          <button type="button" className="btn-main" onClick={() => { setAdding(!adding); setOpenName(null); }}>Add contact</button>
        </div>
        {adding && (
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (newName.trim()) void run(() => api.addContact({ name: newName.trim() }), () => { setNewName(""); setAdding(false); setOpenName(newName.trim()); }); }}>
            <input autoFocus required aria-label="New contact name" placeholder="Full name" value={newName} onChange={(e) => setNewName(e.target.value)} className="field min-w-0 flex-1" />
            <button type="submit" className="btn-main" disabled={busy}>Add</button>
            <button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button>
          </form>
        )}
        {error && <p role="alert" className="mt-2 font-semibold text-red-ink">{error}</p>}
      </header>

      <ul className="px-4 py-2 md:px-8">
        {shown.map((c) => (
          <li key={c.name} className="border-b border-line py-3">
            <div className="flex items-center gap-3">
              <button type="button" aria-label={`Open ${c.name}`} onClick={() => setDrawerName(c.name)} className="-ml-2 flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1 text-left hover:bg-hover">
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-x-2 font-semibold"><span className="truncate">{c.name}</span>{c.lateCount > 0 && <span className="shrink-0 text-sm font-normal text-soft">owes {count(c.lateCount, "item")}</span>}</span>
                  <span className="block truncate text-sm text-soft" title={c.lateCount > 0 ? c.owes.join(", ") : c.organisation}>{c.lateCount > 0 ? c.owes.map(shortName).join(", ") : c.organisation || "No organization"}{" · "}{c.email ? c.email : <span className="font-semibold text-amber-ink">no email</span>}</span>
                </span>
              </button>
              {c.badEmail && <WarnIcon label="Email looks wrong" className="size-5 text-red" />}
              {!c.email && <PhoneIcon label="Phone only" className="size-5 text-soft" />}
              {c.lateCount > 0 && <button type="button" className="btn max-sm:hidden" onClick={() => onPerson(c.name)}>Chase</button>}
              <button type="button" className="btn" aria-expanded={openName === c.name} onClick={() => setOpenName(openName === c.name ? null : c.name)}>{openName === c.name ? "Close" : "Edit"}</button>
            </div>
            {openName === c.name && <Editor contact={c} busy={busy} onCancel={() => setOpenName(null)} onSave={(fields) => void run(() => api.updateContact(c.name, fields), () => setOpenName(null))} />}
          </li>
        ))}
        {shown.length === 0 && <li className="flex items-center gap-2 py-8 text-soft"><ContactIcon className="size-5" /> No contact matches "{query}".</li>}
        {busy && <li className="flex items-center gap-2 py-3 text-soft"><Spinner className="size-4" /> Saving</li>}
      </ul>

      {drawerName && (() => {
        const c = contacts.find((x) => x.name === drawerName);
        return c ? <ContactDrawer contact={c} onClose={() => setDrawerName(null)} onChase={(n) => { setDrawerName(null); onPerson(n); }} /> : null;
      })()}
    </div>
  );
}
