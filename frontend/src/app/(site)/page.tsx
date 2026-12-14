"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Clock } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { addDays, BUSINESS_NAME, formatDuration, formatPrice, formatTime, todayIso } from "@/lib/format";
import type { Service, Slot, Staff } from "@/lib/types";
import { Alert, initials } from "@/components/ui";
import Image from "next/image";
import { PHOTOS, stylistPhoto } from "@/lib/photos";
import { Reveal } from "@/components/Reveal";

interface NextOpen {
  staff: Staff;
  date: string;
  slots: Slot[];
}

/** For each stylist, the first day (today or later) that still has open times. */
async function findNextOpen(service: Service, staff: Staff[]): Promise<NextOpen[]> {
  const today = todayIso();
  return Promise.all(
    staff.map(async (s) => {
      for (let i = 0; i < 7; i++) {
        const date = addDays(today, i);
        const res = await api<{ slots: Slot[] }>(`/api/availability?serviceId=${service.id}&staffId=${s.id}&date=${date}`);
        if (res.slots.length) return { staff: s, date, slots: res.slots.slice(0, 3) };
      }
      return { staff: s, date: today, slots: [] };
    }),
  );
}

function dayName(isoDate: string) {
  if (isoDate === todayIso()) return "Today";
  if (isoDate === addDays(todayIso(), 1)) return "Tomorrow";
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
}

function OpenChairs({ services, staff }: { services: Service[]; staff: Staff[] }) {
  const service = services.find((s) => s.name.toLowerCase().includes("haircut")) ?? services[0];
  const [open, setOpen] = useState<NextOpen[] | null>(null);

  useEffect(() => {
    if (!service || staff.length === 0) return;
    findNextOpen(service, staff).then(setOpen).catch(() => setOpen([]));
  }, [service, staff]);

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-center">
      <div>
        <p className="font-display flex items-center gap-3 text-3xl text-white">
          <span className="anim-glow h-2 w-2 rounded-full bg-gold-400" aria-hidden />
          Next open chairs
        </p>
        <p className="caps mt-2 text-gold-400">{service ? `${service.name}, ${formatDuration(service.durationMinutes)}` : ""}</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:border-l lg:border-gold-500/25 lg:pl-10">
        {!open &&
          [0, 1].map((i) => (
            <div key={i} className="animate-pulse space-y-2">
              <div className="h-4 w-40 rounded-sm bg-white/10" />
              <div className="h-8 w-full rounded-sm bg-white/5" />
            </div>
          ))}
        {open?.map(({ staff: s, date, slots }) => (
          <div key={s.id}>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="font-medium">{s.name}</span>
              <span className="text-xs text-white/50">{slots.length ? dayName(date) : "Fully booked this week"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <Link
                  key={slot.start}
                  href={`/book?service=${service.id}&staff=${s.id}&date=${date}`}
                  className="rounded-sm border border-white/15 px-3 py-1.5 text-sm tabular-nums transition-colors hover:border-gold-500 hover:bg-gold-500 hover:text-plum-950"
                >
                  {formatTime(slot.start)}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StylistCard({ s }: { s: Staff }) {
  const photo = stylistPhoto(s.name);
  return (
    <div className="group text-center">
      <div className="relative mx-auto aspect-[3/4] w-full max-w-[260px] overflow-hidden rounded-t-full border border-gold-500/40 bg-plum-900">
        {photo ? (
          <Image src={photo} alt={`Portrait of ${s.name}`} fill sizes="260px" className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]" />
        ) : (
          <>
            <div className="absolute inset-x-6 top-10 bottom-0 rounded-t-full bg-[radial-gradient(ellipse_at_50%_35%,rgba(240,201,138,0.28),transparent_65%)]" />
            <span className="font-display absolute inset-0 flex items-center justify-center text-7xl text-gold-300">
              {initials(s.name)}
            </span>
          </>
        )}
        <div className="absolute inset-2.5 rounded-t-full border border-gold-300/40" />
      </div>
      <p className="font-display mt-5 text-2xl text-plum-900">{s.name}</p>
      {s.title && <p className="caps mt-1 text-plum-500">{s.title}</p>}
      <Link href={`/book?staff=${s.id}`} className="caps mt-4 inline-flex items-center gap-2 text-mulberry-600 hover:text-plum-900">
        Book with {s.name.split(" ")[0]} <ArrowRight size={14} />
      </Link>
    </div>
  );
}

export default function HomePage() {
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Service[]>("/api/services"), api<Staff[]>("/api/staff")])
      .then(([sv, st]) => {
        setServices(sv);
        setStaff(st);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-plum-900 text-white">
        <div className="relative h-[380px] sm:h-[460px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[64%]">
          <div className="absolute inset-0 overflow-hidden">
            <Image src={PHOTOS.hero} alt="Stylist's client with long glossy waves in the salon" fill priority sizes="(min-width: 1024px) 64vw, 100vw"
              className="anim-ken-burns object-cover object-[70%_center]" />
          </div>
          {/* fades the photo into the dark background behind the headline */}
          <div className="absolute inset-0 bg-gradient-to-t from-plum-900 via-transparent to-transparent lg:bg-gradient-to-r lg:from-plum-900 lg:via-plum-900/30 lg:to-transparent" />
        </div>
        <div className="relative mx-auto max-w-6xl px-5 pb-12 pt-10 lg:min-h-[640px] lg:py-28">
          <div className="max-w-xl lg:w-1/2">
            <p className="anim-fade-up font-script text-4xl text-gold-400 [animation-delay:150ms] sm:text-5xl">Love your hair</p>
            <h1 className="anim-fade-up font-display mt-2 text-6xl leading-[0.95] [animation-delay:300ms] sm:text-7xl lg:text-8xl">Beautiful every day</h1>
            <span className="anim-grow-x mt-7 block h-px w-16 bg-gold-500 [animation-delay:650ms]" />
            <p className="anim-fade-up mt-7 max-w-md text-lg leading-relaxed text-white/75 [animation-delay:500ms]">
              Healthy hair and a stylist who listens. See every open time at {BUSINESS_NAME} and book in under a minute.
            </p>
            <div className="anim-fade-up mt-9 flex flex-wrap gap-3 [animation-delay:650ms]">
              <Link href="/book" className="btn-primary px-7 py-4">Book your appointment <ArrowRight size={15} /></Link>
              <Link href="#services" className="btn border border-white/30 px-7 py-4 text-white hover:border-white">See prices</Link>
            </div>
            {error && <div className="mt-8"><Alert>{error}</Alert></div>}
          </div>
        </div>
      </section>

      {/* Live availability strip */}
      <section className="border-b border-gold-500/20 bg-plum-950 text-white">
        <OpenChairs services={services} staff={staff} />
      </section>

      {/* About */}
      <section className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative overflow-hidden bg-mist px-5 py-20 sm:px-12 lg:py-28">
          <p aria-hidden className="font-script pointer-events-none absolute left-6 top-6 text-8xl text-plum-900/[0.06] sm:text-9xl">About us</p>
          <Reveal className="relative max-w-md lg:ml-auto">
            <p className="caps text-mulberry-600">Our promise</p>
            <h2 className="font-display mt-3 text-5xl leading-[1.02] text-plum-900">Where beauty meets expertise</h2>
            <span className="mt-6 block h-px w-14 bg-gold-500" />
            <p className="mt-6 leading-relaxed text-plum-700">
              Premium hair care in a calm, beautiful space. Every visit starts with a conversation about what you want, and ends
              with hair you&apos;ll love tomorrow too.
            </p>
            <Link href="#team" className="btn-dark mt-8">Meet our stylists <ArrowRight size={15} /></Link>
          </Reveal>
        </div>
        <div className="relative h-[340px] sm:h-[460px] lg:h-auto lg:min-h-[560px]">
          <Reveal className="absolute inset-0 overflow-hidden">
            <Image src={PHOTOS.salon} alt="The salon floor with arched, softly lit mirrors and black styling chairs" fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover transition-transform duration-[2000ms] hover:scale-[1.03]" />
          </Reveal>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="scroll-mt-20 bg-plum-900 py-24 text-white">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="mb-14 text-center">
            <p className="font-script text-4xl text-gold-400">Treat yourself</p>
            <h2 className="font-display mt-1 text-5xl">Services and prices</h2>
            <span className="mx-auto mt-6 block h-px w-14 bg-gold-500" />
            <p className="mx-auto mt-6 max-w-md text-white/60">Every service includes a consultation. You pay at the salon after your visit.</p>
          </Reveal>
          <ul className="grid gap-x-16 md:grid-cols-2">
            {services.map((s, i) => (
              <Reveal as="li" key={s.id} delay={(i % 2) * 120 + Math.floor(i / 2) * 60} className="border-b border-white/10">
                <Link href={`/book?service=${s.id}`} className="group block py-6">
                  <div className="flex items-end text-white">
                    <span className="font-display text-2xl group-hover:text-gold-300">{s.name}</span>
                    <span className="leader text-gold-500" aria-hidden />
                    <span className="font-display text-2xl tabular-nums text-gold-400">{formatPrice(s.price)}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-sm text-white/50">
                    <span className="inline-flex items-center gap-1.5"><Clock size={13} />{formatDuration(s.durationMinutes)}</span>
                    {s.description && <span>{s.description}</span>}
                  </div>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* Stylists */}
      <section id="team" className="scroll-mt-20 bg-mist py-24">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="mb-14 text-center">
            <p className="font-script text-4xl text-mulberry-600">Meet the team</p>
            <h2 className="font-display mt-1 text-5xl text-plum-900">Your stylists</h2>
            <span className="mx-auto mt-6 block h-px w-14 bg-gold-500" />
          </Reveal>
          <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3">
            {staff.map((s, i) => (
              <Reveal key={s.id} delay={i * 140}>
                <StylistCard s={s} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Booking band */}
      <section className="relative overflow-hidden bg-plum-900 text-white">
        <div className="absolute inset-y-0 right-0 hidden w-1/2 md:block">
          <Image src={PHOTOS.styling} alt="" fill sizes="50vw" className="object-cover object-[center_35%] opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-plum-900 to-transparent" />
        </div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:grid-cols-[1fr_auto_1fr]">
          <Reveal>
            <p className="caps text-gold-400">Time to shine</p>
            <h2 className="font-display mt-3 text-5xl leading-none">Book your</h2>
            <p className="font-script -mt-1 text-6xl text-gold-400 sm:text-7xl">Appointment</p>
          </Reveal>
          <span className="hidden h-28 w-px bg-gold-500/50 md:block" />
          <div>
            <p className="text-white/70">Pick a service, choose your stylist and take any open time. It takes less than a minute.</p>
            <Link href="/book" className="btn-primary mt-6">Book now <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
