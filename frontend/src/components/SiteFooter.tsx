import Link from "next/link";
import { CalendarCheck, Clock, Gem, Sparkles } from "lucide-react";
import { BUSINESS_NAME } from "@/lib/format";

const PROMISES = [
  { icon: Gem, title: "Premium products", text: "Salon-grade colour and care" },
  { icon: Sparkles, title: "Expert stylists", text: "Trained, friendly, unhurried" },
  { icon: CalendarCheck, title: "Book any time", text: "Online, day or night" },
  { icon: Clock, title: "On-time service", text: "Your slot is kept for you" },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-plum-950 text-white">
      <div className="border-y border-white/10">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className={`flex items-center gap-4 px-5 py-7 ${i > 0 ? "lg:border-l lg:border-white/10" : ""}`}>
              <Icon size={26} strokeWidth={1.25} className="shrink-0 text-gold-500" />
              <div>
                <p className="caps text-white">{title}</p>
                <p className="mt-1 text-sm text-white/50">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-script text-4xl text-gold-400">{BUSINESS_NAME}</p>
          <p className="caps mt-1 text-white/40">Hair studio</p>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Link href="/book" className="caps text-white/70 hover:text-gold-400">Book now</Link>
          <Link href="/my-bookings" className="caps text-white/70 hover:text-gold-400">My appointments</Link>
          <Link href="/register" className="caps text-white/70 hover:text-gold-400">Create account</Link>
          <Link href="/login" className="caps text-white/70 hover:text-gold-400">Staff login</Link>
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-8 text-xs text-white/30">© {new Date().getFullYear()} {BUSINESS_NAME}</p>
    </footer>
  );
}
