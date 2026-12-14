"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Alert } from "@/components/ui";
import { AuthShell } from "@/components/AuthShell";
import { useFeedback } from "@/components/Feedback";
import { ApiError, errorMessage } from "@/lib/api";
import { queryParams } from "@/lib/url";

type Field = "fullName" | "email" | "phone" | "password" | "confirm";

const PHONE = /^\+?[0-9 ]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 0 to 4: length, upper and lower case, a number, a symbol. */
function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return s;
}
const STRENGTH = [
  { label: "Too short", color: "bg-red-500" },
  { label: "Weak", color: "bg-red-500" },
  { label: "Fair", color: "bg-amber-500" },
  { label: "Good", color: "bg-gold-500" },
  { label: "Strong", color: "bg-jade-600" },
];

/** Only allow redirects to our own pages, never to another site. */
function safeNext(): string {
  const next = queryParams().get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/book";
}

function validate(form: Record<Field, string>): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {};
  if (!form.fullName.trim()) e.fullName = "Enter your name";
  if (!EMAIL.test(form.email.trim())) e.email = "Enter a valid email, like name@example.com";
  if (form.phone.trim() && !PHONE.test(form.phone.trim())) e.phone = "Use digits only, like +94 77 123 4567";
  if (form.password.length < 8) e.password = "Use at least 8 characters";
  if (form.confirm !== form.password) e.confirm = "Passwords don't match";
  return e;
}

function InputWithIcon({ id, label, icon, error, hint, children }: {
  id: string; label: React.ReactNode; icon: React.ReactNode; error?: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400">{icon}</span>
        {children}
      </div>
      {error ? (
        <p id={`${id}-error`} className="anim-fade-in mt-1.5 text-xs text-red-700">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-plum-400">{hint}</p>
      ) : null}
    </div>
  );
}

export default function RegisterPage() {
  const { register } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();
  const [form, setForm] = useState<Record<Field, string>>({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const errors = { ...validate(form), ...serverErrors };
  const shown = (f: Field) => (touched[f] ? errors[f] : undefined);
  const score = strength(form.password);

  const field = (f: Field) => ({
    id: f,
    value: form[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm({ ...form, [f]: e.target.value });
      setServerErrors((s) => ({ ...s, [f]: undefined }));
    },
    onBlur: () => setTouched((t) => ({ ...t, [f]: true })),
    "aria-invalid": !!shown(f),
    "aria-describedby": shown(f) ? `${f}-error` : undefined,
    className: `input pl-10 ${shown(f) ? "border-red-300 focus:border-red-400 focus:ring-red-100" : ""}`,
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setTouched({ fullName: true, email: true, phone: true, password: true, confirm: true });
    if (Object.keys(validate(form)).length) return;
    setSubmitting(true);
    try {
      const user = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
      });
      toast(`Welcome, ${user.fullName.split(" ")[0]}! Your account is ready.`);
      router.push(safeNext());
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setServerErrors({ email: "An account with this email already exists. Log in instead?" });
      } else if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setServerErrors(err.fieldErrors as Partial<Record<Field, string>>);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes a minute, and every booking after that is quicker."
      script="Join us"
      heading="Your chair, your stylist, your time."
      points={["Book any open time, day or night", "See and cancel appointments online", "Your stylist sees your notes before you arrive"]}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <InputWithIcon id="fullName" label="Full name" icon={<User size={16} />} error={shown("fullName")}>
          <input {...field("fullName")} autoComplete="name" placeholder="Amaya Fernando" maxLength={120} />
        </InputWithIcon>

        <div className="grid gap-5 sm:grid-cols-2">
          <InputWithIcon id="email" label="Email" icon={<Mail size={16} />} error={shown("email")}>
            <input {...field("email")} type="email" autoComplete="email" placeholder="you@example.com" />
          </InputWithIcon>
          <InputWithIcon id="phone" label={<>Phone <span className="font-normal text-plum-400">(optional)</span></>} icon={<Phone size={16} />}
            error={shown("phone")} hint="For a reminder call if needed">
            <input {...field("phone")} type="tel" autoComplete="tel" placeholder="+94 77 123 4567" />
          </InputWithIcon>
        </div>

        <div>
          <InputWithIcon id="password" label="Password" icon={<Lock size={16} />} error={shown("password")}>
            <input {...field("password")} type={showPassword ? "text" : "password"} autoComplete="new-password" maxLength={72} />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-plum-400 hover:text-plum-900"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </InputWithIcon>
          {form.password && (
            <div className="anim-fade-in mt-2.5">
              <div className="flex gap-1.5" aria-hidden>
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= score ? STRENGTH[score].color : "bg-line"}`} />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-plum-500">
                Password strength: <span className="font-semibold text-plum-800">{STRENGTH[score].label}</span>
                {score < 3 && ". Mix upper and lower case, numbers and a symbol."}
              </p>
            </div>
          )}
        </div>

        <InputWithIcon id="confirm" label="Confirm password" icon={<Lock size={16} />} error={shown("confirm")}>
          <input {...field("confirm")} type={showPassword ? "text" : "password"} autoComplete="new-password" maxLength={72} />
          {form.confirm && form.confirm === form.password && (
            <Check size={16} className="anim-scale-in absolute right-3 top-1/2 -translate-y-1/2 text-jade-600" aria-label="Passwords match" />
          )}
        </InputWithIcon>

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5">
          {submitting ? "Creating account…" : "Create account"}
        </button>
        <p className="text-center text-xs text-plum-400">We only use your details to manage your appointments.</p>
      </form>
      <p className="mt-6 text-sm text-plum-500">
        Already have an account? <Link href="/login" className="font-semibold text-mulberry-600 hover:underline">Log in</Link>
      </p>
    </AuthShell>
  );
}
