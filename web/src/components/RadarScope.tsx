"use client";

import clsx from "clsx";
import Link from "next/link";
import { useMemo, useState } from "react";
import { layoutBlips, placeLabels, type Blip } from "@/lib/geometry";
import { momentumLabel } from "@/lib/labels";
import type { RadarStatus, Topic } from "@/lib/types";

const SIZE = 600;
const SWEEP_SECONDS = 6;
const C = SIZE / 2;
const OUTER = C - 18;

function sweepDelay(angle: number): string {
  const fromTop = ((angle * 180) / Math.PI + 90 + 360) % 360;
  return `${-(SWEEP_SECONDS - (fromTop / 360) * SWEEP_SECONDS)}s`;
}

function Ticks() {
  return (
    <g stroke="currentColor" className="text-line-strong">
      {Array.from({ length: 72 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        const long = i % 6 === 0;
        const r1 = OUTER + 4;
        const r2 = OUTER + (long ? 12 : 8);
        return <line key={i} x1={C + r1 * Math.cos(a)} y1={C + r1 * Math.sin(a)} x2={C + r2 * Math.cos(a)} y2={C + r2 * Math.sin(a)} strokeWidth={long ? 1.2 : 0.6} />;
      })}
    </g>
  );
}

function SectorLabels({ radars }: { radars: RadarStatus[] }) {
  const span = (Math.PI * 2) / Math.max(radars.length, 1);
  return (
    <g>
      {radars.map((r, i) => {
        const a0 = -Math.PI / 2 + i * span;
        const mid = a0 + span / 2;
        const lx = C + (OUTER - 16) * Math.cos(mid);
        const ly = C + (OUTER - 16) * Math.sin(mid);
        return (
          <g key={r.id}>
            <line x1={C} y1={C} x2={C + OUTER * Math.cos(a0)} y2={C + OUTER * Math.sin(a0)} stroke={r.color} strokeOpacity="0.18" strokeDasharray="2 6" />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill={r.color} fillOpacity="0.75" className="font-mono text-[13px] tracking-[0.15em]">
              {r.name}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function BlipMark({ blip, active, onFocus }: { blip: Blip; active: boolean; onFocus: (id: string | null) => void }) {
  const hot = blip.topic.momentum === "new" || blip.topic.momentum === "rising";
  return (
    <a
      href={`/t/${blip.id}`}
      aria-label={`${blip.topic.title}，热度 ${blip.topic.score}，${momentumLabel[blip.topic.momentum]}`}
      onMouseEnter={() => onFocus(blip.id)}
      onMouseLeave={() => onFocus(null)}
      onFocus={() => onFocus(blip.id)}
      onBlur={() => onFocus(null)}
      className="outline-none"
    >
      {hot ? <circle cx={blip.x} cy={blip.y} r={blip.r} fill="none" stroke={blip.color} strokeWidth="1.2" className="blip animate-ping-slow" /> : null}
      <circle cx={blip.x} cy={blip.y} r={blip.r + 10} fill="transparent" />
      <circle
        cx={blip.x}
        cy={blip.y}
        r={active ? blip.r + 2 : blip.r}
        fill={blip.color}
        className="blip animate-flash transition-[r] duration-200"
        style={{ animationDelay: sweepDelay(blip.angle), filter: `drop-shadow(0 0 ${active ? 10 : 6}px ${blip.color})` }}
      />
      {active ? <circle cx={blip.x} cy={blip.y} r={blip.r + 7} fill="none" stroke={blip.color} strokeOpacity="0.6" strokeDasharray="3 3" /> : null}
    </a>
  );
}

function BlipLabel({ blip }: { blip: Blip }) {
  const right = blip.x < C;
  const text = blip.topic.title.length > 14 ? `${blip.topic.title.slice(0, 14)}…` : blip.topic.title;
  return (
    <text
      x={blip.x + (right ? blip.r + 8 : -blip.r - 8)}
      y={blip.y + 4}
      textAnchor={right ? "start" : "end"}
      className="pointer-events-none hidden fill-soft text-[12px] sm:block"
      style={{ paintOrder: "stroke", stroke: "var(--color-void)", strokeWidth: 4 }}
    >
      {text}
    </text>
  );
}

export function RadarScope({ topics, radars }: { topics: Topic[]; radars: RadarStatus[] }) {
  const [focus, setFocus] = useState<string | null>(null);
  const blips = useMemo(() => layoutBlips(topics, radars.map((r) => r.id), SIZE), [topics, radars]);
  const labelled = useMemo(() => placeLabels(blips, new Set([...topics].sort((a, b) => b.score - a.score).slice(0, 7).map((t) => t.id)), C), [blips, topics]);
  const active = blips.find((b) => b.id === focus) ?? null;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[640px]">
      <div aria-hidden className="absolute inset-[3%] rounded-full bg-[radial-gradient(circle,var(--color-panel)_0%,var(--color-void)_72%)]" />
      <div aria-hidden className="sweep absolute inset-[3%] animate-sweep rounded-full" />
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="relative h-full w-full text-line" role="group" aria-label="热点雷达图：越靠近中心越热">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <circle key={f} cx={C} cy={C} r={OUTER * f} fill="none" stroke="currentColor" strokeWidth={f === 1 ? 1.4 : 0.8} strokeDasharray={f === 1 ? undefined : "1 5"} />
        ))}
        <line x1={C - OUTER} y1={C} x2={C + OUTER} y2={C} stroke="currentColor" strokeWidth="0.6" />
        <line x1={C} y1={C - OUTER} x2={C} y2={C + OUTER} stroke="currentColor" strokeWidth="0.6" />
        <Ticks />
        <SectorLabels radars={radars} />
        {[
          [0.25, "90"],
          [0.5, "60"],
          [0.75, "30"],
        ].map(([f, label]) => (
          <text key={label} x={C + 4} y={C - OUTER * Number(f) + 12} className="fill-faint font-mono text-[9px]">
            {label}
          </text>
        ))}
        <circle cx={C} cy={C} r="3" className="fill-mint" />
        {blips.map((b) => (
          <BlipMark key={b.id} blip={b} active={b.id === focus} onFocus={setFocus} />
        ))}
        {blips.filter((b) => labelled.has(b.id) && b.id !== focus).map((b) => (
          <BlipLabel key={`l-${b.id}`} blip={b} />
        ))}
      </svg>
      {active ? <BlipCard blip={active} /> : null}
    </div>
  );
}

function BlipCard({ blip }: { blip: Blip }) {
  const t = blip.topic;
  const left = (blip.x / SIZE) * 100;
  const top = (blip.y / SIZE) * 100;
  return (
    <div
      role="tooltip"
      className={clsx("panel pointer-events-none absolute z-10 w-64 p-3 text-left shadow-2xl", left > 55 ? "-translate-x-[105%]" : "translate-x-4", top > 60 ? "-translate-y-full" : "")}
      style={{ left: `${left}%`, top: `${top}%` }}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span style={{ color: blip.color }}>{t.radarName}</span>
        <span className="font-mono text-muted">
          热度 <span className="text-ink">{t.score}</span> · {momentumLabel[t.momentum]}
        </span>
      </div>
      <div className="mt-1.5 text-sm font-semibold leading-snug text-ink">{t.title}</div>
      <div className="mt-1 line-clamp-2 text-xs leading-relaxed text-soft">{t.summary}</div>
    </div>
  );
}

export function ScopeLegend({ radars }: { radars: RadarStatus[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-soft">
      {radars.map((r) => (
        <li key={r.id}>
          <Link href={`/?radar=${r.id}`} className="inline-flex items-center gap-2 hover:text-ink">
            <span aria-hidden className="size-2 rounded-full" style={{ background: r.color, boxShadow: `0 0 10px ${r.color}` }} />
            {r.name}
            <span className="font-mono text-muted tabular">{r.topics}</span>
          </Link>
        </li>
      ))}
      <li className="text-faint">越靠近中心越热 · 闪烁 = 新起或升温</li>
    </ul>
  );
}
