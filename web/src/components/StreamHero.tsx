"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { streamLayers, windowFor } from "@/lib/stream";
import type { Topic } from "@/lib/types";

const H = 300;

export function StreamHero({ topics, now }: { topics: Topic[]; now: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(1200);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shown = useMemo(() => topics.slice(0, 14), [topics]);
  const span = useMemo(() => windowFor(shown, now), [shown, now]);
  const hours = Math.round(span / 3600000);
  const layers = useMemo(() => streamLayers(shown, now, W, H, 48, span), [shown, now, W, span]);
  const labels = useMemo(
    () =>
      [...layers]
        .sort((a, b) => b.value - a.value)
        .slice(0, W < 640 ? 2 : 5)
        .map((l) => ({ l, y: (l.upper[l.upper.length - 1].y + l.lower[l.lower.length - 1].y) / 2 }))
        .sort((a, b) => a.y - b.y)
        .reduce<{ l: (typeof layers)[number]; y: number }[]>((out, cur) => {
          const prev = out[out.length - 1];
          out.push({ ...cur, y: prev ? Math.max(cur.y, prev.y + 26) : cur.y });
          return out;
        }, []),
    [layers, W],
  );
  const active = layers.find((l) => l.topic.id === hover) ?? null;
  if (layers.length === 0) return null;

  return (
    <div ref={box} className="relative" onMouseLeave={() => setHover(null)}>
      <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full animate-reveal overflow-visible" role="img" aria-label={`过去 ${hours} 小时各话题热度河流图`}>
        {layers.map((l) => (
          <Link key={l.topic.id} href={`/t/${l.topic.id}`} aria-label={l.topic.title}>
            <path
              d={l.path}
              fill={l.color}
              stroke="white"
              strokeWidth="1.2"
              onMouseEnter={() => setHover(l.topic.id)}
              className="cursor-pointer transition-opacity duration-300"
              style={{ opacity: hover && hover !== l.topic.id ? 0.18 : 0.92 }}
            />
          </Link>
        ))}
        <line x1={W - 1} x2={W - 1} y1={0} y2={H} className="stroke-ink" strokeOpacity="0.15" strokeDasharray="3 4" />
      </svg>
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-72 translate-x-[calc(100%+16px)] xl:block">
        {labels.map(({ l, y }) => (
          <div key={l.topic.id} className="absolute left-0 flex max-w-full -translate-y-1/2 items-center gap-2 text-[13px]" style={{ top: `${(y / H) * 100}%` }}>
            <span className="size-2 shrink-0 rounded-full" style={{ background: l.color }} />
            <span className="truncate font-medium text-ink">{l.topic.title}</span>
          </div>
        ))}
      </div>
      {active ? (
        <div
          className="pointer-events-none absolute z-10 w-72 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-xl border border-line bg-panel/95 p-3 shadow-lift backdrop-blur"
          style={{ left: `${Math.min(Math.max((active.peakX / W) * 100, 14), 86)}%`, top: `${(active.peakY / H) * 100}%` }}
        >
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="size-2 rounded-full" style={{ background: active.color }} />
            {active.topic.radarName}
          </div>
          <div className="mt-1 text-sm font-semibold leading-snug text-ink">{active.topic.title}</div>
          <div className="mt-1 text-xs text-muted tabular">
            热度 <span className="font-semibold text-ink">{active.topic.score}</span> · {active.topic.posts} 帖 · 点击查看
          </div>
        </div>
      ) : null}
      </div>
      <div className="mt-2 flex justify-between text-xs text-faint tabular">
        <span>{hours} 小时前</span>
        <span>{hours / 2} 小时前</span>
        <span className="font-medium text-ink">现在</span>
      </div>
    </div>
  );
}
