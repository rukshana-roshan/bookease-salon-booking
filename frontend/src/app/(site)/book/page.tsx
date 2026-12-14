"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Check, Clock } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Avatar } from "@/components/ui";
import { PageBand } from "@/components/PageBand";
import { api, ApiError, errorMessage } from "@/lib/api";
import { addDays, formatDate, formatDuration, formatPrice, formatTime, TIMEZONE, todayIso } from "@/lib/format";
import type { Booking, Service, Slot, Staff } from "@/lib/types";
import { queryParams } from "@/lib/url";

const DAYS_SHOWN = 14;

function dayParts(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const opt = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  return { weekday: opt({ weekday: "short" }), day: opt({ day: "numeric" }), month: opt({ month: "short" }) };
}

/** Morning / afternoon / evening groups make a long list of times easier to scan. */
function groupSlots(slots: Slot[]) {
  const groups: { label: string; slots: Slot[] }[] = [
    { label: "Morning", slots: [] },
    { label: "Afternoon", slots: [] },
    { label: "Evening", slots: [] },
  ];
  for (const s of slots) {
    const hour = Number(formatTime(s.start).slice(0, 2));
    groups[hour < 12 ? 0 : hour < 17 ? 1 : 2].slots.push(s);
  }
  return groups.filter((g) => g.slots.length);
}

function Section({ step, title, done, children }: { step: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="panel p-6 sm:p-7">
      <h2 className="font-display mb-5 flex items-center gap-3 text-2xl text-plum-900">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full font-sans text-sm ${
            done ? "bg-gold-500 text-plum-950" : "border border-plum-900/15 text-plum-700"
          }`}
        >
          {done ? <Check size={15} strokeWidth={3} /> : step}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function TicketRow({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-sm text-plum-400">{label}</dt>
      <dd className={`text-right font-semibold ${value ? "text-white" : "text-plum-500"}`}>{value ?? "Not chosen yet"}</dd>
    </div>
  );
}

export default function BookPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [staffId, setStaffId] = useState<number | null>(null);
  const [date, setDate] = useState(todayIso());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [booked, setBooked] = useState<Booking | null>(null);

  // Bumping this re-fetches availability (after a booking, or when a slot was just taken).
  const [refresh, setRefresh] = useState(0);
  // Slots and the chosen slot are stored with the query they belong to, so changing
  // service, staff or day automatically clears them without extra state updates.
  const [loadedSlots, setLoadedSlots] = useState<{ key: string; slots: Slot[] } | null>(null);
  const [chosen, setChosen] = useState<{ key: string; slot: Slot } | null>(null);

  const dates = useMemo(() => {
    const today = todayIso();
    return Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));
  }, []);

  useEffect(() => {
    Promise.all([api<Service[]>("/api/services"), api<Staff[]>("/api/staff")])
      .then(([sv, st]) => {
        setServices(sv);
        setStaff(st);
        // Links from the home page can pre-fill the service, stylist and day.
        const params = queryParams();
        const pre = (k: string) => Number(params.get(k));
        if (sv.some((s) => s.id === pre("service"))) setServiceId(pre("service"));
        if (st.some((s) => s.id === pre("staff"))) setStaffId(pre("staff"));
        else if (st.length === 1) setStaffId(st[0].id);
        const d = params.get("date");
        if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= todayIso()) setDate(d);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const queryKey = `${serviceId}|${staffId}|${date}|${refresh}`;

  useEffect(() => {
    if (!serviceId || !staffId) return;
    let ignore = false;
    const key = `${serviceId}|${staffId}|${date}|${refresh}`;
    api<{ slots: Slot[] }>(`/api/availability?serviceId=${serviceId}&staffId=${staffId}&date=${date}`)
      .then((res) => !ignore && setLoadedSlots({ key, slots: res.slots }))
      .catch((e) => {
        if (ignore) return;
        setError(errorMessage(e));
        setLoadedSlots({ key, slots: [] });
      });
    return () => {
      ignore = true;
    };
  }, [serviceId, staffId, date, refresh]);

  const slots = loadedSlots?.key === queryKey ? loadedSlots.slots : null;
  const slot = chosen?.key === queryKey ? chosen.slot : null;
  const loadSlots = () => setRefresh((n) => n + 1);

  const service = services.find((s) => s.id === serviceId);
  const member = staff.find((s) => s.id === staffId);

  async function confirm() {
    if (!serviceId || !staffId || !slot) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/book?service=${serviceId}&staff=${staffId}&date=${date}`)}`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const b = await api<Booking>("/api/bookings", {
        method: "POST",
        body: { serviceId, staffId, startTime: slot.start, notes: notes || undefined },
      });
      setBooked(b);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorMessage(e));
      // Someone else may have just taken this slot, so refresh the list.
      if (e instanceof ApiError && e.status === 409) loadSlots();
    } finally {
      setSubmitting(false);
    }
  }

  if (booked) {
    return (
      <div className="mx-auto max-w-md px-5 py-16">
        <div className="ticket anim-scale-in p-8 text-center [--tp:2rem]">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gold-500 text-plum-950">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path className="anim-draw" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <p className="font-script mt-4 text-4xl text-gold-400">Thank you</p>
          <h1 className="font-display text-4xl">You&apos;re booked</h1>
          <p className="mt-2 text-plum-400">We&apos;ve saved your appointment.</p>
          <div className="ticket-tear" />
          <dl className="text-left">
            <TicketRow label="Service" value={booked.serviceName} />
            <TicketRow label="With" value={booked.staffName} />
            <TicketRow label="Date" value={formatDate(booked.startTime)} />
            <TicketRow label="Time" value={`${formatTime(booked.startTime)} to ${formatTime(booked.endTime)}`} />
            <TicketRow label="Pay at salon" value={formatPrice(booked.price)} />
          </dl>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/my-bookings" className="btn-dark">View my appointments</Link>
          <button className="btn-secondary" onClick={() => { setBooked(null); setNotes(""); loadSlots(); }}>
            Book another
          </button>
        </div>
      </div>
    );
  }

  const choice = (selected: boolean) =>
    `w-full rounded border p-4 text-left transition-colors ${
      selected ? "border-mulberry-600 bg-mulberry-50 ring-1 ring-mulberry-600" : "border-line bg-white hover:border-plum-400"
    }`;

  return (
    <div className="pb-28 lg:pb-16">
      <PageBand script="Your time" title="Book an appointment">
        Choose a service, your stylist and a time. Times are shown in {TIMEZONE === "Asia/Colombo" ? "Sri Lanka" : TIMEZONE} time.
      </PageBand>
      <div className="mx-auto max-w-6xl px-5">
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {error && <Alert>{error}</Alert>}

          <Section step={1} title="Choose a service" done={!!service}>
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((s) => (
                <button key={s.id} className={choice(s.id === serviceId)} onClick={() => setServiceId(s.id)}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-semibold text-plum-900">{s.name}</span>
                    <span className="font-semibold tabular-nums text-plum-900">{formatPrice(s.price)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-sm text-plum-500">
                    <Clock size={14} /> {formatDuration(s.durationMinutes)}
                  </div>
                </button>
              ))}
            </div>
          </Section>

          <Section step={2} title="Choose your stylist" done={!!member}>
            <div className="grid gap-3 sm:grid-cols-2">
              {staff.map((s) => (
                <button key={s.id} className={choice(s.id === staffId)} onClick={() => setStaffId(s.id)}>
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} />
                    <div>
                      <div className="font-semibold text-plum-900">{s.name}</div>
                      {s.title && <div className="text-sm text-plum-500">{s.title}</div>}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </Section>

          <Section step={3} title="Pick a day and time" done={!!slot}>
            {!service || !member ? (
              <p className="text-sm text-plum-500">Choose a service and a stylist to see open times.</p>
            ) : (
              <>
                <div className="-mx-1 mb-6 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
                  {dates.map((d) => {
                    const { weekday, day, month } = dayParts(d);
                    const selected = d === date;
                    return (
                      <button
                        key={d}
                        onClick={() => setDate(d)}
                        aria-pressed={selected}
                        className={`flex w-16 shrink-0 snap-start flex-col items-center rounded border py-2.5 transition-colors ${
                          selected ? "border-plum-900 bg-plum-900 text-white" : "border-line bg-white text-plum-800 hover:border-plum-400"
                        }`}
                      >
                        <span className={`text-xs ${selected ? "text-plum-200" : "text-plum-500"}`}>{weekday}</span>
                        <span className="font-display text-2xl leading-tight">{day}</span>
                        <span className={`text-xs ${selected ? "text-plum-200" : "text-plum-500"}`}>{month}</span>
                      </button>
                    );
                  })}
                </div>

                {slots === null ? (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {Array.from({ length: 12 }, (_, i) => (
                      <div key={i} className="h-10 animate-pulse rounded-sm bg-plum-900/5" />
                    ))}
                  </div>
                ) : slots.length === 0 ? (
                  <div className="rounded bg-mist px-5 py-6 text-center text-sm text-plum-500">
                    {member.name.split(" ")[0]} has no open times on this day. Try the next day, or another stylist.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {groupSlots(slots).map((g) => (
                      <div key={g.label}>
                        <p className="mb-2 text-sm font-semibold text-plum-500">{g.label}</p>
                        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                          {g.slots.map((s) => {
                            const selected = slot?.start === s.start;
                            return (
                              <button
                                key={s.start}
                                onClick={() => setChosen({ key: queryKey, slot: s })}
                                aria-pressed={selected}
                                className={`rounded-sm border py-2.5 text-sm font-semibold tabular-nums transition-colors ${
                                  selected
                                    ? "border-plum-900 bg-plum-900 text-gold-300"
                                    : "border-line bg-white text-plum-800 hover:border-mulberry-500 hover:text-mulberry-700"
                                }`}
                              >
                                {formatTime(s.start)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </Section>

          <section className="panel p-6 sm:p-7">
            <label htmlFor="notes" className="label">Anything we should know? <span className="font-normal text-plum-400">(optional)</span></label>
            <textarea id="notes" rows={2} maxLength={500} className="input" placeholder="Allergies, a style you have in mind, first visit…"
              value={notes} onChange={(e) => setNotes(e.target.value)} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="ticket p-7 [--tp:1.75rem]">
            <p className="text-sm text-plum-400">Your appointment</p>
            <p className="font-display mt-1 text-4xl text-gold-300">
              {slot ? formatTime(slot.start) : service ? service.name : "Start with a service"}
            </p>
            {slot && <p className="mt-1 text-plum-200">{formatDate(slot.start)}</p>}
            <div className="ticket-tear" />
            <dl>
              <TicketRow label="Service" value={service?.name} />
              <TicketRow label="Length" value={service && formatDuration(service.durationMinutes)} />
              <TicketRow label="Stylist" value={member?.name} />
              <TicketRow label="Time" value={slot && `${formatTime(slot.start)} to ${formatTime(slot.end)}`} />
            </dl>
            <div className="ticket-tear" />
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-plum-400">Pay at salon</span>
              <span className="font-display text-2xl tabular-nums">{service ? formatPrice(service.price) : "Rs. 0.00"}</span>
            </div>
            <button
              onClick={confirm}
              disabled={!slot || submitting}
              className="btn-primary mt-6 w-full py-4"
            >
              {submitting ? "Booking…" : user ? "Confirm booking" : "Log in to confirm"}
            </button>
            <p className="mt-3 text-center text-xs text-plum-400">You can cancel any time before your visit.</p>
          </div>
        </aside>
      </div>
      </div>

      {/* On phones the ticket is at the bottom of the page, so keep the confirm action in reach. */}
      {slot && service && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-5 py-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-plum-900">{service.name}, {formatTime(slot.start)}</p>
              <p className="truncate text-xs text-plum-500">{formatDate(slot.start)} with {member?.name}</p>
            </div>
            <button onClick={confirm} disabled={submitting} className="btn-primary shrink-0">
              {submitting ? "Booking…" : user ? "Confirm" : "Log in to confirm"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
