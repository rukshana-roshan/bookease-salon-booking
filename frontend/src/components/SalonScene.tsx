/**
 * Hand-drawn salon interior (SVG): glowing arched mirrors, styling chairs, pendant lights.
 * Used instead of stock photos. Swap for real photos of your salon whenever you have them.
 */
import { useId } from "react";

type Variant = "room" | "hero" | "single";

const ARCH = (cx: number, top: number, w: number, bottom: number) => {
  const r = w / 2;
  return `M${cx - r},${bottom} V${top + r} A${r},${r} 0 0 1 ${cx + r},${top + r} V${bottom} Z`;
};

function Mirror({ cx, top, w, bottom, ids }: { cx: number; top: number; w: number; bottom: number; ids: Ids }) {
  const d = ARCH(cx, top, w, bottom);
  return (
    <g>
      {/* halo on the wall */}
      <ellipse cx={cx} cy={(top + bottom) / 2} rx={w * 0.95} ry={(bottom - top) * 0.62} fill={`url(#${ids.halo})`} />
      <path d={d} fill={`url(#${ids.glass})`} />
      {/* soft reflection streak */}
      <path d={ARCH(cx - w * 0.14, top + w * 0.12, w * 0.22, bottom - 14)} fill="#ffffff" opacity="0.05" />
      <path d={d} fill="none" stroke="#f7ddb0" strokeWidth={7} filter={`url(#${ids.blur})`} opacity="0.95" />
      <path d={d} fill="none" stroke="#fff4e0" strokeWidth={2.2} />
    </g>
  );
}

function Chair({ cx, base, s = 1 }: { cx: number; base: number; s?: number }) {
  const t = (x: number, y: number) => `${cx + x * s},${base + y * s}`;
  return (
    <g fill="#0a0807" stroke="#4a3d33" strokeWidth={1.4}>
      {/* backrest */}
      <path d={`M${t(-36, -150)} Q${t(-40, -190)} ${t(0, -192)} Q${t(40, -190)} ${t(36, -150)} L${t(32, -92)} L${t(-32, -92)} Z`} />
      {/* arms and seat */}
      <path d={`M${t(-54, -96)} Q${t(-58, -104)} ${t(-46, -104)} L${t(46, -104)} Q${t(58, -104)} ${t(54, -96)} L${t(50, -70)} L${t(-50, -70)} Z`} />
      <rect x={cx - 6 * s} y={base - 70 * s} width={12 * s} height={58 * s} />
      <ellipse cx={cx} cy={base - 8 * s} rx={40 * s} ry={7 * s} />
      {/* rim light from the mirror */}
      <path d={`M${t(-30, -176)} Q${t(0, -190)} ${t(30, -176)}`} fill="none" stroke="#c9a36a" strokeOpacity={0.55} strokeWidth={1.6} />
    </g>
  );
}

function Pendant({ x, drop, ids }: { x: number; drop: number; ids: Ids }) {
  return (
    <g>
      <line x1={x} y1={0} x2={x} y2={drop} stroke="#3b3029" strokeWidth={1.5} />
      <circle cx={x} cy={drop + 20} r={70} fill={`url(#${ids.lamp})`} />
      <path d={`M${x - 20},${drop + 18} Q${x},${drop - 6} ${x + 20},${drop + 18} Z`} fill="#1b1512" stroke="#c9a36a" strokeWidth={1.2} />
      <ellipse cx={x} cy={drop + 19} rx={9} ry={3} fill="#fff1d6" />
    </g>
  );
}

function Plant({ x, base, s = 1 }: { x: number; base: number; s?: number }) {
  const leaves = [
    [-70, -150, -10], [-40, -210, 0], [10, -230, 8], [55, -190, 12], [80, -130, 16], [-85, -90, -12], [40, -120, 6],
  ];
  return (
    <g>
      {leaves.map(([dx, dy, tilt], i) => (
        <path
          key={i}
          d={`M${x},${base - 50 * s} Q${x + (dx * s) / 2 + tilt},${base + (dy * s) / 2} ${x + dx * s},${base + dy * s} Q${x + (dx * s) / 3},${base + (dy * s) / 3 - 10} ${x},${base - 50 * s}`}
          fill="#1d2a20"
          stroke="#2f4434"
          strokeWidth={1}
        />
      ))}
      <path d={`M${x - 28 * s},${base - 52 * s} L${x + 28 * s},${base - 52 * s} L${x + 22 * s},${base} L${x - 22 * s},${base} Z`} fill="#0d0b0a" stroke="#4a3d33" />
    </g>
  );
}

function Bottles({ x, y }: { x: number; y: number }) {
  const b = [[0, 26], [12, 34], [26, 22], [38, 30]];
  return (
    <g>
      {b.map(([dx, h], i) => (
        <g key={i}>
          <rect x={x + dx} y={y - h} width={9} height={h} rx={2} fill={i % 2 ? "#2a1f19" : "#1a1412"} stroke="#5a4a3c" strokeWidth={0.8} />
          <rect x={x + dx + 2.5} y={y - h - 6} width={4} height={6} fill="#8a6f4c" />
        </g>
      ))}
    </g>
  );
}

interface Ids {
  wall: string;
  floor: string;
  glass: string;
  halo: string;
  lamp: string;
  blur: string;
  fade: string;
}

export function SalonScene({ variant = "room", className = "", label }: { variant?: Variant; className?: string; label?: string }) {
  const uid = useId().replace(/:/g, "");
  const ids: Ids = {
    wall: `w${uid}`, floor: `f${uid}`, glass: `g${uid}`, halo: `h${uid}`, lamp: `l${uid}`, blur: `b${uid}`, fade: `v${uid}`,
  };
  const W = variant === "room" ? 800 : 600;
  const H = variant === "room" ? 540 : 720;
  const floorY = H - 110;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={label ?? "Salon interior with glowing arched mirrors"}>
      <defs>
        <linearGradient id={ids.wall} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141110" />
          <stop offset="0.7" stopColor="#221c19" />
          <stop offset="1" stopColor="#2b231f" />
        </linearGradient>
        <linearGradient id={ids.floor} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2f28" />
          <stop offset="1" stopColor="#0f0c0b" />
        </linearGradient>
        <linearGradient id={ids.glass} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#3b322c" />
          <stop offset="0.55" stopColor="#5a4a3e" />
          <stop offset="1" stopColor="#2a221e" />
        </linearGradient>
        <radialGradient id={ids.halo}>
          <stop offset="0" stopColor="#f0c98a" stopOpacity="0.28" />
          <stop offset="1" stopColor="#f0c98a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={ids.lamp}>
          <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
        </radialGradient>
        <filter id={ids.blur} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <linearGradient id={ids.fade} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#151211" stopOpacity="1" />
          <stop offset="0.35" stopColor="#151211" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#${ids.wall})`} />
      <rect y={floorY} width={W} height={H - floorY} fill={`url(#${ids.floor})`} />
      <line x1={0} y1={floorY} x2={W} y2={floorY} stroke="#4a3d33" strokeWidth={1} />

      {variant === "room" && (
        <>
          <Pendant x={285} drop={60} ids={ids} />
          <Pendant x={515} drop={60} ids={ids} />
          {[170, 400, 630].map((cx) => (
            <g key={cx}>
              <Mirror cx={cx} top={120} w={124} bottom={floorY - 40} ids={ids} />
              <rect x={cx - 84} y={floorY - 40} width={168} height={9} fill="#0b0908" stroke="#4a3d33" strokeWidth={0.8} />
              <Bottles x={cx + 30} y={floorY - 40} />
              {/* glow reflected on the floor */}
              <ellipse cx={cx} cy={floorY + 30} rx={70} ry={10} fill="#f0c98a" opacity={0.08} />
              <Chair cx={cx - 6} base={floorY + 70} s={0.95} />
            </g>
          ))}
          <Plant x={40} base={floorY + 60} s={0.8} />
        </>
      )}

      {variant === "hero" && (
        <>
          <Pendant x={150} drop={140} ids={ids} />
          <Mirror cx={360} top={110} w={230} bottom={floorY - 50} ids={ids} />
          <rect x={210} y={floorY - 50} width={300} height={11} fill="#0b0908" stroke="#4a3d33" strokeWidth={0.8} />
          <Bottles x={420} y={floorY - 50} />
          <ellipse cx={360} cy={floorY + 36} rx={130} ry={14} fill="#f0c98a" opacity={0.08} />
          <Chair cx={345} base={floorY + 90} s={1.35} />
          <Plant x={560} base={floorY + 70} s={1.1} />
          <rect width={W} height={H} fill={`url(#${ids.fade})`} />
        </>
      )}

      {variant === "single" && (
        <>
          <Mirror cx={W / 2} top={90} w={250} bottom={floorY - 40} ids={ids} />
          <rect x={W / 2 - 160} y={floorY - 40} width={320} height={10} fill="#0b0908" stroke="#4a3d33" strokeWidth={0.8} />
          <Chair cx={W / 2} base={floorY + 86} s={1.3} />
        </>
      )}
    </svg>
  );
}
