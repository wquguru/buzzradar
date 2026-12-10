"use client";

import { useEffect, useId, useRef, useState } from "react";
import { chartPoints, smoothPath } from "@/lib/geometry";
import { clock } from "@/lib/format";
import type { Snap } from "@/lib/types";

const PAD = { l: 4, r: 52, t: 16, b: 30 };

function dayTick(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${clock(ms)}`;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(v));
  return Math.ceil((v * 1.08) / step) * step;
}

export function HeatChart({ snaps, color, peakAt, height = 280 }: { snaps: Snap[]; color: string; peakAt: number; height?: number }) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const [W, setW] = useState(880);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  if (snaps.length === 0) return <p ref={box} className="py-16 text-center text-sm text-muted">还没有热度记录</p>;
  const fresh = snaps[snaps.length - 1].at - snaps[0].at < 20 * 60_000;
  if (fresh) {
    return (
      <div ref={box} className="flex flex-col items-center justify-center gap-2 text-center" style={{ minHeight: H * 0.6 }}>
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-pulse-dot rounded-full" style={{ background: color }} />
          <span className="relative inline-flex size-2.5 rounded-full" style={{ background: color }} />
        </span>
        <p className="text-sm font-medium text-ink">首轮发现 · 热度 {snaps[snaps.length - 1].heat.toFixed(1)}</p>
        <p className="text-xs text-muted">下一轮扫描后开始画走势</p>
      </div>
    );
  }
  const top = niceMax(Math.max(...snaps.map((s) => s.heat)));
  const pts = chartPoints([...snaps, { at: snaps[snaps.length - 1].at, heat: top }], W, H, PAD).slice(0, snaps.length);
  const line = smoothPath(pts);
  const base = H - PAD.b;
  const area = `${line} L${pts[pts.length - 1].x},${base} L${pts[0].x},${base} Z`;
  const last = pts[pts.length - 1];
  const shown = hover === null ? null : pts[hover];
  const ticks = W < 560 ? [pts[0], last] : [pts[0], pts[Math.floor(pts.length / 2)], last];
  const levels = [0, 0.25, 0.5, 0.75, 1];

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(pts[best].x - x)) best = i;
    });
    setHover(best);
  }

  return (
    <div ref={box} className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-none select-none" onPointerMove={move} onPointerLeave={() => setHover(null)} role="img" aria-label="话题热度走势">
        <defs>
          <linearGradient id={`fill-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ff2d87" stopOpacity="0.13" />
            <stop offset="100%" stopColor="#ff2d87" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`line-${id}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#ff5a1f" />
            <stop offset="55%" stopColor="#ff2d87" />
            <stop offset="100%" stopColor="#7b4dff" />
          </linearGradient>
        </defs>
        {levels.map((f) => {
          const y = base - (base - PAD.t) * f;
          return (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} className="stroke-line" strokeDasharray={f === 0 ? undefined : "2 5"} />
              <text x={W - PAD.r + 10} y={y + 4} className="fill-faint text-[12px] tabular">
                {Math.round(top * f)}
              </text>
            </g>
          );
        })}
        <path d={area} fill={`url(#fill-${id})`} />
        <path d={line} fill="none" stroke={`url(#line-${id})`} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={last.x} cy={last.y} r="10" fill="#7b4dff" opacity="0.16" className="animate-pulse" />
        <circle cx={last.x} cy={last.y} r="4.5" fill="#7b4dff" stroke="white" strokeWidth="2" />
        {ticks.map((p, i) => (
          <text key={i} x={p.x} y={H - 8} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} className="fill-muted text-[12px]">
            {dayTick(p.at)}
          </text>
        ))}
        {shown ? (
          <g>
            <line x1={shown.x} x2={shown.x} y1={PAD.t} y2={base} className="stroke-line-strong" />
            <circle cx={shown.x} cy={shown.y} r="5" className="fill-void" stroke="#ff2d87" strokeWidth="2.25" />
          </g>
        ) : null}
      </svg>
      {shown ? (
        <div className="pointer-events-none absolute top-0 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs shadow-lift" style={{ left: `${Math.min(Math.max((shown.x / W) * 100 - 6, 0), 82)}%` }}>
          <div className="text-muted">{dayTick(shown.at)}</div>
          <div className="font-semibold text-ink tabular">热度 {shown.heat.toFixed(1)}</div>
        </div>
      ) : null}
      {peakAt ? <span className="sr-only">峰值出现于 {clock(peakAt)}</span> : null}
    </div>
  );
}
