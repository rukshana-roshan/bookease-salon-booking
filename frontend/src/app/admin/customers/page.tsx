"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Contact, Eye, Mail, Pencil, Phone, Search, Trash2, UserPlus } from "lucide-react";
import { Alert, Avatar, EmptyState, PageHeader, Spinner, StatusBadge } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { useFeedback } from "@/components/Feedback";
import { BookingForm } from "@/components/admin/BookingForm";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, formatTime } from "@/lib/format";
import type { CustomerDetail, CustomerSummary } from "@/lib/types";

const EMPTY = { fullName: "", phone: "", email: "" };

function CustomerForm({ customer, onSaved, onCancel }: {
  customer?: CustomerSummary; onSaved: (c: CustomerSummary) => void; onCancel: () => void;
}) {
  const { toast } = useFeedback();
  const [form, setForm] = useState(customer ? { fullName: customer.fullName, phone: customer.phone ?? "", email: customer.email ?? "" } : EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = { fullName: form.fullName, phone: form.phone || null, email: form.email || null };
    try {
      const saved = customer
        ? await api<CustomerSummary>(`/api/admin/customers/${customer.id}`, { method: "PUT", body })
        : await api<CustomerSummary>("/api/admin/customers", { method: "POST", body });
      toast(customer ? "Customer updated" : `${saved.fullName} added`);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      {error && <Alert>{error}</Alert>}
      <div>
        <label htmlFor="cf-name" className="label">Full name</label>
        <input id="cf-name" required maxLength={120} className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="cf-phone" className="label">Phone</label>
          <input id="cf-phone" type="tel" placeholder="+94 77 123 4567" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div>
          <label htmlFor="cf-email" className="label">Email <span className="font-normal text-plum-400">(optional)</span></label>
          <input id="cf-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Saving…" : customer ? "Save changes" : "Add customer"}</button>
      </div>
    </form>
  );
}

function CustomerHistory({ id, onBook }: { id: number; onBook: () => void }) {
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<CustomerDetail>(`/api/admin/customers/${id}`).then(setDetail).catch((e) => setError(errorMessage(e)));
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!detail) return <Spinner />;
  const c = detail.customer;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={c.fullName} size="lg" />
        <div className="flex-1">
          <p className="font-display text-2xl">{c.fullName}</p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-plum-600">
            {c.phone && <span className="inline-flex items-center gap-1.5"><Phone size={13} />{c.phone}</span>}
            {c.email && <span className="inline-flex items-center gap-1.5"><Mail size={13} />{c.email}</span>}
          </div>
        </div>
        <button className="btn-primary btn-sm" onClick={onBook}><CalendarPlus size={14} /> Book</button>
      </div>
      <div className="my-6 grid grid-cols-3 divide-x divide-line rounded-sm border border-line text-center">
        <div className="p-3"><p className="font-display text-2xl">{c.bookingCount}</p><p className="text-xs text-plum-500">Bookings</p></div>
        <div className="p-3"><p className="font-display text-2xl">{formatPrice(c.totalSpent)}</p><p className="text-xs text-plum-500">Spent</p></div>
        <div className="p-3"><p className="font-display text-2xl">{c.lastVisit ? formatDate(c.lastVisit).split(",")[1]?.trim() ?? formatDate(c.lastVisit) : "None"}</p><p className="text-xs text-plum-500">Last booking</p></div>
      </div>
      {detail.bookings.length === 0 ? (
        <p className="rounded-sm bg-mist px-4 py-6 text-center text-sm text-plum-500">No bookings yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {detail.bookings.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium">{b.serviceName} with {b.staffName}</p>
                <p className="text-xs text-plum-500">{formatDate(b.startTime)}, {formatTime(b.startTime)}, {formatPrice(b.price)}</p>
              </div>
              <StatusBadge status={b.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; c: CustomerSummary }
  | { kind: "view"; c: CustomerSummary }
  | { kind: "book"; c: CustomerSummary };

export default function CustomersPage() {
  const { confirm, toast } = useFeedback();
  const [customers, setCustomers] = useState<CustomerSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"name" | "recent" | "spent">("name");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api<CustomerSummary[]>("/api/admin/customers").then(setCustomers).catch((e) => setError(errorMessage(e)));
  }, [reload]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (customers ?? []).filter(
      (c) => !q || c.fullName.toLowerCase().includes(q) || (c.email ?? "").includes(q) || (c.phone ?? "").replace(/\s/g, "").includes(q.replace(/\s/g, "")),
    );
    return [...list].sort((a, b) =>
      sort === "spent" ? b.totalSpent - a.totalSpent
        : sort === "recent" ? (b.lastVisit ?? "").localeCompare(a.lastVisit ?? "")
          : a.fullName.localeCompare(b.fullName),
    );
  }, [customers, query, sort]);

  async function remove(c: CustomerSummary) {
    const ok = await confirm({
      title: `Delete ${c.fullName}?`,
      message: c.bookingCount
        ? "This customer has booking history, so they can't be deleted. You can still edit their details."
        : "Their details will be removed permanently.",
      confirmLabel: c.bookingCount ? "Try anyway" : "Delete customer",
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/api/admin/customers/${c.id}`, { method: "DELETE" });
      setCustomers((list) => list?.filter((x) => x.id !== c.id) ?? null);
      toast(`${c.fullName} deleted`);
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  const close = () => setDialog(null);
  const saved = () => { close(); setReload((n) => n + 1); };

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Customers"
        subtitle="Everyone who has booked, plus walk-ins you've added."
        action={<button className="btn-primary" onClick={() => setDialog({ kind: "add" })}><UserPlus size={15} /> Add customer</button>}
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-plum-400" />
          <input className="input pl-9" placeholder="Search by name, phone or email" aria-label="Search customers" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select className="input w-auto" aria-label="Sort customers" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="name">Sort by name</option>
          <option value="recent">Most recent booking</option>
          <option value="spent">Highest spend</option>
        </select>
      </div>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {customers === null ? (
        <Spinner label="Loading customers" />
      ) : shown.length === 0 ? (
        <EmptyState icon={<Contact size={22} />} title={query ? "No customers match" : "No customers yet"}>
          {query ? "Try another name or number." : "Customers appear here when they sign up or you add them."}
        </EmptyState>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-mist/60 text-xs text-plum-500">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 text-right font-medium">Bookings</th>
                <th className="px-4 py-3 font-medium">Last booking</th>
                <th className="px-4 py-3 text-right font-medium">Spent</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((c, i) => (
                <tr key={c.id} className="anim-fade-in hover:bg-mist/40" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                  <td className="px-4 py-3">
                    <button className="flex items-center gap-3 text-left" onClick={() => setDialog({ kind: "view", c })}>
                      <Avatar name={c.fullName} size="sm" />
                      <span className="font-medium hover:text-mulberry-600">{c.fullName}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-plum-600">
                    <p>{c.phone ?? "No phone"}</p>
                    <p className="text-xs text-plum-500">{c.email ?? "No email"}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.bookingCount}</td>
                  <td className="px-4 py-3 text-plum-600">{c.lastVisit ? formatDate(c.lastVisit) : "None yet"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatPrice(c.totalSpent)}</td>
                  <td className="px-2 py-2">
                    <div className="flex justify-end">
                      <button title="View history" aria-label={`View ${c.fullName}`} className="rounded-sm p-2 text-plum-500 hover:bg-mist hover:text-plum-900" onClick={() => setDialog({ kind: "view", c })}><Eye size={16} /></button>
                      <button title="Book for this customer" aria-label={`Book for ${c.fullName}`} className="rounded-sm p-2 text-plum-500 hover:bg-mist hover:text-plum-900" onClick={() => setDialog({ kind: "book", c })}><CalendarPlus size={16} /></button>
                      <button title="Edit" aria-label={`Edit ${c.fullName}`} className="rounded-sm p-2 text-plum-500 hover:bg-mist hover:text-plum-900" onClick={() => setDialog({ kind: "edit", c })}><Pencil size={16} /></button>
                      <button title="Delete" aria-label={`Delete ${c.fullName}`} className="rounded-sm p-2 text-plum-400 hover:bg-red-50 hover:text-red-600" onClick={() => remove(c)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {customers && <p className="mt-3 text-sm text-plum-500">{shown.length} of {customers.length} customers</p>}

      <Modal open={dialog?.kind === "add" || dialog?.kind === "edit"} onClose={close} title={dialog?.kind === "edit" ? "Edit customer" : "Add customer"}>
        {(dialog?.kind === "add" || dialog?.kind === "edit") && (
          <CustomerForm customer={dialog.kind === "edit" ? dialog.c : undefined} onCancel={close} onSaved={saved} />
        )}
      </Modal>
      <Modal open={dialog?.kind === "view"} onClose={close} title="Customer" wide>
        {dialog?.kind === "view" && <CustomerHistory id={dialog.c.id} onBook={() => setDialog({ kind: "book", c: dialog.c })} />}
      </Modal>
      <Modal open={dialog?.kind === "book"} onClose={close} title={dialog?.kind === "book" ? `Book for ${dialog.c.fullName}` : "New booking"} wide>
        {dialog?.kind === "book" && <BookingForm preset={{ customerId: dialog.c.id }} onCancel={close} onSaved={saved} />}
      </Modal>
    </div>
  );
}
