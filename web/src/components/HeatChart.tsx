"use client";

import { useId, useState } from "react";
import { chartPoints, smoothPath } from "@/lib/geometry";
import { clock } from "@/lib/format";
import type { Snap } from "@/lib/types";

const W = 880;
const H = 260;
const PAD = { l: 8, r: 8, t: 24, b: 28 };

function dayTick(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${clock(ms)}`;
}

export function HeatChart({ snaps, color, peakAt }: { snaps: Snap[]; color: string; peakAt: number }) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const pts = chartPoints(snaps, W, H, PAD);
  if (pts.length === 0) return <p className="py-16 text-center text-sm text-muted">还没有热度记录</p>;
  const line = smoothPath(pts);
  const base = H - PAD.b;
  const area = `${line} L${pts[pts.length - 1].x},${base} L${pts[0].x},${base} Z`;
  const peak = pts.reduce((a, b) => (b.heat > a.heat ? b : a), pts[0]);
  const shown = hover === null ? null : pts[hover];
  const fresh = snaps[snaps.length - 1].at - snaps[0].at < 20 * 60_000;
  if (fresh) {
    return (
      <div className="flex flex-col items-center gap-3 py-14 text-center">
        <span className="relative flex size-3">
          <span className="absolute inline-flex size-full animate-ping rounded-full opacity-60" style={{ background: color }} />
          <span className="relative inline-flex size-3 rounded-full" style={{ background: color }} />
        </span>
        <p className="text-sm text-soft">首轮发现 · 热度 {snaps[snaps.length - 1].heat.toFixed(1)}</p>
        <p className="text-xs text-muted">下一轮扫描后开始画走势</p>
      </div>
    );
  }
  const ticks = pts.length > 2 ? [pts[0], pts[Math.floor(pts.length / 2)], pts[pts.length - 1]] : [pts[0], pts[pts.length - 1]];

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
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-none" onPointerMove={move} onPointerLeave={() => setHover(null)} role="img" aria-label="话题热度走势">
        <defs>
          <linearGradient id={`fill-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.38" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <filter id={`glow-${id}`} x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={PAD.l} x2={W - PAD.r} y1={PAD.t + (base - PAD.t) * f} y2={PAD.t + (base - PAD.t) * f} className="stroke-line" strokeDasharray="2 6" />
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={base} y2={base} className="stroke-line-strong" />
        <path d={area} fill={`url(#fill-${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.4" filter={`url(#glow-${id})`} strokeLinecap="round" />
        <g>
          <circle cx={peak.x} cy={peak.y} r="5" fill={color} />
          <text x={peak.x > W - 140 ? peak.x - 10 : Math.max(peak.x, 70)} y={Math.max(peak.y - 12, 14)} textAnchor={peak.x > W - 140 ? "end" : "middle"} className="fill-ink font-mono text-[12px]">
            峰值 {peak.heat.toFixed(1)}
            {peakAt ? ` · ${clock(peakAt)}` : ""}
          </text>
        </g>
        {ticks.map((p, i) => (
          <text key={i} x={p.x} y={H - 8} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} className="fill-muted font-mono text-[11px]">
            {dayTick(p.at)}
          </text>
        ))}
        {shown ? (
          <g>
            <line x1={shown.x} x2={shown.x} y1={PAD.t} y2={base} stroke={color} strokeOpacity="0.4" />
            <circle cx={shown.x} cy={shown.y} r="4.5" className="fill-void" stroke={color} strokeWidth="2" />
          </g>
        ) : null}
      </svg>
      {shown ? (
        <div className="panel pointer-events-none absolute top-2 px-3 py-2 font-mono text-xs" style={{ left: `${Math.min(Math.max((shown.x / W) * 100, 10), 80)}%` }}>
          <div className="text-muted">{dayTick(shown.at)}</div>
          <div className="text-ink">热度 {shown.heat.toFixed(1)}</div>
        </div>
      ) : null}
    </div>
  );
}
