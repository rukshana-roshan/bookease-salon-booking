"use client";

import { useEffect, useState } from "react";
import { Clock, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import { useFeedback } from "@/components/Feedback";
import { Alert, PageHeader } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDuration, formatPrice } from "@/lib/format";
import type { Service } from "@/lib/types";

const EMPTY = { name: "", description: "", durationMinutes: "30", price: "" };

export default function ServicesAdminPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [form, setForm] = useState(EMPTY);
  // null = form closed, "new" = adding, number = editing that service
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { confirm, toast } = useFeedback();

  const load = () => api<Service[]>("/api/services?all=true").then(setServices).catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    load();
  }, []);

  function openNew() {
    setEditing("new");
    setForm(EMPTY);
  }

  function openEdit(s: Service) {
    setEditing(s.id);
    setForm({ name: s.name, description: s.description ?? "", durationMinutes: String(s.durationMinutes), price: String(s.price) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = { name: form.name, description: form.description || null, durationMinutes: Number(form.durationMinutes), price: Number(form.price) };
    try {
      if (editing === "new") await api("/api/services", { method: "POST", body });
      else await api(`/api/services/${editing}`, { method: "PUT", body });
      toast(editing === "new" ? `${body.name} added` : "Service updated");
      setEditing(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(s: Service) {
    try {
      await api(`/api/services/${s.id}`, {
        method: "PUT",
        body: { name: s.name, description: s.description, durationMinutes: s.durationMinutes, price: s.price, active: !s.active },
      });
      await load();
      toast(s.active ? `${s.name} hidden from customers` : `${s.name} is bookable again`);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function remove(s: Service) {
    const ok = await confirm({
      title: `Delete ${s.name}?`,
      message: "Services that have ever been booked can't be deleted, to keep your records complete. Hide them instead.",
      confirmLabel: "Delete service",
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/api/admin/services/${s.id}`, { method: "DELETE" });
      await load();
      toast(`${s.name} deleted`);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Services"
        subtitle="Everything customers can book, with its length and price."
        action={editing === null && <button className="btn-primary" onClick={openNew}><Plus size={16} /> Add service</button>}
      />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {editing !== null && (
        <form onSubmit={save} className="panel reveal mb-6 p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{editing === "new" ? "New service" : "Edit service"}</h2>
            <button type="button" onClick={() => setEditing(null)} className="rounded-sm p-1.5 text-plum-400 hover:bg-mist" aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <label htmlFor="name" className="label">Name</label>
              <input id="name" required maxLength={120} className="input" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="duration" className="label">Minutes</label>
              <input id="duration" type="number" required min={5} max={480} step={5} className="input"
                value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="price" className="label">Price (Rs.)</label>
              <input id="price" type="number" required min={0} step="0.01" className="input"
                value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div className="sm:col-span-6">
              <label htmlFor="description" className="label">Description <span className="font-normal text-plum-400">(shown to customers)</span></label>
              <input id="description" maxLength={2000} className="input" value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div className="mt-6 flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving…" : editing === "new" ? "Add service" : "Save changes"}</button>
            <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      <ul className="panel divide-y divide-line">
        {services.map((s, i) => (
          <li key={s.id} style={{ animationDelay: `${i * 40}ms` }} className={`anim-fade-up flex flex-wrap items-center gap-4 px-6 py-4 ${s.active ? "" : "bg-mist/60"}`}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <p className={`font-semibold ${s.active ? "text-plum-900" : "text-plum-400"}`}>{s.name}</p>
                {!s.active && <span className="rounded-full bg-plum-900/5 px-2 py-0.5 text-xs font-semibold text-plum-500">Hidden</span>}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-plum-500">
                <Clock size={13} /> {formatDuration(s.durationMinutes)}
                {s.description && <span className="truncate">, {s.description}</span>}
              </p>
            </div>
            <p className="font-display w-32 text-right text-xl tabular-nums">{formatPrice(s.price)}</p>
            <div className="flex gap-1">
              <button className="btn-ghost btn-sm" onClick={() => openEdit(s)}><Pencil size={14} /> Edit</button>
              <button className="btn-ghost btn-sm" onClick={() => toggleActive(s)}>
                {s.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}
              </button>
              <button className="btn-ghost btn-sm hover:text-red-600" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Trash2 size={14} /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
