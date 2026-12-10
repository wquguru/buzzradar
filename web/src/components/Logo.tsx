import { useId } from "react";

const STEM = "M8.6 6.2V25.6";
const INNER = "M12.2 14.2A5.2 5.2 0 0 1 12.2 24.6";
const OUTER = "M17.08 10.22A10.4 10.4 0 0 1 17.08 28.58";

export function Logo({ className, plain }: { className?: string; plain?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id={`wave-${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ff5a1f" />
          <stop offset="0.5" stopColor="#ff2d87" />
          <stop offset="1" stopColor="#8b5cff" />
        </linearGradient>
        <linearGradient id={`tile-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1b24" />
          <stop offset="1" stopColor="#050507" />
        </linearGradient>
        <radialGradient id={`glow-${id}`} cx="0.38" cy="0.6" r="0.62">
          <stop offset="0" stopColor="#ff2d87" stopOpacity="0.42" />
          <stop offset="1" stopColor="#ff2d87" stopOpacity="0" />
        </radialGradient>
      </defs>
      {plain ? null : (
        <>
          <rect width="32" height="32" rx="9.5" fill={`url(#tile-${id})`} />
          <rect width="32" height="32" rx="9.5" fill={`url(#glow-${id})`} />
          <rect x="0.4" y="0.4" width="31.2" height="31.2" rx="9.1" fill="none" stroke="white" strokeOpacity="0.1" strokeWidth="0.8" />
        </>
      )}
      <path d={STEM} stroke={plain ? "currentColor" : "white"} strokeWidth="3.6" strokeLinecap="round" />
      <path d={INNER} fill="none" stroke={`url(#wave-${id})`} strokeWidth="3.4" strokeLinecap="round" />
      <path d={OUTER} fill="none" stroke={`url(#wave-${id})`} strokeWidth="3.4" strokeLinecap="round" opacity="0.7" />
      <circle cx="12.2" cy="19.4" r="2.2" fill={`url(#wave-${id})`} />
    </svg>
  );
}
