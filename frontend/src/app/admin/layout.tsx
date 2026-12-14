"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpenCheck, CalendarDays, Contact, ExternalLink, LayoutDashboard, LogOut, Scissors, Users } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/components/AuthProvider";
import { Logo } from "@/components/Logo";
import { Avatar } from "@/components/ui";
import { DemoBanner } from "@/components/DemoBanner";

const NAV = [
  { href: "/admin/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/admin/bookings", label: "Bookings", icon: BookOpenCheck },
  { href: "/admin/customers", label: "Customers", icon: Contact },
  { href: "/admin/services", label: "Services", icon: Scissors },
  { href: "/admin/staff", label: "Staff", icon: Users },
];

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <div className="sticky top-0 z-20 bg-plum-900 lg:static">
      <aside className="flex flex-col text-plum-200 lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6">
          <Logo light href="/admin/overview" />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-3 rounded px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active ? "bg-white/10 text-white" : "text-plum-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={18} className={active ? "text-mulberry-200" : ""} />
                {label}
              </Link>
            );
          })}
          <Link href="/" className="flex shrink-0 items-center gap-3 rounded px-3.5 py-2.5 text-sm font-medium text-plum-400 hover:bg-white/5 hover:text-white lg:hidden">
            <ExternalLink size={18} /> Website
          </Link>
        </nav>
        <div className="mt-auto hidden border-t border-white/10 p-4 lg:block">
          <Link href="/" className="mb-3 flex items-center gap-2 px-1 text-sm text-plum-400 hover:text-white">
            <ExternalLink size={15} /> View website
          </Link>
          <div className="flex items-center gap-3">
            {user && <Avatar name={user.fullName} size="sm" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
              <p className="truncate text-xs text-plum-400">{user?.email}</p>
            </div>
            <button
              onClick={() => { logout(); router.push("/"); }}
              className="rounded-sm p-2 text-plum-400 hover:bg-white/10 hover:text-white"
              aria-label="Log out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      </div>
      <main key={pathname} className="anim-fade-in min-w-0 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth role="ADMIN">
      <DemoBanner />
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}
