"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, CalendarX2, ChevronLeft, ChevronRight, Mail, Pencil, Phone, StickyNote, Trash2, X } from "lucide-react";
import { Alert, Avatar, EmptyState, PageHeader, Spinner, StatusBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { addDays, formatDate, formatPrice, formatTime, todayIso, zonedInstant } from "@/lib/format";
import { Modal } from "@/components/Modal";
import { useFeedback } from "@/components/Feedback";
import { BookingForm, type BookingPreset } from "@/components/admin/BookingForm";
import type { Booking, BookingStatus, Staff } from "@/lib/types";

const HOUR_PX = 72;

/** Minutes since midnight, in the business time zone. */
function minutesOf(iso: string) {
  const [h, m] = formatTime(iso).split(":").map(Number);
  return h * 60 + m;
}

const BLOCK_STYLES: Record<BookingStatus, string> = {
  CONFIRMED: "border-mulberry-600 bg-mulberry-50 text-plum-900",
  COMPLETED: "border-jade-600 bg-jade-50 text-plum-900",
  NO_SHOW: "border-amber-600 bg-amber-50 text-plum-900",
  CANCELLED: "border-plum-200 bg-white text-plum-400 line-through",
};

function Timeline({ bookings, staff, selectedId, onSelect, onEmptyClick }: {
  bookings: Booking[]; staff: Staff[]; selectedId: number | null; onSelect: (b: Booking) => void;
  onEmptyClick: (staffId: number, minutes: number) => void;
}) {
  // Show 8:00 to 19:00, stretched if any booking falls outside.
  const startHour = Math.min(8, ...bookings.map((b) => Math.floor(minutesOf(b.startTime) / 60)));
  const endHour = Math.max(19, ...bookings.map((b) => Math.ceil(minutesOf(b.endTime) / 60)));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  // Columns: active staff, plus anyone inactive who still has a booking today.
  const columns = staff.filter((s) => s.active || bookings.some((b) => b.staffId === s.id));

  return (
    <div className="panel overflow-x-auto">
      <div style={{ minWidth: 64 + columns.length * 168 }}>
        <div className="grid border-b border-line" style={{ gridTemplateColumns: `64px repeat(${columns.length}, 1fr)` }}>
          <div />
          {columns.map((s) => (
            <div key={s.id} className="flex items-center gap-2.5 border-l border-line px-4 py-3">
              <Avatar name={s.name} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-plum-900">{s.name}</p>
                <p className="text-xs text-plum-500">
                  {bookings.filter((b) => b.staffId === s.id && b.status !== "CANCELLED").length} booked
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="relative grid" style={{ gridTemplateColumns: `64px repeat(${columns.length}, 1fr)` }}>
          <div>
            {hours.map((h) => (
              <div key={h} className="relative border-b border-line/60 pr-3 text-right text-xs tabular-nums text-plum-400" style={{ height: HOUR_PX }}>
                <span className="relative -top-2 bg-white pl-1">{String(h).padStart(2, "0")}:00</span>
              </div>
            ))}
          </div>
          {columns.map((s) => (
            <div key={s.id} className="relative border-l border-line">
              {hours.map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-label={`Book ${s.name} at ${String(h).padStart(2, "0")}:00`}
                  onClick={(e) => {
                    // Snap the click to the half hour it landed in.
                    const y = e.nativeEvent.offsetY;
                    onEmptyClick(s.id, h * 60 + (y >= HOUR_PX / 2 ? 30 : 0));
                  }}
                  className="group block w-full border-b border-line/60 text-left transition-colors hover:bg-gold-500/10"
                  style={{ height: HOUR_PX }}
                >
                  <span className="hidden px-2 pt-1 text-[11px] font-medium text-mulberry-600 group-hover:block">+ Book</span>
                </button>
              ))}
              {bookings
                .filter((b) => b.staffId === s.id)
                .map((b) => {
                  const top = ((minutesOf(b.startTime) - startHour * 60) / 60) * HOUR_PX;
                  const height = Math.max(((minutesOf(b.endTime) - minutesOf(b.startTime)) / 60) * HOUR_PX - 4, 26);
                  const compact = height < 48; // short appointments get one line
                  return (
                    <button
                      key={b.id}
                      onClick={() => onSelect(b)}
                      className={`anim-fade-in absolute inset-x-1.5 z-[1] overflow-hidden rounded-sm border-l-4 px-2.5 py-1 text-left leading-snug text-xs shadow-sm transition-shadow hover:shadow-md ${
                        BLOCK_STYLES[b.status]
                      } ${selectedId === b.id ? "ring-2 ring-plum-900" : ""}`}
                      style={{ top: top + 2, height }}
                    >
                      {compact ? (
                        <p className="truncate">
                          <span className="font-semibold">{formatTime(b.startTime)}</span> {b.customerName}
                        </p>
                      ) : (
                        <>
                          <p className="truncate font-semibold">{b.customerName}</p>
                          <p className="truncate text-plum-500">{formatTime(b.startTime)} {b.serviceName}</p>
                        </>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BookingDetail({ b, busy, onStatus, onClose, onEdit, onDelete }: {
  b: Booking; busy: boolean; onStatus: (s: BookingStatus) => void; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  return (
    <div className="panel anim-slide-in-right p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={b.customerName} />
          <div>
            <p className="font-semibold text-plum-900">{b.customerName}</p>
            <StatusBadge status={b.status} />
          </div>
        </div>
        <button onClick={onClose} className="rounded-sm p-1.5 text-plum-400 hover:bg-mist hover:text-plum-900" aria-label="Close details">
          <X size={18} />
        </button>
      </div>
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-plum-500">Service</dt><dd className="font-semibold">{b.serviceName}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-plum-500">Time</dt><dd className="font-semibold tabular-nums">{formatTime(b.startTime)} to {formatTime(b.endTime)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-plum-500">Stylist</dt><dd className="font-semibold">{b.staffName}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-plum-500">Price</dt><dd className="font-semibold tabular-nums">{formatPrice(b.price)}</dd></div>
      </dl>
      <div className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
        {b.customerPhone && (
          <a href={`tel:${b.customerPhone.replace(/\s/g, "")}`} className="flex items-center gap-2.5 text-plum-800 hover:text-mulberry-600">
            <Phone size={15} className="text-plum-400" /> {b.customerPhone}
          </a>
        )}
        <a href={`mailto:${b.customerEmail}`} className="flex items-center gap-2.5 break-all text-plum-800 hover:text-mulberry-600">
          <Mail size={15} className="shrink-0 text-plum-400" /> {b.customerEmail}
        </a>
        {b.notes && (
          <p className="flex gap-2.5 rounded-sm bg-mist p-3 text-plum-700">
            <StickyNote size={15} className="mt-0.5 shrink-0 text-plum-400" /> {b.notes}
          </p>
        )}
      </div>
      {b.status === "CONFIRMED" && (
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button className="btn-dark btn-sm col-span-2 py-2.5" disabled={busy} onClick={() => onStatus("COMPLETED")}>Mark as completed</button>
          <button className="btn-secondary btn-sm" disabled={busy} onClick={() => onStatus("NO_SHOW")}>No-show</button>
          <button className="btn-danger btn-sm" disabled={busy} onClick={() => onStatus("CANCELLED")}>Cancel</button>
          <button className="btn-secondary btn-sm col-span-2" disabled={busy} onClick={onEdit}><Pencil size={13} /> Edit or reschedule</button>
        </div>
      )}
      <button className="mt-4 inline-flex items-center gap-1.5 text-xs text-plum-400 hover:text-red-600" disabled={busy} onClick={onDelete}>
        <Trash2 size={13} /> Delete permanently
      </button>
    </div>
  );
}

export default function SchedulePage() {
  const [date, setDate] = useState(todayIso());
  // Results are stored with the date they belong to. While a new date loads, the old list is hidden.
  const [loaded, setLoaded] = useState<{ date: string; list: Booking[]; at: number } | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<{ booking?: Booking; preset?: BookingPreset } | null>(null);
  const [reload, setReload] = useState(0);
  const { confirm, toast } = useFeedback();

  useEffect(() => {
    api<Staff[]>("/api/staff?all=true").then(setStaff).catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    let ignore = false;
    api<Booking[]>(`/api/admin/bookings?from=${date}&to=${date}`)
      .then((list) => !ignore && setLoaded({ date, list, at: Date.now() }))
      .catch((e) => {
        if (ignore) return;
        setError(errorMessage(e));
        setLoaded({ date, list: [], at: Date.now() });
      });
    return () => {
      ignore = true;
    };
  }, [date, reload]);

  const bookings = useMemo(() => (loaded?.date === date ? loaded.list : null), [loaded, date]);
  const selected = bookings?.find((b) => b.id === selectedId) ?? null;

  function changeDate(d: string) {
    setError(null);
    setSelectedId(null);
    setDate(d);
  }

  async function setStatus(b: Booking, status: BookingStatus) {
    if (status === "CANCELLED") {
      const ok = await confirm({
        title: "Cancel this booking?",
        message: `${b.customerName}'s ${b.serviceName} at ${formatTime(b.startTime)} will be cancelled and the time released.`,
        confirmLabel: "Cancel booking",
        danger: true,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const updated = await api<Booking>(`/api/admin/bookings/${b.id}/status`, { method: "PATCH", body: { status } });
      setLoaded((cur) => cur && { ...cur, list: cur.list.map((x) => (x.id === updated.id ? updated : x)) });
      toast(status === "COMPLETED" ? "Marked as completed" : status === "NO_SHOW" ? "Marked as no-show" : "Booking cancelled");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(b: Booking) {
    const ok = await confirm({
      title: "Delete this booking?",
      message: `This permanently removes ${b.customerName}'s ${b.serviceName} at ${formatTime(b.startTime)}. To keep a record, cancel it instead.`,
      confirmLabel: "Delete permanently",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/api/admin/bookings/${b.id}`, { method: "DELETE" });
      setSelectedId(null);
      setLoaded((cur) => cur && { ...cur, list: cur.list.filter((x) => x.id !== b.id) });
      toast("Booking deleted");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  }

  const active = (bookings ?? []).filter((b) => b.status !== "CANCELLED");
  const expected = active.filter((b) => b.status !== "NO_SHOW").reduce((sum, b) => sum + Number(b.price), 0);
  const done = active.filter((b) => b.status === "COMPLETED").length;
  // The next confirmed appointment that hasn't started yet (as of when the day was loaded).
  const loadedAt = loaded?.at ?? 0;
  const next = active
    .filter((b) => b.status === "CONFIRMED" && new Date(b.startTime).getTime() > loadedAt)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const isToday = date === todayIso();

  return (
    <div>
      <PageHeader
        title={isToday ? "Today" : formatDate(`${date}T12:00:00Z`).split(",")[0]}
        subtitle={formatDate(`${date}T12:00:00Z`)}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-primary" onClick={() => setForm({ preset: { date } })}><CalendarPlus size={15} /> New booking</button>
            <div className="flex rounded-full border border-line bg-white">
              <button className="rounded-l-full px-3 py-2 text-plum-700 hover:bg-mist" onClick={() => changeDate(addDays(date, -1))} aria-label="Previous day">
                <ChevronLeft size={18} />
              </button>
              <button className="border-x border-line px-4 text-sm font-semibold text-plum-800 hover:bg-mist disabled:text-plum-400" disabled={isToday} onClick={() => changeDate(todayIso())}>
                Today
              </button>
              <button className="rounded-r-full px-3 py-2 text-plum-700 hover:bg-mist" onClick={() => changeDate(addDays(date, 1))} aria-label="Next day">
                <ChevronRight size={18} />
              </button>
            </div>
            <input type="date" className="input w-auto rounded-full py-2" value={date} aria-label="Pick a date"
              onChange={(e) => e.target.value && changeDate(e.target.value)} />
          </div>
        }
      />

      <div className="panel mb-6 grid divide-y divide-line sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5"><p className="text-sm text-plum-500">Appointments</p><p className="font-display mt-1 text-3xl tabular-nums">{active.length}</p></div>
        <div className="p-5"><p className="text-sm text-plum-500">Completed</p><p className="font-display mt-1 text-3xl tabular-nums">{done}<span className="text-xl text-plum-400"> of {active.length}</span></p></div>
        <div className="p-5"><p className="text-sm text-plum-500">Expected takings</p><p className="font-display mt-1 text-3xl tabular-nums">{formatPrice(expected)}</p></div>
        <div className="p-5">
          <p className="text-sm text-plum-500">Next up</p>
          {next ? (
            <button className="mt-1 text-left" onClick={() => setSelectedId(next.id)}>
              <span className="font-display text-3xl tabular-nums">{formatTime(next.startTime)}</span>
              <span className="block truncate text-sm text-plum-600">{next.customerName}</span>
            </button>
          ) : (
            <p className="font-display mt-1 text-3xl text-plum-400">None</p>
          )}
        </div>
      </div>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {bookings === null ? (
        <Spinner label="Loading schedule" />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            {bookings.length === 0 && (
              <div className="mb-4">
                <EmptyState icon={<CalendarX2 size={22} />} title="Nothing booked on this day">
                  Click any empty spot on the timeline to book someone in.
                </EmptyState>
              </div>
            )}
            <Timeline
              bookings={bookings}
              staff={staff}
              selectedId={selectedId}
              onSelect={(b) => setSelectedId(b.id)}
              onEmptyClick={(staffId, minutes) => setForm({ preset: { staffId, date, start: zonedInstant(date, minutes) } })}
            />
          </div>
          <div className="xl:sticky xl:top-10">
            {selected ? (
              <BookingDetail key={selected.id} b={selected} busy={busy} onStatus={(s) => setStatus(selected, s)} onClose={() => setSelectedId(null)}
                onEdit={() => setForm({ booking: selected })} onDelete={() => remove(selected)} />
            ) : (
              <div className="rounded-md border border-dashed border-plum-200 p-6 text-sm text-plum-500">
                Select an appointment to see the customer&apos;s details, mark it as completed or reschedule it. Click an empty spot to add a booking.
              </div>
            )}
          </div>
        </div>
      )}
      <Modal open={form !== null} onClose={() => setForm(null)} title={form?.booking ? "Edit booking" : "New booking"}
        subtitle={form?.booking ? "Change the service, stylist or time" : "Book a phone call or walk-in"} wide>
        {form && (
          <BookingForm
            booking={form.booking}
            preset={form.preset}
            onCancel={() => setForm(null)}
            onSaved={(b) => { setForm(null); setSelectedId(b.id); setReload((n) => n + 1); }}
          />
        )}
      </Modal>
    </div>
  );
}
