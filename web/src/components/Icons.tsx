import clsx from "clsx";
import { glyphFor, glyphs } from "@/lib/glyphs";
import { platformBrand, platformPath } from "@/lib/platformIcons";
import { platformLabel } from "@/lib/labels";
import type { Platform } from "@/lib/types";

export function PlatformSprite() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      {(Object.keys(platformPath) as Platform[]).map((p) => (
        <symbol key={p} id={`pi-${p}`} viewBox="0 0 24 24">
          <path d={platformPath[p]} />
        </symbol>
      ))}
    </svg>
  );
}

export function PlatformIcon({ platform, className, mono }: { platform: Platform; className?: string; mono?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={platformLabel[platform]} className={clsx("shrink-0", className ?? "size-3.5")} style={{ fill: mono ? "currentColor" : platformBrand[platform] }}>
      <use href={`#pi-${platform}`} />
    </svg>
  );
}

export function GlyphSvg({ name, className, strokeWidth = 1.75 }: { name: string; className?: string; strokeWidth?: number }) {
  const g = glyphs[name] ?? glyphs.flame;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {g.strokes.map((d) => (
        <path key={d} d={d} />
      ))}
      {g.dots?.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

const tile = {
  xs: "size-4 rounded-[5px] [&>svg]:size-3",
  sm: "size-6 rounded-[7px] [&>svg]:size-4",
  md: "size-9 rounded-[10px] [&>svg]:size-5",
  lg: "size-11 rounded-[13px] [&>svg]:size-6 sm:size-14 sm:rounded-2xl sm:[&>svg]:size-8",
};

export function RadarIcon({ name, color, icon, size = "md", className }: { name: string; color: string; icon?: string; size?: keyof typeof tile; className?: string }) {
  const glyph = glyphFor(icon, name);
  return (
    <span
      aria-hidden
      data-glyph={glyph}
      className={clsx("relative inline-flex shrink-0 items-center justify-center overflow-hidden text-white", tile[size], className)}
      style={{
        background: `radial-gradient(120% 90% at 20% 0%, color-mix(in oklab, ${color} 55%, white) 0%, transparent 60%), linear-gradient(150deg, ${color} 10%, color-mix(in oklab, ${color} 72%, black) 100%)`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.35), inset 0 -1px 0 rgb(0 0 0 / 0.12), 0 4px 12px -4px color-mix(in oklab, ${color} 70%, transparent)`,
      }}
    >
      <GlyphSvg name={glyph} strokeWidth={size === "xs" ? 2.2 : size === "sm" ? 2 : 1.75} className="drop-shadow-xs" />
    </span>
  );
}

export function PlatformStack({ counts }: { counts: Partial<Record<Platform, number>> }) {
  const list = (Object.keys(counts) as Platform[]).filter((p) => (counts[p] ?? 0) > 0).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  return (
    <span className="flex shrink-0 -space-x-1.5">
      {list.map((p) => (
        <span key={p} className="grid size-6 place-items-center rounded-full bg-panel ring-2 ring-panel">
          <span className="grid size-6 place-items-center rounded-full bg-raised">
            <PlatformIcon platform={p} className="size-3" />
          </span>
        </span>
      ))}
    </span>
  );
}
