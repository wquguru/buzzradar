import clsx from "clsx";
import { compact } from "@/lib/format";
import { geometryId, sparkPath } from "@/lib/geometry";
import { kindLabel, momentumGlyph, momentumLabel, momentumTone, platformDot, platformLabel, platformParts } from "@/lib/labels";
import type { Kind, Momentum, Platform } from "@/lib/types";

export function MomentumBadge({ momentum, className }: { momentum: Momentum; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4", momentumTone[momentum], className)}>
      <span aria-hidden className={clsx(momentum === "new" && "animate-blink")}>
        {momentumGlyph[momentum]}
      </span>
      {momentumLabel[momentum]}
    </span>
  );
}

export function KindTag({ kind }: { kind: Kind }) {
  return <span className="text-[11px] tracking-wide text-muted">{kindLabel[kind]}</span>;
}

export function RadarTag({ name, color }: { name: string; color: string }) {
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-soft">
      <span aria-hidden className="size-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
      {name}
    </span>
  );
}

export function PlatformChips({ counts, size = "sm" }: { counts: Partial<Record<Platform, number>>; size?: "sm" | "md" }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {platformParts(counts).map(({ platform, count }) => (
        <span
          key={platform}
          className={clsx(
            "inline-flex items-center gap-1.5 rounded-md border border-line bg-raised/70 font-mono text-soft tabular",
            size === "sm" ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1 text-xs",
          )}
        >
          <span aria-hidden className={clsx("size-1.5 rounded-full", platformDot[platform])} />
          {platformLabel[platform]} {count}
        </span>
      ))}
    </span>
  );
}

export function HeatBar({ score, color }: { score: number; color: string }) {
  const pct = Math.max(2, Math.min(100, score));
  return (
    <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-line">
      <span
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ width: `${pct}%`, background: `linear-gradient(90deg, color-mix(in oklab, ${color} 25%, transparent), ${color})`, boxShadow: `0 0 12px ${color}` }}
      />
    </span>
  );
}

export function Sparkline({ values, color, width = 120, height = 32, label }: { values: number[]; color: string; width?: number; height?: number; label: string }) {
  const d = sparkPath(values, width, height);
  const id = geometryId("spark", label);
  if (!d) return null;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${width - 2},${height} L2,${height} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Metric({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] tracking-wider text-muted">{label}</div>
      <div className={clsx("mt-1 font-mono text-2xl font-semibold tabular", accent ? "text-mint glow-text" : "text-ink")}>{value}</div>
      {hint ? <div className="mt-0.5 truncate text-[11px] text-faint">{hint}</div> : null}
    </div>
  );
}

export function PostMetrics({ likes, shares, comments, views, platform }: { likes: number; shares: number; comments: number; views: number; platform: Platform }) {
  const parts: [string, number][] = [[platform === "reddit" ? "▲" : "♥", likes]];
  if (shares > 0) parts.push(["⇄", shares]);
  if (comments > 0) parts.push(["✎", comments]);
  if (views > 0) parts.push(["◉", views]);
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-muted tabular">
      {parts.map(([glyph, n]) => (
        <span key={glyph}>
          <span aria-hidden className="mr-1 text-faint">
            {glyph}
          </span>
          {compact(n)}
        </span>
      ))}
    </span>
  );
}
