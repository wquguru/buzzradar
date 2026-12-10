import { useId } from "react";

const rays: [number, number][] = [
  [88, 11],
  [68, 16],
  [47, 19],
  [27, 14],
  [8, 10],
];

const OX = 7.5;
const OY = 24.5;

function tip(angle: number, length: number) {
  const a = (angle * Math.PI) / 180;
  return { x: OX + length * Math.cos(a), y: OY - length * Math.sin(a) };
}

export function Logo({ className, plain }: { className?: string; plain?: boolean }) {
  const id = useId().replace(/:/g, "");
  const peak = tip(47, 19);
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id={`lg-${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ff5a1f" />
          <stop offset="0.55" stopColor="#ff2d87" />
          <stop offset="1" stopColor="#7b4dff" />
        </linearGradient>
      </defs>
      {plain ? null : <rect width="32" height="32" rx="9" className="fill-ink" />}
      <g stroke={`url(#lg-${id})`} strokeWidth="2.6" strokeLinecap="round">
        {rays.map(([a, l]) => {
          const p = tip(a, l);
          return <path key={a} d={`M${OX} ${OY} L${p.x.toFixed(2)} ${p.y.toFixed(2)}`} />;
        })}
      </g>
      <circle cx={peak.x.toFixed(2)} cy={peak.y.toFixed(2)} r="2.4" className={plain ? "fill-ink" : "fill-white"} />
    </svg>
  );
}
