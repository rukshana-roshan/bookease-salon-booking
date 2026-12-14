export const TIMEZONE = process.env.NEXT_PUBLIC_TIMEZONE ?? "Asia/Colombo";
export const BUSINESS_NAME = process.env.NEXT_PUBLIC_BUSINESS_NAME ?? "BookEase";

const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" });
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIMEZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
// en-CA formats dates as YYYY-MM-DD, which is what the API and <input type="date"> expect.
const isoDateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE });

export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

export function formatPrice(amount: number) {
  return `Rs. ${Number(amount).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Today's date (YYYY-MM-DD) in the business time zone. */
export function todayIso(): string {
  return isoDateFmt.format(new Date());
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The business-time-zone date (YYYY-MM-DD) of an instant. */
export function dateOf(iso: string): string {
  return isoDateFmt.format(new Date(iso));
}

export function formatShortDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** The instant for a wall-clock time (minutes after midnight) on a date in the business time zone. */
export function zonedInstant(isoDate: string, minutes: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  // How far the zone is from UTC at that moment, measured by formatting the guess in the zone.
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asZone = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(guess - (asZone - guess)).toISOString();
}
