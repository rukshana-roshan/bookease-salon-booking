import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { BookingStatus } from "@/lib/types";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl text-plum-900 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-plum-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success"; children: React.ReactNode }) {
  const error = kind === "error";
  const Icon = error ? AlertCircle : CheckCircle2;
  return (
    <div
      role={error ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded px-4 py-3 text-sm ${
        error ? "bg-red-50 text-red-800" : "bg-jade-50 text-jade-600"
      }`}
    >
      <Icon size={18} className="mt-px shrink-0" />
      <div>{children}</div>
    </div>
  );
}

const STATUS: Record<BookingStatus, { label: string; className: string }> = {
  CONFIRMED: { label: "Confirmed", className: "bg-jade-50 text-jade-600" },
  COMPLETED: { label: "Completed", className: "bg-plum-900/5 text-plum-700" },
  CANCELLED: { label: "Cancelled", className: "bg-red-50 text-red-700" },
  NO_SHOW: { label: "No-show", className: "bg-amber-50 text-amber-600" },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {s.label}
    </span>
  );
}

export function EmptyState({ icon, title, children }: { icon?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-plum-200 bg-white/50 px-6 py-14 text-center">
      {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-mulberry-100 text-mulberry-600">{icon}</div>}
      <p className="font-semibold text-plum-900">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-sm text-plum-500">{children}</div>}
    </div>
  );
}

const AVATAR_TINTS = ["bg-mulberry-100 text-mulberry-700", "bg-jade-50 text-jade-600", "bg-plum-200 text-plum-800", "bg-amber-50 text-amber-600"];

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const tint = AVATAR_TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_TINTS.length];
  const dims = size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${tint} ${dims}`} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-plum-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-plum-200 border-t-mulberry-600" />
      {label}
    </div>
  );
}
