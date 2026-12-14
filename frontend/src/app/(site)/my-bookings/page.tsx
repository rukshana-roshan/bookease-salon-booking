"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, EmptyState, Spinner, StatusBadge } from "@/components/ui";
import { PageBand } from "@/components/PageBand";
import { useFeedback } from "@/components/Feedback";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, formatTime, TIMEZONE } from "@/lib/format";
import type { Booking } from "@/lib/types";

const part = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: TIMEZONE }).format(new Date(iso));

function UpcomingTicket({ b, busy, onCancel }: { b: Booking; busy: boolean; onCancel: () => void }) {
  return (
    <li className="ticket lift anim-fade-up flex flex-col sm:flex-row">
      <div className="flex items-center gap-4 border-b border-dashed border-gold-500/30 p-6 sm:w-40 sm:flex-col sm:justify-center sm:gap-0 sm:border-b-0 sm:border-r sm:text-center">
        <span className="text-sm text-plum-400">{part(b.startTime, { weekday: "short" })}</span>
        <span className="font-display text-6xl leading-none text-gold-300">{part(b.startTime, { day: "numeric" })}</span>
        <span className="text-sm text-plum-400">{part(b.startTime, { month: "long" })}</span>
      </div>
      <div className="flex flex-1 flex-wrap items-center justify-between gap-5 p-6">
        <div>
          <p className="font-display text-3xl">{b.serviceName}</p>
          <p className="mt-1 text-plum-200">
            {formatTime(b.startTime)} to {formatTime(b.endTime)} with {b.staffName}
          </p>
          <p className="mt-1 text-sm text-plum-400">{formatPrice(b.price)}, pay at the salon</p>
        </div>
        <button
          onClick={onCancel}
          disabled={busy}
          className="btn btn-sm border border-white/20 text-white hover:border-red-300 hover:bg-red-500/10 hover:text-red-200"
        >
          {busy ? "Cancelling…" : "Cancel appointment"}
        </button>
      </div>
    </li>
  );
}

function BookingList() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { confirm, toast } = useFeedback();
  // Captured when the list loads, used to split upcoming from past.
  const [now, setNow] = useState(0);

  useEffect(() => {
    api<Booking[]>("/api/bookings/me")
      .then((list) => {
        setNow(Date.now());
        setBookings(list);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  async function cancel(b: Booking) {
    const ok = await confirm({
      title: "Cancel this appointment?",
      message: `Your ${b.serviceName} with ${b.staffName} on ${formatDate(b.startTime)} at ${formatTime(b.startTime)} will be cancelled and the time released.`,
      confirmLabel: "Cancel appointment",
      danger: true,
    });
    if (!ok) return;
    setBusyId(b.id);
    setError(null);
    try {
      const updated = await api<Booking>(`/api/bookings/${b.id}/cancel`, { method: "POST" });
      setBookings((list) => list?.map((x) => (x.id === updated.id ? updated : x)) ?? null);
      toast("Appointment cancelled");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  if (!bookings && !error) return <Spinner />;

  const upcoming = (bookings ?? [])
    .filter((b) => b.status === "CONFIRMED" && new Date(b.startTime).getTime() > now)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = (bookings ?? []).filter((b) => !upcoming.includes(b));

  return (
    <div className="space-y-12">
      {error && <Alert>{error}</Alert>}
      <section>
        <h2 className="font-display mb-5 text-3xl text-plum-900">Coming up</h2>
        {upcoming.length === 0 ? (
          <EmptyState icon={<CalendarPlus size={22} />} title="No upcoming appointments">
            <Link href="/book" className="font-semibold text-mulberry-600 hover:underline">Book your next visit</Link>
          </EmptyState>
        ) : (
          <ul className="space-y-4">
            {upcoming.map((b) => (
              <UpcomingTicket key={b.id} b={b} busy={busyId === b.id} onCancel={() => cancel(b)} />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="font-display mb-5 text-3xl text-plum-900">History</h2>
          <ul className="panel divide-y divide-line">
            {past.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="font-semibold text-plum-900">{b.serviceName} with {b.staffName}</p>
                  <p className="text-sm text-plum-500">{formatDate(b.startTime)}, {formatTime(b.startTime)}</p>
                </div>
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function MyBookingsPage() {
  return (
    <RequireAuth>
      <PageBand script="Welcome back" title="My appointments">
        <Link href="/book" className="btn-primary"><CalendarPlus size={15} /> Book another visit</Link>
      </PageBand>
      <div className="mx-auto max-w-4xl px-5 py-12">
        <BookingList />
      </div>
    </RequireAuth>
  );
}
