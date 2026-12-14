"use client";

import { useEffect, useState } from "react";
import { CalendarOff, Plus, Trash2, X } from "lucide-react";
import { useFeedback } from "@/components/Feedback";
import { Alert, Avatar, PageHeader, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { DAY_NAMES, formatShortDate, todayIso } from "@/lib/format";
import type { DayHours, Staff, TimeOff } from "@/lib/types";

interface DayRow {
  working: boolean;
  start: string; // "HH:MM"
  end: string;
}

const defaultWeek = (): DayRow[] => DAY_NAMES.map(() => ({ working: false, start: "09:00", end: "17:00" }));

function HoursEditor({ member }: { member: Staff }) {
  const [week, setWeek] = useState<DayRow[] | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // The parent gives this component key={member.id}, so it starts fresh for each staff member.
  useEffect(() => {
    api<DayHours[]>(`/api/staff/${member.id}/hours`)
      .then((hours) => {
        const rows = defaultWeek();
        for (const h of hours) {
          rows[h.dayOfWeek - 1] = { working: true, start: h.startTime.slice(0, 5), end: h.endTime.slice(0, 5) };
        }
        setWeek(rows);
      })
      .catch((e) => setMessage({ kind: "error", text: errorMessage(e) }));
  }, [member.id]);

  function update(i: number, patch: Partial<DayRow>) {
    setWeek((w) => w && w.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  }

  async function save() {
    if (!week) return;
    setSaving(true);
    setMessage(null);
    const days = week
      .map((r, i) => ({ ...r, dayOfWeek: i + 1 }))
      .filter((r) => r.working)
      .map((r) => ({ dayOfWeek: r.dayOfWeek, startTime: r.start, endTime: r.end }));
    try {
      await api(`/api/staff/${member.id}/hours`, { method: "PUT", body: { days } });
      setMessage({ kind: "success", text: "Working hours saved." });
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  if (!week) return <Spinner label="Loading hours" />;

  return (
    <div>
      {message && <div className="mb-4"><Alert kind={message.kind}>{message.text}</Alert></div>}
      <div className="divide-y divide-line">
      {week.map((row, i) => (
        <div key={DAY_NAMES[i]} className="flex min-h-[60px] flex-wrap items-center gap-3 py-2.5">
          <label className="flex w-40 cursor-pointer items-center gap-3 text-sm font-semibold">
            <span className="relative inline-flex">
              <input type="checkbox" checked={row.working} onChange={(e) => update(i, { working: e.target.checked })}
                className="peer sr-only" />
              <span className="h-6 w-10 rounded-full bg-plum-200 transition-colors peer-checked:bg-mulberry-600 peer-focus-visible:ring-2 peer-focus-visible:ring-mulberry-600 peer-focus-visible:ring-offset-2" />
              <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
            </span>
            {DAY_NAMES[i]}
          </label>
          {row.working ? (
            <>
              <input type="time" className="input w-36 py-2" value={row.start} aria-label={`${DAY_NAMES[i]} start`}
                onChange={(e) => update(i, { start: e.target.value })} />
              <span className="text-sm text-plum-400">to</span>
              <input type="time" className="input w-36 py-2" value={row.end} aria-label={`${DAY_NAMES[i]} end`}
                onChange={(e) => update(i, { end: e.target.value })} />
            </>
          ) : (
            <span className="text-sm text-plum-400">Day off</span>
          )}
        </div>
      ))}
      </div>
      <button className="btn-primary mt-5" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save hours"}</button>
    </div>
  );
}

function TimeOffEditor({ member }: { member: Staff }) {
  const { confirm, toast } = useFeedback();
  const [items, setItems] = useState<TimeOff[] | null>(null);
  const [date, setDate] = useState(todayIso());
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  // The parent gives this component key={member.id}, so it starts fresh for each staff member.
  useEffect(() => {
    api<TimeOff[]>(`/api/admin/staff/${member.id}/time-off`).then(setItems).catch(() => setItems([]));
  }, [member.id]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const t = await api<TimeOff>(`/api/admin/staff/${member.id}/time-off`, { method: "POST", body: { date, reason: reason || null } });
      setItems((list) => [...(list ?? []), t].sort((a, b) => a.date.localeCompare(b.date)));
      setReason("");
      toast(`${member.name.split(" ")[0]} is off on ${formatShortDate(t.date)}`);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(t: TimeOff) {
    const ok = await confirm({ title: "Remove this day off?", message: `${member.name} will be bookable again on ${formatShortDate(t.date)}.`, confirmLabel: "Remove day off" });
    if (!ok) return;
    try {
      await api(`/api/admin/staff/${member.id}/time-off/${t.id}`, { method: "DELETE" });
      setItems((list) => list?.filter((x) => x.id !== t.id) ?? null);
      toast("Day off removed");
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <div>
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input type="date" required min={todayIso()} className="input w-auto" aria-label="Day off" value={date} onChange={(e) => setDate(e.target.value)} />
        <input maxLength={200} placeholder="Reason (optional), e.g. Annual leave" aria-label="Reason" className="input min-w-[200px] flex-1" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="submit" className="btn-dark" disabled={saving}><Plus size={15} /> Add day off</button>
      </form>
      {items === null ? null : items.length === 0 ? (
        <p className="mt-3 text-sm text-plum-500">No upcoming time off.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((t) => (
            <li key={t.id} className="anim-scale-in inline-flex items-center gap-2 rounded-full border border-line bg-mist py-1.5 pl-3.5 pr-1.5 text-sm">
              <CalendarOff size={14} className="text-mulberry-600" />
              <span className="font-medium">{formatShortDate(t.date)}</span>
              {t.reason && <span className="text-plum-500">{t.reason}</span>}
              <button className="rounded-full p-1 text-plum-400 hover:bg-white hover:text-red-600" aria-label={`Remove ${formatShortDate(t.date)}`} onClick={() => remove(t)}>
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DetailsEditor({ member, onSaved, onDelete }: { member: Staff; onSaved: () => void; onDelete: () => void }) {
  const { toast } = useFeedback();
  const [name, setName] = useState(member.name);
  const [title, setTitle] = useState(member.title ?? "");
  const [saving, setSaving] = useState(false);
  const changed = name.trim() !== member.name || (title || null) !== (member.title || null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api(`/api/staff/${member.id}`, { method: "PUT", body: { name, title: title || null, active: member.active } });
      toast("Details saved");
      onSaved();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      <input required maxLength={120} className="input" aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <input maxLength={120} className="input" aria-label="Role" placeholder="Role" value={title} onChange={(e) => setTitle(e.target.value)} />
      <button type="submit" className="btn-dark" disabled={!changed || saving}>{saving ? "Saving…" : "Save"}</button>
      <button type="button" onClick={onDelete} className="inline-flex w-fit items-center gap-1.5 text-xs text-plum-400 hover:text-red-600 sm:col-span-3">
        <Trash2 size={13} /> Delete this staff member
      </button>
    </form>
  );
}

export default function StaffAdminPage() {
  const { confirm, toast } = useFeedback();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [newName, setNewName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    api<Staff[]>("/api/staff?all=true")
      .then((list) => {
        setStaff(list);
        setSelectedId((id) => id ?? list[0]?.id ?? null);
      })
      .catch((e) => setError(errorMessage(e)));

  useEffect(() => {
    load();
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await api<Staff>("/api/staff", { method: "POST", body: { name: newName, title: newTitle || null } });
      setNewName("");
      setNewTitle("");
      await load();
      setSelectedId(created.id);
      toast(`${created.name} added. Now set their working hours.`);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function toggleActive(s: Staff) {
    try {
      await api(`/api/staff/${s.id}`, { method: "PUT", body: { name: s.name, title: s.title, active: !s.active } });
      await load();
      toast(s.active ? `${s.name} paused: no new bookings` : `${s.name} is taking bookings again`);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function remove(s: Staff) {
    const ok = await confirm({
      title: `Delete ${s.name}?`,
      message: "Their working hours and time off are removed too. Anyone with past or future bookings can't be deleted; pause their bookings instead.",
      confirmLabel: "Delete staff member",
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/api/admin/staff/${s.id}`, { method: "DELETE" });
      setSelectedId(null);
      await load();
      toast(`${s.name} deleted`);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  const selected = staff.find((s) => s.id === selectedId);

  return (
    <div className="max-w-5xl">
      <PageHeader title="Staff" subtitle="Who customers can book, and the hours each person works." />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="grid items-start gap-6 md:grid-cols-[280px_1fr]">
        <div className="space-y-4">
          <ul className="panel overflow-hidden p-1.5">
            {staff.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => setSelectedId(s.id)}
                  className={`flex w-full items-center gap-3 rounded px-3 py-2.5 text-left transition-colors ${
                    s.id === selectedId ? "bg-mulberry-50" : "hover:bg-mist"
                  }`}
                >
                  <Avatar name={s.name} size="sm" />
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-semibold ${s.active ? "text-plum-900" : "text-plum-400"}`}>{s.name}</p>
                    <p className="truncate text-xs text-plum-500">{s.active ? s.title ?? "Staff" : "Not taking bookings"}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={add} className="panel space-y-3 p-5">
            <h2 className="text-sm font-semibold text-plum-900">Add a team member</h2>
            <input required maxLength={120} placeholder="Full name" aria-label="Full name" className="input" value={newName}
              onChange={(e) => setNewName(e.target.value)} />
            <input maxLength={120} placeholder="Role, e.g. Stylist" aria-label="Role" className="input" value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)} />
            <button type="submit" className="btn-dark w-full"><Plus size={16} /> Add to team</button>
          </form>
        </div>

        {selected && (
          <div key={selected.id} className="panel anim-fade-in p-6 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div className="flex items-center gap-4">
                <Avatar name={selected.name} size="lg" />
                <div>
                  <h2 className="font-display text-2xl">{selected.name}</h2>
                  <p className="text-sm text-plum-500">{selected.title ?? "Staff"}</p>
                </div>
              </div>
              <button className={selected.active ? "btn-secondary btn-sm" : "btn-primary btn-sm"} onClick={() => toggleActive(selected)}>
                {selected.active ? "Pause bookings" : "Resume bookings"}
              </button>
            </div>
            <section className="mb-8">
              <h3 className="font-semibold text-plum-900">Details</h3>
              <p className="mb-3 text-sm text-plum-500">Name and role as customers see them.</p>
              <DetailsEditor key={`${selected.id}-${selected.name}-${selected.title}`} member={selected} onSaved={load} onDelete={() => remove(selected)} />
            </section>
            <section className="mb-8">
              <h3 className="font-semibold text-plum-900">Working hours</h3>
              <p className="mb-2 text-sm text-plum-500">Customers can only book inside these hours.</p>
              <HoursEditor key={selected.id} member={selected} />
            </section>
            <section>
              <h3 className="font-semibold text-plum-900">Time off</h3>
              <p className="mb-3 text-sm text-plum-500">Holidays and days away. No times are offered on these days.</p>
              <TimeOffEditor key={selected.id} member={selected} />
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
