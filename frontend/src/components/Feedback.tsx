"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Modal } from "./Modal";

type ToastKind = "success" | "error";
interface Toast { id: number; kind: ToastKind; text: string }
interface ConfirmOptions { title: string; message: string; confirmLabel: string; danger?: boolean }

interface FeedbackApi {
  toast: (text: string, kind?: ToastKind) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackApi | null>(null);

/**
 * Toasts (short "Saved" messages) and a styled confirm dialog.
 * confirm() returns a promise, so callers can write: if (!(await confirm({...}))) return;
 */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const confirm = useCallback((opts: ConfirmOptions) => {
    setPending(opts);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  function answer(ok: boolean) {
    resolver.current?.(ok);
    resolver.current = null;
    setPending(null);
  }

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      <Modal open={!!pending} onClose={() => answer(false)} title={pending?.title ?? ""}>
        <div className="flex gap-4">
          {pending?.danger && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle size={20} />
            </span>
          )}
          <p className="text-plum-700">{pending?.message}</p>
        </div>
        <div className="mt-7 flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => answer(false)}>Go back</button>
          <button
            className={pending?.danger ? "btn bg-red-600 text-white hover:bg-red-700" : "btn-dark"}
            onClick={() => answer(true)}
          >
            {pending?.confirmLabel}
          </button>
        </div>
      </Modal>

      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`anim-toast pointer-events-auto flex items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-xl ${
              t.kind === "success" ? "border-gold-500/40 bg-plum-900 text-white" : "border-red-200 bg-white text-red-800"
            }`}
          >
            {t.kind === "success" ? <CheckCircle2 size={18} className="mt-px shrink-0 text-gold-400" /> : <XCircle size={18} className="mt-px shrink-0" />}
            {t.text}
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback must be used inside <FeedbackProvider>");
  return ctx;
}
