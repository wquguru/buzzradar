import clsx from "clsx";
import { compact } from "@/lib/format";
import { geometryId, sparkPath } from "@/lib/geometry";
import { kindLabel, momentumGlyph, momentumLabel, momentumTone, platformLabel, platformParts } from "@/lib/labels";
import { growthText, growthTone } from "@/lib/trend";
import type { Kind, Momentum, Platform } from "@/lib/types";
import { PlatformIcon, RadarIcon } from "./Icons";

export { RadarIcon };

export function MomentumBadge({ momentum, className }: { momentum: Momentum; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium leading-4", momentumTone[momentum], className)}>
      <span aria-hidden className={clsx(momentum === "new" ? "text-[8px]" : "text-[11px]")}>
        {momentumGlyph[momentum]}
      </span>
      {momentumLabel[momentum]}
    </span>
  );
}

export function ZhGapBadge({ gap, className }: { gap: boolean; className?: string }) {
  if (!gap) return null;
  return (
    <span
      title="外网在升温，中文圈还没有达到门槛的帖子：可以抢发"
      className={clsx("inline-flex items-center rounded-md px-1.5 py-0.5 text-[12px] font-medium leading-4 text-accent bg-accent-soft ring-1 ring-accent/30", className)}
    >
      中文空白
    </span>
  );
}

export function KindTag({ kind }: { kind: Kind }) {
  return <span className="text-[13px] text-muted">{kindLabel[kind]}</span>;
}

export function RadarTag({ name, color, icon }: { name: string; color: string; icon?: string }) {
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-soft">
      <RadarIcon name={name} color={color} icon={icon} size="xs" />
      {name}
    </span>
  );
}

export function PlatformChips({ counts }: { counts: Partial<Record<Platform, number>> }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
      {platformParts(counts).map(({ platform, count }) => (
        <span key={platform} className="inline-flex items-center gap-1.5 tabular" title={platformLabel[platform]}>
          <PlatformIcon platform={platform} className="size-3.5" />
          {count}
        </span>
      ))}
    </span>
  );
}

export function Growth({ value, className }: { value: number | null; className?: string }) {
  return <span className={clsx("font-semibold tabular", growthTone(value), className)}>{growthText(value)}</span>;
}

export function Sparkline({ values, color, width = 120, height = 32, label, grid, fluid }: { values: number[]; color: string; width?: number; height?: number; label: string; grid?: boolean; fluid?: boolean }) {
  const d = sparkPath(values, width, height);
  const id = geometryId("spark", label);
  if (!d) return null;
  return (
    <svg width={fluid ? undefined : width} height={fluid ? undefined : height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={label} className={clsx("block overflow-visible", fluid && "h-auto w-full")}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.16" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {grid
        ? [0.2, 0.45, 0.7, 0.95].map((f) => <line key={f} x1="0" x2={width} y1={height * f} y2={height * f} className="stroke-line" strokeDasharray="3 4" />)
        : null}
      <path d={`${d} L${width - 2},${height} L2,${height} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function PostMetrics({ likes, shares, comments, views, platform }: { likes: number; shares: number; comments: number; views: number; platform: Platform }) {
  const parts: [string, number][] = [[platform === "reddit" ? "赞同" : "赞", likes]];
  if (comments > 0) parts.push(["评论", comments]);
  if (shares > 0) parts.push(["转发", shares]);
  if (views > 0) parts.push(["浏览", views]);
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular">
      {parts.map(([label, n]) => (
        <span key={label}>
          <span className="font-medium text-soft">{compact(n)}</span> {label}
        </span>
      ))}
    </span>
  );
}
