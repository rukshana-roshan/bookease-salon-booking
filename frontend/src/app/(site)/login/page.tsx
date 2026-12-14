"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Alert } from "@/components/ui";
import { AuthShell } from "@/components/AuthShell";
import { DEMO, errorMessage } from "@/lib/api";
import { DEMO_ACCOUNTS } from "@/lib/demoApi";
import { queryParams } from "@/lib/url";

/** Only allow redirects to our own pages, never to another site. */
function safeNext(defaultPath: string): string {
  const next = queryParams().get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : defaultPath;
}

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function signIn(e: string, p: string) {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(e, p);
      router.push(safeNext(user.role === "ADMIN" ? "/admin/overview" : "/book"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    signIn(email, password);
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to book and manage your appointments.">
      {DEMO && (
        <div className="mb-6 rounded-md border border-mulberry-200 bg-mulberry-50 p-4">
          <p className="text-sm font-semibold text-plum-900">Exploring the demo? Skip the form:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primary btn-sm" disabled={submitting}
              onClick={() => signIn(DEMO_ACCOUNTS.customer.email, DEMO_ACCOUNTS.customer.password)}>
              Log in as a customer
            </button>
            <button type="button" className="btn-dark btn-sm" disabled={submitting}
              onClick={() => signIn(DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password)}>
              Log in as the salon owner
            </button>
          </div>
        </div>
      )}
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <Alert>{error}</Alert>}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="input"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" required autoComplete="current-password" className="input"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="mt-6 text-sm text-plum-500">
        New here? <Link href="/register" onClick={(e) => {
          // Keep where they were heading (e.g. a booking in progress) when they switch to sign-up.
          const next = queryParams().get("next");
          if (next) {
            e.preventDefault();
            router.push(`/register?next=${encodeURIComponent(next)}`);
          }
        }} className="font-semibold text-mulberry-600 hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}
