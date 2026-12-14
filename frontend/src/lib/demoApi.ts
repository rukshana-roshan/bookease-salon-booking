/**
 * Demo mode: an in-browser imitation of the Spring Boot API with sample data.
 *
 * Turned on with NEXT_PUBLIC_DEMO=true. Useful for a portfolio link that works
 * without hosting the backend. Data is kept in this browser's localStorage only.
 * The real rules (working hours, time off, no overlapping bookings, roles, what can
 * be deleted) are copied here in simplified form, so the demo behaves like the real thing.
 */
import { ApiError } from "./api";
import type { Booking, BookingStatus, CustomerSummary, DayHours, Role, Service, Slot, Staff, TimeOff, User } from "./types";

const STORE_KEY = "bookease_demo_db_v2";
const OFFSET = "+05:30"; // Asia/Colombo has no daylight saving, so a fixed offset is safe here.
const SLOT_MINUTES = 30;

interface DemoUser extends User {
  password: string;
  createdAt: string;
}

type StoredBooking = Omit<Booking, "serviceName" | "staffName" | "customerName" | "customerEmail" | "customerPhone">;

interface Db {
  users: DemoUser[];
  services: Service[];
  staff: Staff[];
  hours: Record<number, DayHours[]>;
  timeOff: (TimeOff & { staffId: number })[];
  bookings: StoredBooking[];
  nextId: number;
}

const isoDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(d);
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00${OFFSET}`);
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (date: string) => ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // 1 = Monday
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function seed(): Db {
  const services: Service[] = [
    { id: 1, name: "Haircut", description: "Wash, cut and style", durationMinutes: 30, price: 1500, active: true },
    { id: 2, name: "Hair colouring", description: "Full colour with consultation", durationMinutes: 90, price: 6500, active: true },
    { id: 3, name: "Beard trim", description: "Shape and tidy", durationMinutes: 15, price: 600, active: true },
    { id: 4, name: "Keratin treatment", description: "Smoothing treatment for frizz-free hair", durationMinutes: 120, price: 14500, active: true },
    { id: 5, name: "Kids' haircut", description: "For under-12s", durationMinutes: 30, price: 900, active: true },
  ];
  const staff: Staff[] = [
    { id: 1, name: "Nadeesha Perera", title: "Senior stylist", active: true },
    { id: 2, name: "Kasun Silva", title: "Barber", active: true },
    { id: 3, name: "Hiruni Jayawardena", title: "Colour specialist", active: true },
  ];
  const week = (start: string, end: string, days: number[]) => days.map((d) => ({ dayOfWeek: d, startTime: start, endTime: end }));
  const hours: Record<number, DayHours[]> = {
    1: week("09:00", "17:00", [1, 2, 3, 4, 5, 6]),
    2: week("10:00", "19:00", [1, 2, 3, 4, 5, 6, 7]),
    3: week("09:00", "16:00", [2, 3, 4, 5, 6]),
  };
  const names: [string, string | null][] = [
    ["Amaya Fernando", "+94 77 555 0102"], ["Dilini Jayasuriya", "+94 71 555 0101"], ["Ruwan Bandara", "+94 70 555 0103"],
    ["Shehani Wickramasinghe", "+94 76 555 0104"], ["Tharindu Gunasekara", null], ["Malith Dissanayake", "+94 72 555 0106"],
    ["Isuru Rathnayake", "+94 75 555 0107"], ["Kavindi Senanayake", "+94 75 555 0108"], ["Sachini Herath", "+94 77 555 0109"],
    ["Dinesh Karunaratne", "+94 71 555 0110"], ["Nethmi Abeysekara", "+94 76 555 0111"], ["Chamath Weerasinghe", null],
    ["Piumi Rajapaksha", "+94 70 555 0113"], ["Lahiru Mendis", "+94 72 555 0114"],
  ];
  const now = Date.now();
  const customers: DemoUser[] = names.map(([fullName, phone], i) => ({
    id: 10 + i,
    fullName,
    email: i === 4 ? null : `${fullName.split(" ")[0].toLowerCase()}@example.com`,
    phone,
    role: "CUSTOMER" as Role,
    password: "password123",
    createdAt: new Date(now - (90 - i * 4) * 86_400_000).toISOString(),
  }));
  const users: DemoUser[] = [
    { id: 1, fullName: "Salon Admin", email: "admin@bookease.local", phone: null, role: "ADMIN", password: "admin12345", createdAt: new Date(now - 120 * 86_400_000).toISOString() },
    ...customers,
  ];

  // A month of believable history and two weeks ahead, from a fixed random seed.
  let r = 20261214;
  const rand = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
  const today = isoDate(new Date());
  const bookings: StoredBooking[] = [];
  let nextId = 100;
  const preferred: Record<number, number[]> = { 1: [1, 1, 2, 5, 4], 2: [1, 3, 3, 1, 5], 3: [2, 2, 4, 1] };

  for (let offset = -30; offset <= 14; offset++) {
    const date = addDays(today, offset);
    for (const s of staff) {
      const wh = hours[s.id].find((h) => h.dayOfWeek === weekday(date));
      if (!wh) continue;
      const busy = offset < 0 ? 0.42 : offset === 0 ? 0.5 : Math.max(0.12, 0.42 - offset * 0.025);
      let t = toMin(wh.startTime);
      const end = toMin(wh.endTime);
      while (t < end) {
        if (rand() < busy) {
          const pool = preferred[s.id];
          const pick = pool[Math.floor(rand() * pool.length)];
          const svc = services.find((x) => x.id === pick)!;
          if (t + svc.durationMinutes <= end) {
            const start = at(date, hhmm(t));
            const past = start.getTime() < now;
            const roll = rand();
            const status: BookingStatus = past ? (roll < 0.06 ? "NO_SHOW" : roll < 0.12 ? "CANCELLED" : "COMPLETED") : roll < 0.06 ? "CANCELLED" : "CONFIRMED";
            bookings.push({
              id: nextId++,
              startTime: start.toISOString(),
              endTime: new Date(start.getTime() + svc.durationMinutes * 60_000).toISOString(),
              status,
              notes: rand() < 0.12 ? "First visit" : null,
              serviceId: svc.id,
              price: svc.price,
              staffId: s.id,
              customerId: customers[Math.floor(rand() * customers.length)].id,
            });
            t += Math.ceil(svc.durationMinutes / SLOT_MINUTES) * SLOT_MINUTES;
            continue;
          }
        }
        t += SLOT_MINUTES;
      }
    }
  }
  // Give the sample customer one clear upcoming appointment.
  const amaya = bookings.find((b) => b.status === "CONFIRMED" && new Date(b.startTime).getTime() > now + 86_400_000);
  if (amaya) amaya.customerId = 10;

  const timeOff = [{ id: 900, staffId: 1, date: addDays(today, 9), reason: "Annual leave" }];
  return { users, services, staff, hours, timeOff, bookings, nextId };
}

let db: Db | null = null;

function load(): Db {
  if (db) return db;
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved) db = JSON.parse(saved) as Db;
  } catch {
    /* storage unavailable: fall back to a fresh copy */
  }
  return (db ??= seed());
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  } catch {
    /* ignore */
  }
}

export function resetDemoData() {
  db = seed();
  save();
}

// ---- helpers ----

function fail(status: number, message: string): never {
  throw new ApiError(status, message);
}

function caller(token: string | null): DemoUser | null {
  const id = Number(token?.replace("demo-", ""));
  return load().users.find((u) => u.id === id) ?? null;
}

function requireUser(token: string | null) {
  return caller(token) ?? fail(401, "Please log in to continue");
}

function requireAdmin(token: string | null) {
  const u = requireUser(token);
  if (u.role !== "ADMIN") fail(403, "You do not have permission to do that");
  return u;
}

function publicUser(u: DemoUser): User {
  return { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role };
}

function full(b: StoredBooking): Booking {
  const d = load();
  const svc = d.services.find((s) => s.id === b.serviceId)!;
  const st = d.staff.find((s) => s.id === b.staffId)!;
  const cu = d.users.find((u) => u.id === b.customerId)!;
  return {
    ...b,
    price: b.price ?? svc.price,
    serviceName: svc.name,
    staffName: st.name,
    customerName: cu.fullName,
    customerEmail: cu.email,
    customerPhone: cu.phone,
  };
}

function summary(u: DemoUser): CustomerSummary {
  const mine = load().bookings.filter((b) => b.customerId === u.id);
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    createdAt: u.createdAt,
    bookingCount: mine.length,
    lastVisit: mine.reduce<string | null>((m, b) => (!m || b.startTime > m ? b.startTime : m), null),
    totalSpent: mine.filter((b) => b.status === "COMPLETED").reduce((s, b) => s + b.price, 0),
  };
}

function availableSlots(serviceId: number, staffId: number, date: string, excludeId?: number): Slot[] {
  const d = load();
  const svc = d.services.find((s) => s.id === serviceId && s.active) ?? fail(404, "Service not found");
  const st = d.staff.find((s) => s.id === staffId && s.active) ?? fail(404, "Staff member not found");
  const today = isoDate(new Date());
  if (date < today || date > addDays(today, 60)) return [];
  if (d.timeOff.some((t) => t.staffId === st.id && t.date === date)) return [];
  const wh = (d.hours[st.id] ?? []).find((h) => h.dayOfWeek === weekday(date));
  if (!wh) return [];
  const taken = d.bookings.filter((b) => b.staffId === st.id && b.status !== "CANCELLED" && b.id !== excludeId);
  const end = at(date, wh.endTime.slice(0, 5)).getTime();
  const now = Date.now();
  const slots: Slot[] = [];
  for (let t = at(date, wh.startTime.slice(0, 5)).getTime(); t + svc.durationMinutes * 60_000 <= end; t += SLOT_MINUTES * 60_000) {
    const e = t + svc.durationMinutes * 60_000;
    const clash = taken.some((b) => t < new Date(b.endTime).getTime() && new Date(b.startTime).getTime() < e);
    if (t > now && !clash) slots.push({ start: new Date(t).toISOString(), end: new Date(e).toISOString() });
  }
  return slots;
}

/** Shared by customer booking, admin booking and reschedule (mirrors BookingService.place). */
function place(target: StoredBooking | null, customerId: number, serviceId: number, staffId: number, start: string, notes: unknown) {
  const d = load();
  const free = availableSlots(serviceId, staffId, isoDate(new Date(start)), target?.id).some((s) => s.start === start);
  if (!free) fail(409, "That time is not available. Please choose another slot.");
  const svc = d.services.find((s) => s.id === serviceId)!;
  const fields = {
    startTime: start,
    endTime: new Date(new Date(start).getTime() + svc.durationMinutes * 60_000).toISOString(),
    serviceId,
    staffId,
    notes: (notes as string) || null,
  };
  if (target) {
    if (target.serviceId !== serviceId) target.price = svc.price;
    Object.assign(target, fields);
    return full(target);
  }
  const nb: StoredBooking = { id: d.nextId++, status: "CONFIRMED", customerId, price: svc.price, ...fields };
  d.bookings.push(nb);
  return full(nb);
}

function createCustomer(b: Record<string, unknown>): DemoUser {
  const d = load();
  const email = typeof b.email === "string" && b.email.trim() ? b.email.trim().toLowerCase() : null;
  if (!String(b.fullName ?? "").trim()) fail(400, "Validation failed: fullName must not be blank");
  if (email && d.users.some((u) => u.email === email)) fail(409, "A customer with this email already exists");
  const u: DemoUser = {
    id: d.nextId++, fullName: String(b.fullName).trim(), email, phone: (b.phone as string) || null,
    role: "CUSTOMER", password: Math.random().toString(36), createdAt: new Date().toISOString(),
  };
  d.users.push(u);
  return u;
}

// ---- the fake API ----

type Body = Record<string, unknown>;

export async function demoRequest(method: string, path: string, body: unknown, token: string | null): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120)); // feel like a network call
  const d = load();
  const url = new URL(path, "http://demo");
  const p = url.pathname;
  const q = url.searchParams;
  const b = (body ?? {}) as Body;
  let m: RegExpMatchArray | null;

  const result = ((): unknown => {
    // auth
    if (p === "/api/auth/login" && method === "POST") {
      const u = d.users.find((x) => x.email === String(b.email).trim().toLowerCase() && x.password === b.password);
      if (!u) fail(401, "Invalid email or password");
      return { token: `demo-${u.id}`, user: publicUser(u) };
    }
    if (p === "/api/auth/register" && method === "POST") {
      const email = String(b.email).trim().toLowerCase();
      if (d.users.some((x) => x.email === email)) fail(409, "An account with this email already exists");
      const u: DemoUser = { id: d.nextId++, fullName: String(b.fullName).trim(), email, phone: (b.phone as string) || null, role: "CUSTOMER", password: String(b.password), createdAt: new Date().toISOString() };
      d.users.push(u);
      return { token: `demo-${u.id}`, user: publicUser(u) };
    }
    if (p === "/api/auth/me") return publicUser(requireUser(token));

    // services
    if (p === "/api/services" && method === "GET") {
      const all = q.get("all") === "true" && caller(token)?.role === "ADMIN";
      return d.services.filter((s) => all || s.active).sort((a, b) => a.name.localeCompare(b.name));
    }
    if (p === "/api/services" && method === "POST") {
      requireAdmin(token);
      const s: Service = { id: d.nextId++, name: String(b.name), description: (b.description as string) ?? null, durationMinutes: Number(b.durationMinutes), price: Number(b.price), active: true };
      d.services.push(s);
      return s;
    }
    if ((m = p.match(/^\/api\/services\/(\d+)$/)) && method === "PUT") {
      requireAdmin(token);
      const s = d.services.find((x) => x.id === Number(m![1])) ?? fail(404, "Service not found");
      Object.assign(s, { name: b.name, description: b.description ?? null, durationMinutes: Number(b.durationMinutes), price: Number(b.price) });
      if (typeof b.active === "boolean") s.active = b.active;
      return s;
    }
    if ((m = p.match(/^\/api\/admin\/services\/(\d+)$/)) && method === "DELETE") {
      requireAdmin(token);
      const id = Number(m[1]);
      if (!d.services.some((x) => x.id === id)) fail(404, "Service not found");
      if (d.bookings.some((x) => x.serviceId === id)) fail(409, "This service has bookings, so it can't be deleted. Hide it instead.");
      d.services = d.services.filter((x) => x.id !== id);
      return undefined;
    }

    // staff
    if (p === "/api/staff" && method === "GET") {
      const all = q.get("all") === "true" && caller(token)?.role === "ADMIN";
      return d.staff.filter((s) => all || s.active).sort((a, b) => a.name.localeCompare(b.name));
    }
    if (p === "/api/staff" && method === "POST") {
      requireAdmin(token);
      const s: Staff = { id: d.nextId++, name: String(b.name), title: (b.title as string) || null, active: true };
      d.staff.push(s);
      d.hours[s.id] = [];
      return s;
    }
    if ((m = p.match(/^\/api\/staff\/(\d+)$/)) && method === "PUT") {
      requireAdmin(token);
      const s = d.staff.find((x) => x.id === Number(m![1])) ?? fail(404, "Staff member not found");
      Object.assign(s, { name: b.name, title: b.title ?? null });
      if (typeof b.active === "boolean") s.active = b.active;
      return s;
    }
    if ((m = p.match(/^\/api\/admin\/staff\/(\d+)$/)) && method === "DELETE") {
      requireAdmin(token);
      const id = Number(m[1]);
      if (!d.staff.some((x) => x.id === id)) fail(404, "Staff member not found");
      if (d.bookings.some((x) => x.staffId === id)) fail(409, "This person has bookings, so they can't be deleted. Pause their bookings instead.");
      d.staff = d.staff.filter((x) => x.id !== id);
      delete d.hours[id];
      d.timeOff = d.timeOff.filter((t) => t.staffId !== id);
      return undefined;
    }
    if ((m = p.match(/^\/api\/staff\/(\d+)\/hours$/))) {
      const id = Number(m[1]);
      if (method === "GET") return [...(d.hours[id] ?? [])].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
      requireAdmin(token);
      const days = (b.days as DayHours[]) ?? [];
      for (const day of days) if (day.endTime <= day.startTime) fail(400, `End time must be after start time (day ${day.dayOfWeek})`);
      d.hours[id] = days;
      return days;
    }
    if ((m = p.match(/^\/api\/admin\/staff\/(\d+)\/time-off(?:\/(\d+))?$/))) {
      requireAdmin(token);
      const staffId = Number(m[1]);
      if (method === "GET") {
        const from = addDays(isoDate(new Date()), -1);
        return d.timeOff.filter((t) => t.staffId === staffId && t.date >= from).sort((a, b) => a.date.localeCompare(b.date))
          .map(({ id, date, reason }) => ({ id, date, reason }));
      }
      if (method === "POST") {
        const date = String(b.date);
        if (date < addDays(isoDate(new Date()), -1)) fail(400, "Time off must be today or later");
        if (d.timeOff.some((t) => t.staffId === staffId && t.date === date)) fail(409, "That day is already marked as time off");
        const t = { id: d.nextId++, staffId, date, reason: (b.reason as string) || null };
        d.timeOff.push(t);
        return { id: t.id, date: t.date, reason: t.reason };
      }
      if (method === "DELETE" && m[2]) {
        d.timeOff = d.timeOff.filter((t) => !(t.id === Number(m![2]) && t.staffId === staffId));
        return undefined;
      }
    }

    // customers (admin)
    if (p === "/api/admin/customers" && method === "GET") {
      requireAdmin(token);
      const term = (q.get("q") ?? "").toLowerCase();
      return d.users
        .filter((u) => u.role === "CUSTOMER" && (!term || u.fullName.toLowerCase().includes(term)))
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .map(summary);
    }
    if (p === "/api/admin/customers" && method === "POST") {
      requireAdmin(token);
      return summary(createCustomer(b));
    }
    if ((m = p.match(/^\/api\/admin\/customers\/(\d+)$/))) {
      requireAdmin(token);
      const u = d.users.find((x) => x.id === Number(m![1]) && x.role === "CUSTOMER") ?? fail(404, "Customer not found");
      if (method === "GET") {
        return {
          customer: summary(u),
          bookings: d.bookings.filter((x) => x.customerId === u.id).map(full).sort((a, b) => b.startTime.localeCompare(a.startTime)),
        };
      }
      if (method === "PUT") {
        const email = typeof b.email === "string" && b.email.trim() ? b.email.trim().toLowerCase() : null;
        if (email && email !== u.email && d.users.some((x) => x.email === email)) fail(409, "A customer with this email already exists");
        Object.assign(u, { fullName: String(b.fullName).trim(), email, phone: (b.phone as string) || null });
        return summary(u);
      }
      if (method === "DELETE") {
        if (d.bookings.some((x) => x.customerId === u.id)) fail(409, "This customer has booking history, so they can't be deleted. Edit their details instead.");
        d.users = d.users.filter((x) => x.id !== u.id);
        return undefined;
      }
    }

    // availability and bookings
    if (p === "/api/availability") {
      const date = q.get("date")!;
      const exclude = caller(token)?.role === "ADMIN" ? Number(q.get("excludeBookingId")) || undefined : undefined;
      return { date, serviceId: Number(q.get("serviceId")), staffId: Number(q.get("staffId")), slots: availableSlots(Number(q.get("serviceId")), Number(q.get("staffId")), date, exclude) };
    }
    if (p === "/api/bookings" && method === "POST") {
      const u = requireUser(token);
      return place(null, u.id, Number(b.serviceId), Number(b.staffId), String(b.startTime), b.notes);
    }
    if (p === "/api/bookings/me") {
      const u = requireUser(token);
      return d.bookings.filter((x) => x.customerId === u.id).map(full).sort((a, b) => b.startTime.localeCompare(a.startTime));
    }
    if ((m = p.match(/^\/api\/bookings\/(\d+)\/cancel$/))) {
      const u = requireUser(token);
      const bk = d.bookings.find((x) => x.id === Number(m![1]));
      if (!bk || (u.role !== "ADMIN" && bk.customerId !== u.id)) fail(404, "Booking not found");
      if (bk.status !== "CONFIRMED") fail(400, "Only confirmed bookings can be cancelled");
      bk.status = "CANCELLED";
      return full(bk);
    }
    if (p === "/api/admin/bookings" && method === "GET") {
      requireAdmin(token);
      const from = at(q.get("from")!, "00:00").getTime();
      const to = at(addDays(q.get("to")!, 1), "00:00").getTime();
      return d.bookings
        .filter((x) => { const t = new Date(x.startTime).getTime(); return t >= from && t < to; })
        .map(full)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    if (p === "/api/admin/bookings" && method === "POST") {
      requireAdmin(token);
      let customerId = Number(b.customerId) || 0;
      if (!customerId) {
        if (!b.newCustomer) fail(400, "Choose a customer or enter a new customer's name");
        customerId = createCustomer(b.newCustomer as Body).id;
      } else if (!d.users.some((u) => u.id === customerId && u.role === "CUSTOMER")) {
        fail(404, "Customer not found");
      }
      return place(null, customerId, Number(b.serviceId), Number(b.staffId), String(b.startTime), b.notes);
    }
    if ((m = p.match(/^\/api\/admin\/bookings\/(\d+)$/))) {
      requireAdmin(token);
      const bk = d.bookings.find((x) => x.id === Number(m![1])) ?? fail(404, "Booking not found");
      if (method === "PUT") {
        if (bk.status !== "CONFIRMED") fail(400, "Only confirmed bookings can be changed");
        return place(bk, bk.customerId, Number(b.serviceId), Number(b.staffId), String(b.startTime), b.notes);
      }
      if (method === "DELETE") {
        d.bookings = d.bookings.filter((x) => x.id !== bk.id);
        return undefined;
      }
    }
    if ((m = p.match(/^\/api\/admin\/bookings\/(\d+)\/status$/))) {
      requireAdmin(token);
      const bk = d.bookings.find((x) => x.id === Number(m![1])) ?? fail(404, "Booking not found");
      if (bk.status === "CANCELLED" && b.status !== "CANCELLED") fail(400, "A cancelled booking cannot be re-opened. Create a new booking instead.");
      bk.status = b.status as BookingStatus;
      return full(bk);
    }
    if (p === "/api/health") return { status: "ok" };
    fail(404, "Not found");
  })();

  if (method !== "GET") save();
  // Return a copy, as a real API response would be.
  return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
}

export const DEMO_ACCOUNTS = {
  admin: { email: "admin@bookease.local", password: "admin12345" },
  customer: { email: "amaya@example.com", password: "password123" },
};
