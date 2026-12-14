"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { Logo } from "./Logo";

export function SiteNav() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/", label: "Home" },
    { href: "/#services", label: "Services" },
    { href: "/#team", label: "Stylists" },
    ...(user?.role === "CUSTOMER" ? [{ href: "/my-bookings", label: "My appointments" }] : []),
  ];

  function signOut() {
    logout();
    setOpen(false);
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-plum-900/95 text-white backdrop-blur">
      <nav className="mx-auto flex h-[72px] max-w-6xl items-center gap-10 px-5">
        <Logo light />
        <div className="hidden items-center gap-7 lg:flex">
          {links.map((l) => {
            const active = l.href === pathname;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`caps relative py-2 transition-colors ${active ? "text-gold-400" : "text-white/80 hover:text-white"}`}
              >
                {l.label}
                {active && <span className="absolute inset-x-0 -bottom-0.5 h-px bg-gold-500" />}
              </Link>
            );
          })}
        </div>

        <div className="ml-auto hidden items-center gap-4 lg:flex">
          {loading ? null : user ? (
            <>
              {user.role === "ADMIN" && (
                <Link href="/admin/overview" className="caps inline-flex items-center gap-2 text-white/80 hover:text-white">
                  <LayoutDashboard size={15} /> Dashboard
                </Link>
              )}
              <span className="text-sm text-white/60">Hi, {user.fullName.split(" ")[0]}</span>
              <button onClick={signOut} className="text-white/60 hover:text-white" aria-label="Log out">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="caps text-white/80 hover:text-white">Log in</Link>
              <Link href="/register" className="caps text-gold-400 hover:text-gold-300">Sign up</Link>
            </>
          )}
          <Link href="/book" className="btn border border-gold-500 text-gold-300 hover:bg-gold-500 hover:text-plum-950">
            Book now
          </Link>
        </div>

        <button
          className="ml-auto p-2 text-white lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-white/10 px-5 pb-6 pt-2 lg:hidden">
          <div className="flex flex-col">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="caps py-3.5 text-white/85">
                {l.label}
              </Link>
            ))}
            {user?.role === "ADMIN" && (
              <Link href="/admin/overview" onClick={() => setOpen(false)} className="caps py-3.5 text-white/85">Dashboard</Link>
            )}
            {!loading && !user && (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="caps py-3.5 text-white/85">Log in</Link>
                <Link href="/register" onClick={() => setOpen(false)} className="caps py-3.5 text-gold-400">Create an account</Link>
              </>
            )}
            {user && <button onClick={signOut} className="caps py-3.5 text-left text-white/85">Log out</button>}
          </div>
          <Link href="/book" onClick={() => setOpen(false)} className="btn-primary mt-3 w-full">Book now</Link>
        </div>
      )}
    </header>
  );
}
