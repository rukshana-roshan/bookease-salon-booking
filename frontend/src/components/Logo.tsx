import Link from "next/link";
import { BUSINESS_NAME } from "@/lib/format";

/** Wordmark: the business name in spaced serif capitals over a fine gold rule. */
export function Logo({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className="group inline-flex flex-col items-center leading-none" aria-label={`${BUSINESS_NAME} home`}>
      <span className={`font-display text-[22px] font-medium uppercase tracking-[0.22em] ${light ? "text-white" : "text-plum-900"}`}>
        {BUSINESS_NAME}
      </span>
      <span className="mt-1.5 flex w-full items-center gap-2 text-[9px] uppercase tracking-[0.35em] text-gold-500">
        <span className="h-px flex-1 bg-gold-500/60" />
        Hair studio
        <span className="h-px flex-1 bg-gold-500/60" />
      </span>
    </Link>
  );
}
