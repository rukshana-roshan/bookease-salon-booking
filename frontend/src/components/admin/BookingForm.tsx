"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, UserPlus, Users } from "lucide-react";
import { Alert } from "@/components/ui";
import { useFeedback } from "@/components/Feedback";
import { api, errorMessage } from "@/lib/api";
import { dateOf, formatDuration, formatPrice, formatTime, todayIso } from "@/lib/format";
import type { Booking, CustomerSummary, Service, Slot, Staff } from "@/lib/types";

export interface BookingPreset {
  customerId?: number;
  staffId?: number;
  serviceId?: number;
  date?: string;
  start?: string; // ISO instant to pre-select if that slot is free
}

/**
 * Admin form to book for a customer (existing or new walk-in), or to reschedule an existing booking.
 * Only free times are offered; when editing, the booking's own time counts as free.
 */
export function BookingForm({
  booking,
  preset,
  onSaved,
  onCancel,
}: {
  booking?: Booking;
  preset?: BookingPreset;
  onSaved: (b: Booking) => void;
  onCancel: () => void;
}) {
  const editing = !!booking;
  const { toast } = useFeedback();

  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);

  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [query, setQuery] = useState("");
  const [customerId, setCustomerId] = useState<number | null>(preset?.customerId ?? null);
  const [newCustomer, setNewCustomer] = useState({ fullName: "", phone: "", email: "" });

  const [serviceId, setServiceId] = useState<number | null>(booking?.serviceId ?? preset?.serviceId ?? null);
  const [staffId, setStaffId] = useState<number | null>(booking?.staffId ?? preset?.staffId ?? null);
  const [date, setDate] = useState(booking ? dateOf(booking.startTime) : preset?.date ?? todayIso());
  const [notes, setNotes] = useState(booking?.notes ?? "");

  const key = `${serviceId}|${staffId}|${date}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] } | null>(null);
  // The time clicked on the timeline (or the booking's current time) stays selected
  // whichever service is picked, as long as it is free; a click on another time replaces it.
  const wanted = booking?.startTime ?? preset?.start ?? null;
  const [chosen, setChosen] = useState<{ key: string; start: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api<Service[]>("/api/services"),
      api<Staff[]>("/api/staff"),
      editing ? Promise.resolve([] as CustomerSummary[]) : api<CustomerSummary[]>("/api/admin/customers"),
    ])
      .then(([sv, st, cu]) => {
        setServices(sv);
        setStaff(st);
        setCustomers(cu);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [editing]);

  useEffect(() => {
    if (!serviceId || !staffId || !date) return;
    let ignore = false;
    const k = `${serviceId}|${staffId}|${date}`;
    const exclude = booking ? `&excludeBookingId=${booking.id}` : "";
    api<{ slots: Slot[] }>(`/api/availability?serviceId=${serviceId}&staffId=${staffId}&date=${date}${exclude}`)
      .then((r) => !ignore && setLoaded({ key: k, slots: r.slots }))
      .catch((e) => !ignore && (setError(errorMessage(e)), setLoaded({ key: k, slots: [] })));
    return () => {
      ignore = true;
    };
  }, [serviceId, staffId, date, booking]);

  const slots = loaded?.key === key ? loaded.slots : null;
  // Compare instants, not strings: "…12:30:00Z" and "…12:30:00.000Z" are the same time.
  const same = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();
  const pick = chosen ? (chosen.key === key ? chosen.start : null) : wanted;
  const slot = pick ? slots?.find((s) => same(s.start, pick))?.start ?? null : null;
  const service = services.find((s) => s.id === serviceId);
  const selectedCustomer = customers.find((c) => c.id === customerId);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? customers.filter((c) => c.fullName.toLowerCase().includes(q) || c.phone?.replace(/\s/g, "").includes(q.replace(/\s/g, "")) || c.email?.includes(q))
      : customers;
    return list.slice(0, 6);
  }, [customers, query]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!serviceId || !staffId || !slot) {
      setError("Choose a service, a stylist and a free time.");
      return;
    }
    if (!editing && mode === "existing" && !customerId) {
      setError("Choose a customer, or switch to New customer.");
      return;
    }
    if (!editing && mode === "new" && !newCustomer.fullName.trim()) {
      setError("Enter the new customer's name.");
      return;
    }
    setSaving(true);
    try {
      const common = { serviceId, staffId, startTime: slot, notes: notes || null };
      const saved = editing
        ? await api<Booking>(`/api/admin/bookings/${booking!.id}`, { method: "PUT", body: common })
        : await api<Booking>("/api/admin/bookings", {
            method: "POST",
            body: {
              ...common,
              ...(mode === "existing"
                ? { customerId }
                : { newCustomer: { fullName: newCustomer.fullName, phone: newCustomer.phone || null, email: newCustomer.email || null } }),
            },
          });
      toast(editing ? "Booking updated" : `Booked ${saved.customerName} for ${formatTime(saved.startTime)}`);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const tab = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-2 rounded-sm px-3 py-2 text-sm font-medium transition-colors ${
      active ? "bg-plum-900 text-white" : "text-plum-600 hover:text-plum-900"
    }`;

  return (
    <form onSubmit={save} className="space-y-6">
      {error && <Alert>{error}</Alert>}

      {editing ? (
        <div className="rounded-sm bg-mist px-4 py-3 text-sm">
          <span className="text-plum-500">Customer </span>
          <span className="font-semibold text-plum-900">{booking!.customerName}</span>
        </div>
      ) : (
        <fieldset>
          <legend className="label">Customer</legend>
          <div className="mb-3 flex gap-1 rounded-sm border border-line p-1">
            <button type="button" className={tab(mode === "existing")} onClick={() => setMode("existing")}>
              <Users size={15} /> Existing
            </button>
            <button type="button" className={tab(mode === "new")} onClick={() => setMode("new")}>
              <UserPlus size={15} /> New customer
            </button>
          </div>
          {mode === "existing" ? (
            selectedCustomer ? (
              <div className="flex items-center justify-between rounded-sm border border-mulberry-600 bg-mulberry-50 px-4 py-3">
                <div>
                  <p className="font-semibold text-plum-900">{selectedCustomer.fullName}</p>
                  <p className="text-xs text-plum-500">{selectedCustomer.phone ?? selectedCustomer.email ?? "No contact details"}</p>
                </div>
                <button type="button" className="text-sm font-medium text-mulberry-600 hover:underline" onClick={() => setCustomerId(null)}>
                  Change
                </button>
              </div>
            ) : (
              <div>
                <div className="relative">
                  <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-plum-400" />
                  <input className="input pl-9" placeholder="Search by name, phone or email" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <ul className="mt-2 max-h-48 divide-y divide-line overflow-y-auto rounded-sm border border-line">
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => setCustomerId(c.id)} className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-mist">
                        <span className="font-medium text-plum-900">{c.fullName}</span>
                        <span className="text-xs text-plum-500">{c.phone ?? c.email}</span>
                      </button>
                    </li>
                  ))}
                  {matches.length === 0 && <li className="px-4 py-3 text-sm text-plum-500">No match. Switch to New customer to add them.</li>}
                </ul>
              </div>
            )
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="input sm:col-span-2" placeholder="Full name" aria-label="Full name" value={newCustomer.fullName}
                onChange={(e) => setNewCustomer({ ...newCustomer, fullName: e.target.value })} />
              <input className="input" type="tel" placeholder="Phone" aria-label="Phone" value={newCustomer.phone}
                onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} />
              <input className="input" type="email" placeholder="Email (optional)" aria-label="Email" value={newCustomer.email}
                onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} />
            </div>
          )}
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bf-service" className="label">Service</label>
          <select id="bf-service" className="input" value={serviceId ?? ""} onChange={(e) => setServiceId(Number(e.target.value) || null)}>
            <option value="">Choose a service</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({formatDuration(s.durationMinutes)}, {formatPrice(s.price)})</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="bf-staff" className="label">Stylist</label>
          <select id="bf-staff" className="input" value={staffId ?? ""} onChange={(e) => setStaffId(Number(e.target.value) || null)}>
            <option value="">Choose a stylist</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="bf-date" className="label">Date</label>
          <input id="bf-date" type="date" className="input" min={todayIso()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
      </div>

      <div>
        <p className="label">Time</p>
        {!serviceId || !staffId ? (
          <p className="text-sm text-plum-500">Choose a service and a stylist to see free times.</p>
        ) : slots === null ? (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: 12 }, (_, i) => <div key={i} className="h-9 animate-pulse rounded-sm bg-plum-900/5" />)}
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-sm bg-mist px-4 py-3 text-sm text-plum-500">No free times on this day (day off, time off, or fully booked).</p>
        ) : (
          <div className="grid max-h-52 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
            {slots.map((s) => (
              <button
                key={s.start}
                type="button"
                onClick={() => setChosen({ key, start: s.start })}
                aria-pressed={slot === s.start}
                className={`rounded-sm border py-2 text-sm font-medium tabular-nums transition-colors ${
                  slot === s.start ? "border-plum-900 bg-plum-900 text-gold-300" : "border-line hover:border-mulberry-500"
                }`}
              >
                {formatTime(s.start)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label htmlFor="bf-notes" className="label">Notes <span className="font-normal text-plum-400">(optional)</span></label>
        <textarea id="bf-notes" rows={2} maxLength={500} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <p className="text-sm text-plum-500">
          {service && slot ? <>{formatTime(slot)}, {formatDuration(service.durationMinutes)}, <span className="font-semibold text-plum-900">{formatPrice(service.price)}</span></> : "Pick a time to continue"}
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving || !slot}>
            {saving ? "Saving…" : editing ? "Save changes" : "Create booking"}
          </button>
        </div>
      </div>
    </form>
  );
}
