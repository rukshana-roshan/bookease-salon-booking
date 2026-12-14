"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Centered dialog with a dimmed backdrop. Esc or the backdrop closes it. */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Move focus into the dialog for keyboard users.
    panel.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="anim-fade-in absolute inset-0 bg-plum-950/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        className={`anim-scale-in relative max-h-[92vh] w-full overflow-y-auto rounded-t-md bg-white shadow-2xl sm:rounded-md ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-white px-6 py-5">
          <div>
            <h2 className="font-display text-2xl text-plum-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-plum-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-sm p-1.5 text-plum-400 hover:bg-mist hover:text-plum-900" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-6">{children}</div>
      </div>
    </div>
  );
}
