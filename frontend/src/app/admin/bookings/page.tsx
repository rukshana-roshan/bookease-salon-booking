"use client";

import { useEffect, useMemo, useState } from "react";
import { Ban, CalendarPlus, Check, ChevronLeft, ChevronRight, Pencil, Search, Trash2, UserX } from "lucide-react";
import { Alert, EmptyState, PageHeader, Spinner, StatusBadge } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { useFeedback } from "@/components/Feedback";
import { BookingForm } from "@/components/admin/BookingForm";
import { api, errorMessage } from "@/lib/api";
import { addDays, formatDate, formatPrice, formatTime, todayIso } from "@/lib/format";
import type { Booking, BookingStatus, Staff } from "@/lib/types";

const PAGE_SIZE = 12;
const STATUSES: { value: BookingStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "NO_SHOW", label: "No-show" },
  { value: "CANCELLED", label: "Cancelled" },
];

function IconButton({ label, onClick, children, danger = false, disabled = false }: {
  label: string; onClick: () => void; children: React.ReactNode; danger?: boolean; disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`rounded-sm p-2 transition-colors disabled:opacity-40 ${danger ? "text-plum-400 hover:bg-red-50 hover:text-red-600" : "text-plum-500 hover:bg-mist hover:text-plum-900"}`}
    >
      {children}
    </button>
  );
}

export default function BookingsAdminPage() {
  const { confirm, toast } = useFeedback();
  const [from, setFrom] = useState(addDays(todayIso(), -7));
  const [to, setTo] = useState(addDays(todayIso(), 30));
  const [loaded, setLoaded] = useState<{ key: string; list: Booking[] } | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [staffId, setStaffId] = useState<number | "ALL">("ALL");
  const [status, setStatus] = useState<BookingStatus | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Booking | "new" | null>(null);
  const [reload, setReload] = useState(0);

  const key = `${from}|${to}|${reload}`;

  useEffect(() => {
    api<Staff[]>("/api/staff?all=true").then(setStaff).catch(() => {});
  }, []);

  useEffect(() => {
    let ignore = false;
    const k = `${from}|${to}|${reload}`;
    api<Booking[]>(`/api/admin/bookings?from=${from}&to=${to}`)
      .then((list) => !ignore && setLoaded({ key: k, list }))
      .catch((e) => !ignore && (setError(errorMessage(e)), setLoaded({ key: k, list: [] })));
    return () => {
      ignore = true;
    };
  }, [from, to, reload]);

  const all = loaded?.key === key ? loaded.list : null;

  const filtered = useMemo(() => {
    if (!all) return [];
    const q = query.trim().toLowerCase();
    return all.filter(
      (b) =>
        (staffId === "ALL" || b.staffId === staffId) &&
        (status === "ALL" || b.status === status) &&
        (!q || b.customerName.toLowerCase().includes(q) || b.serviceName.toLowerCase().includes(q) || (b.customerPhone ?? "").replace(/\s/g, "").includes(q.replace(/\s/g, ""))),
    );
  }, [all, staffId, status, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const value = filtered.filter((b) => b.status !== "CANCELLED" && b.status !== "NO_SHOW").reduce((s, b) => s + Number(b.price), 0);

  function replace(updated: Booking) {
    setLoaded((cur) => cur && { ...cur, list: cur.list.map((x) => (x.id === updated.id ? updated : x)) });
  }

  async function setBookingStatus(b: Booking, s: BookingStatus) {
    if (s === "CANCELLED") {
      const ok = await confirm({
        title: "Cancel this booking?",
        message: `${b.customerName}'s ${b.serviceName} on ${formatDate(b.startTime)} at ${formatTime(b.startTime)} will be cancelled and the time released.`,
        confirmLabel: "Cancel booking",
        danger: true,
      });
      if (!ok) return;
    }
    setBusyId(b.id);
    try {
      replace(await api<Booking>(`/api/admin/bookings/${b.id}/status`, { method: "PATCH", body: { status: s } }));
      toast(s === "COMPLETED" ? "Marked as completed" : s === "NO_SHOW" ? "Marked as no-show" : "Booking cancelled");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(b: Booking) {
    const ok = await confirm({
      title: "Delete this booking?",
      message: `This permanently removes ${b.customerName}'s ${b.serviceName} on ${formatDate(b.startTime)} from your records. To keep a record, cancel it instead.`,
      confirmLabel: "Delete permanently",
      danger: true,
    });
    if (!ok) return;
    setBusyId(b.id);
    try {
      await api(`/api/admin/bookings/${b.id}`, { method: "DELETE" });
      setLoaded((cur) => cur && { ...cur, list: cur.list.filter((x) => x.id !== b.id) });
      toast("Booking deleted");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Bookings"
        subtitle="Search, filter and manage every appointment."
        action={<button className="btn-primary" onClick={() => setEditing("new")}><CalendarPlus size={15} /> New booking</button>}
      />

      <div className="panel mb-4 grid gap-3 p-4 md:grid-cols-[minmax(0,1.4fr)_auto_auto_minmax(0,1fr)]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-plum-400" />
          <input className="input pl-9" placeholder="Search customer, phone or service" aria-label="Search bookings" value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
        </div>
        <input type="date" className="input" aria-label="From date" value={from} onChange={(e) => { if (e.target.value) { setFrom(e.target.value); setPage(0); } }} />
        <input type="date" className="input" aria-label="To date" value={to} onChange={(e) => { if (e.target.value) { setTo(e.target.value); setPage(0); } }} />
        <select className="input" aria-label="Stylist" value={staffId} onChange={(e) => { setStaffId(e.target.value === "ALL" ? "ALL" : Number(e.target.value)); setPage(0); }}>
          <option value="ALL">All stylists</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-1.5 md:col-span-4">
          {STATUSES.map((s) => (
            <button
              key={s.value}
              onClick={() => { setStatus(s.value); setPage(0); }}
              aria-pressed={status === s.value}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                status === s.value ? "border-plum-900 bg-plum-900 text-white" : "border-line text-plum-600 hover:border-plum-400"
              }`}
            >
              {s.label}
              {all && <span className="ml-1.5 opacity-60">{s.value === "ALL" ? all.length : all.filter((b) => b.status === s.value).length}</span>}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {all === null ? (
        <Spinner label="Loading bookings" />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search size={22} />} title="No bookings match">Try a wider date range or clear the filters.</EmptyState>
      ) : (
        <>
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-line bg-mist/60 text-xs text-plum-500">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Stylist</th>
                  <th className="px-4 py-3 text-right font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((b, i) => (
                  <tr key={b.id} className="anim-fade-in hover:bg-mist/40" style={{ animationDelay: `${i * 25}ms` }}>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium">{formatDate(b.startTime)}</p>
                      <p className="text-xs tabular-nums text-plum-500">{formatTime(b.startTime)} to {formatTime(b.endTime)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{b.customerName}</p>
                      <p className="text-xs text-plum-500">{b.customerPhone ?? b.customerEmail ?? "No contact"}</p>
                    </td>
                    <td className="px-4 py-3">{b.serviceName}</td>
                    <td className="px-4 py-3">{b.staffName}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatPrice(b.price)}</td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end">
                        {b.status === "CONFIRMED" && (
                          <>
                            <IconButton label="Mark completed" disabled={busyId === b.id} onClick={() => setBookingStatus(b, "COMPLETED")}><Check size={16} /></IconButton>
                            <IconButton label="Mark no-show" disabled={busyId === b.id} onClick={() => setBookingStatus(b, "NO_SHOW")}><UserX size={16} /></IconButton>
                            <IconButton label="Edit or reschedule" disabled={busyId === b.id} onClick={() => setEditing(b)}><Pencil size={16} /></IconButton>
                            <IconButton label="Cancel booking" disabled={busyId === b.id} onClick={() => setBookingStatus(b, "CANCELLED")}><Ban size={16} /></IconButton>
                          </>
                        )}
                        <IconButton label="Delete permanently" danger disabled={busyId === b.id} onClick={() => remove(b)}><Trash2 size={16} /></IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-plum-600">
            <p>
              {filtered.length} booking{filtered.length === 1 ? "" : "s"}, worth <span className="font-semibold text-plum-900">{formatPrice(value)}</span>
            </p>
            <div className="flex items-center gap-2">
              <button className="btn-secondary btn-sm" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page"><ChevronLeft size={15} /></button>
              <span className="tabular-nums">Page {current + 1} of {pages}</span>
              <button className="btn-secondary btn-sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page"><ChevronRight size={15} /></button>
            </div>
          </div>
        </>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New booking" : "Edit booking"}
        subtitle={editing === "new" ? "Book a phone call or walk-in" : "Change the service, stylist or time"}
        wide
      >
        {editing !== null && (
          <BookingForm
            booking={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => { setEditing(null); setReload((n) => n + 1); }}
          />
        )}
      </Modal>
    </div>
  );
}
