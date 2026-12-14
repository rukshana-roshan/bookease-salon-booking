import Image from "next/image";
import { PHOTOS } from "@/lib/photos";

/** Dark heading band used at the top of inner pages, matching the home page hero. */
export function PageBand({ script, title, children }: { script: string; title: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-plum-900 text-white">
      <Image src={PHOTOS.salon} alt="" fill sizes="100vw" className="object-cover opacity-30" />
      <div className="absolute inset-0 bg-gradient-to-r from-plum-900 via-plum-900/85 to-plum-900/40" />
      <div className="relative mx-auto max-w-6xl px-5 py-12 sm:py-16">
        <p className="anim-fade-up font-script text-3xl text-gold-400 sm:text-4xl">{script}</p>
        <h1 className="anim-fade-up font-display mt-1 text-4xl [animation-delay:120ms] sm:text-6xl">{title}</h1>
        <span className="anim-grow-x mt-5 block h-px w-14 bg-gold-500 [animation-delay:300ms]" />
        {children && <div className="anim-fade-up mt-5 max-w-xl text-white/70 [animation-delay:240ms]">{children}</div>}
      </div>
    </section>
  );
}
