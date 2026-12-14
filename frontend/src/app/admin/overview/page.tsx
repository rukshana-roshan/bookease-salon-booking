"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarPlus, Clock, TrendingUp, UserPlus, Users } from "lucide-react";
import { Alert, Avatar, PageHeader, Spinner, StatusBadge } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { BookingForm } from "@/components/admin/BookingForm";
import { api, errorMessage } from "@/lib/api";
import { addDays, dateOf, formatPrice, formatShortDate, formatTime, todayIso } from "@/lib/format";
import { useCountUp } from "@/lib/useCountUp";
import type { Booking, CustomerSummary, Staff } from "@/lib/types";

const PAST_DAYS = 30;
const FUTURE_DAYS = 14;

function Kpi({ label, value, format = (n: number) => Math.round(n).toString(), note, icon }: {
  label: string; value: number; format?: (n: number) => string; note?: string; icon: React.ReactNode;
}) {
  const shown = useCountUp(value);
  return (
    <div className="panel lift p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm text-plum-500">{label}</p>
        <span className="text-gold-600">{icon}</span>
      </div>
      <p className="font-display mt-2 text-4xl tabular-nums text-plum-900">{format(shown)}</p>
      {note && <p className="mt-1 text-xs text-plum-500">{note}</p>}
    </div>
  );
}

export default function OverviewPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [creating, setCreating] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const today = todayIso();
    Promise.all([
      api<Booking[]>(`/api/admin/bookings?from=${addDays(today, -PAST_DAYS)}&to=${addDays(today, FUTURE_DAYS)}`),
      api<CustomerSummary[]>("/api/admin/customers"),
      api<Staff[]>("/api/staff?all=true"),
    ])
      .then(([b, c, s]) => {
        setNow(Date.now());
        setBookings(b);
        setCustomers(c);
        setStaff(s);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [reload]);

  if (error) return <Alert>{error}</Alert>;
  if (!bookings) return <Spinner label="Loading your overview" />;

  const today = todayIso();
  const live = bookings.filter((b) => b.status !== "CANCELLED");
  const todays = live.filter((b) => dateOf(b.startTime) === today);
  const last30 = live.filter((b) => new Date(b.startTime).getTime() <= now);
  const completed30 = last30.filter((b) => b.status === "COMPLETED");
  const takings30 = completed30.reduce((s, b) => s + Number(b.price), 0);
  const noShows = last30.filter((b) => b.status === "NO_SHOW").length;
  const noShowRate = last30.length ? (noShows / last30.length) * 100 : 0;
  const next7 = live.filter((b) => {
    const t = new Date(b.startTime).getTime();
    return t > now && t <= now + 7 * 86_400_000;
  });

  // Bookings per day: the last 14 days and the next 7.
  const days = Array.from({ length: 21 }, (_, i) => addDays(today, i - 13));
  const perDay = days.map((d) => ({ d, n: live.filter((b) => dateOf(b.startTime) === d).length }));
  const maxDay = Math.max(1, ...perDay.map((x) => x.n));

  // Takings by service, last 30 days (completed visits).
  const byService = Object.values(
    completed30.reduce<Record<string, { name: string; total: number; n: number }>>((acc, b) => {
      acc[b.serviceName] ??= { name: b.serviceName, total: 0, n: 0 };
      acc[b.serviceName].total += Number(b.price);
      acc[b.serviceName].n += 1;
      return acc;
    }, {}),
  ).sort((a, b) => b.total - a.total);
  const maxService = Math.max(1, ...byService.map((s) => s.total));

  // Booked hours per stylist in the next 7 days.
  const load = staff
    .filter((s) => s.active)
    .map((s) => ({
      s,
      hours: next7.filter((b) => b.staffId === s.id).reduce((h, b) => h + (new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 3_600_000, 0),
    }));
  const maxLoad = Math.max(1, ...load.map((l) => l.hours));

  const upcomingToday = todays.filter((b) => b.status === "CONFIRMED" && new Date(b.startTime).getTime() > now).slice(0, 6);

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Overview"
        subtitle="How the salon is doing, and what's coming up."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/customers" className="btn-secondary"><UserPlus size={15} /> Customers</Link>
            <button className="btn-primary" onClick={() => setCreating(true)}><CalendarPlus size={15} /> New booking</button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Appointments today" value={todays.length} icon={<Clock size={18} />} note={`${upcomingToday.length} still to come`} />
        <Kpi label="Takings, last 30 days" value={takings30} format={(n) => formatPrice(Math.round(n))} icon={<TrendingUp size={18} />} note={`${completed30.length} completed visits`} />
        <Kpi label="Booked, next 7 days" value={next7.length} icon={<CalendarPlus size={18} />} note="Confirmed appointments" />
        <Kpi label="No-show rate, 30 days" value={noShowRate} format={(n) => `${n.toFixed(1)}%`} icon={<Users size={18} />} note={`${customers.length} customers on file`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="panel p-6">
          <div className="mb-6 flex items-baseline justify-between">
            <h2 className="font-display text-2xl">Bookings per day</h2>
            <p className="text-xs text-plum-500">Last 14 days and next 7</p>
          </div>
          <div className="flex h-48 items-end gap-1.5">
            {perDay.map(({ d, n }, i) => {
              const future = d > today;
              return (
                <div key={d} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] tabular-nums text-plum-500 opacity-0 transition-opacity group-hover:opacity-100">{n}</span>
                  <div
                    className={`anim-grow-y w-full rounded-t-sm ${d === today ? "bg-gold-500" : future ? "bg-plum-200" : "bg-plum-900"}`}
                    style={{ height: `${Math.max(3, (n / maxDay) * 100)}%`, animationDelay: `${i * 25}ms` }}
                    title={`${formatShortDate(d)}: ${n} booking${n === 1 ? "" : "s"}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-plum-500">
            <span>{formatShortDate(days[0])}</span>
            <span className="font-semibold text-gold-600">Today</span>
            <span>{formatShortDate(days[days.length - 1])}</span>
          </div>
        </section>

        <section className="panel p-6">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-2xl">Still to come today</h2>
            <Link href="/admin/schedule" className="text-xs font-medium text-mulberry-600 hover:underline">Open schedule</Link>
          </div>
          {upcomingToday.length === 0 ? (
            <p className="rounded-sm bg-mist px-4 py-6 text-center text-sm text-plum-500">Nothing else booked today.</p>
          ) : (
            <ul className="divide-y divide-line">
              {upcomingToday.map((b, i) => (
                <li key={b.id} className="anim-fade-up flex items-center gap-3 py-3" style={{ animationDelay: `${i * 60}ms` }}>
                  <span className="font-display w-14 text-xl tabular-nums text-plum-900">{formatTime(b.startTime)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{b.customerName}</p>
                    <p className="truncate text-xs text-plum-500">{b.serviceName} with {b.staffName.split(" ")[0]}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="panel p-6">
          <h2 className="font-display mb-5 text-2xl">Takings by service</h2>
          {byService.length === 0 ? (
            <p className="text-sm text-plum-500">No completed visits in the last 30 days.</p>
          ) : (
            <ul className="space-y-4">
              {byService.map((s, i) => (
                <li key={s.name}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium">{s.name} <span className="text-plum-500">({s.n})</span></span>
                    <span className="tabular-nums">{formatPrice(s.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-mist">
                    <div className="anim-grow-x h-2 rounded-full bg-gold-500" style={{ width: `${(s.total / maxService) * 100}%`, animationDelay: `${i * 90}ms` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-6">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="font-display text-2xl">Stylist workload</h2>
            <p className="text-xs text-plum-500">Booked hours, next 7 days</p>
          </div>
          <ul className="space-y-4">
            {load.map(({ s, hours }, i) => (
              <li key={s.id} className="flex items-center gap-3">
                <Avatar name={s.name} size="sm" />
                <div className="flex-1">
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium">{s.name}</span>
                    <span className="tabular-nums text-plum-600">{hours.toFixed(1)} h</span>
                  </div>
                  <div className="h-2 rounded-full bg-mist">
                    <div className="anim-grow-x h-2 rounded-full bg-plum-900" style={{ width: `${(hours / maxLoad) * 100}%`, animationDelay: `${i * 90}ms` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/admin/staff" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-mulberry-600 hover:underline">
            Manage hours and time off <ArrowRight size={14} />
          </Link>
        </section>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="New booking" subtitle="Book a phone call or walk-in" wide>
        <BookingForm onCancel={() => setCreating(false)} onSaved={() => { setCreating(false); setReload((n) => n + 1); }} />
      </Modal>
    </div>
  );
}
