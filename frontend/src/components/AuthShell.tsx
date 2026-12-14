import Image from "next/image";
import { PHOTOS } from "@/lib/photos";

export function AuthShell({
  title,
  subtitle,
  children,
  script = "Welcome",
  heading = "Less time on the phone. More time in the chair.",
  points,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  script?: string;
  heading?: string;
  points?: string[];
}) {
  return (
    <div className="grid lg:min-h-[calc(100vh-72px)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-plum-900 lg:block">
        <Image src={PHOTOS.styling} alt="A stylist blow-drying long dark hair into soft waves" fill sizes="50vw" className="object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-plum-950 via-plum-950/80 to-transparent p-12 pt-32 text-white">
          <p className="anim-fade-up font-script text-4xl text-gold-400">{script}</p>
          <p className="anim-fade-up font-display mt-1 max-w-sm text-4xl leading-tight [animation-delay:120ms]">{heading}</p>
          {points && (
            <ul className="mt-6 space-y-2.5">
              {points.map((p, i) => (
                <li key={p} className="anim-fade-up flex items-center gap-3 text-white/80" style={{ animationDelay: `${250 + i * 100}ms` }}>
                  <span className="h-px w-6 bg-gold-500" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="flex items-center justify-center bg-mist px-5 py-14">
        <div className="anim-fade-up w-full max-w-md">
          <h1 className="font-display text-5xl text-plum-900">{title}</h1>
          <span className="mt-4 block h-px w-12 bg-gold-500" />
          <p className="mb-8 mt-4 text-plum-500">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
