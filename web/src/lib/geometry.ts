import type { Topic } from "./types";

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

export interface Blip {
  id: string;
  x: number;
  y: number;
  r: number;
  angle: number;
  color: string;
  topic: Topic;
}

export function layoutBlips(topics: Topic[], radarIds: string[], size: number): Blip[] {
  const center = size / 2;
  const outer = size / 2 - 18;
  const sectors = Math.max(radarIds.length, 1);
  const span = (Math.PI * 2) / sectors;
  const maxPosts = Math.max(1, ...topics.map((t) => t.posts));
  const order = [...topics].sort((a, b) => b.score - a.score).map((t) => t.id);
  const last = Math.max(order.length - 1, 1);
  const slot = new Map<string, number>();
  const seen = new Map<number, number>();
  for (const id of order) {
    const t = topics.find((x) => x.id === id)!;
    const sector = Math.max(0, radarIds.indexOf(t.radarId));
    const k = seen.get(sector) ?? 0;
    seen.set(sector, k + 1);
    slot.set(id, (k * 0.618034 + 0.5 + 0.12 * hash(id)) % 1);
  }
  return topics.map((t) => {
    const sector = Math.max(0, radarIds.indexOf(t.radarId));
    const jitter = 0.1 + 0.8 * (slot.get(t.id) ?? 0.5);
    const angle = -Math.PI / 2 + sector * span + jitter * span;
    const heat = Math.min(100, Math.max(0, t.score)) / 100;
    const rank = order.indexOf(t.id) / last;
    const dist = outer * (0.16 + 0.7 * (0.45 * (1 - heat) + 0.55 * rank));
    const r = 3.5 + 6.5 * Math.sqrt(t.posts / maxPosts);
    return {
      id: t.id,
      x: center + dist * Math.cos(angle),
      y: center + dist * Math.sin(angle),
      r,
      angle,
      color: t.radarColor || "#7cffb2",
      topic: t,
    };
  });
}

export function sparkPath(values: number[], width: number, height: number, pad = 2): string {
  if (values.length === 0) return "";
  const series = values.length === 1 ? [values[0], values[0]] : values;
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const range = hi - lo || 1;
  const step = (width - pad * 2) / (series.length - 1);
  return series
    .map((v, i) => {
      const x = pad + i * step;
      const y = height - pad - ((v - lo) / range) * (height - pad * 2);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export interface ChartPoint {
  x: number;
  y: number;
  at: number;
  heat: number;
}

export function chartPoints(snaps: { at: number; heat: number }[], width: number, height: number, pad: { l: number; r: number; t: number; b: number }): ChartPoint[] {
  if (snaps.length === 0) return [];
  const t0 = snaps[0].at;
  const t1 = snaps[snaps.length - 1].at;
  const span = t1 - t0 || 1;
  const hi = Math.max(...snaps.map((s) => s.heat)) || 1;
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  return snaps.map((s) => ({
    x: pad.l + (snaps.length === 1 ? w / 2 : ((s.at - t0) / span) * w),
    y: pad.t + h - (s.heat / hi) * h,
    at: s.at,
    heat: s.heat,
  }));
}

export function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    const mx = (p.x + q.x) / 2;
    d += ` C${mx.toFixed(1)},${p.y.toFixed(1)} ${mx.toFixed(1)},${q.y.toFixed(1)} ${q.x.toFixed(1)},${q.y.toFixed(1)}`;
  }
  return d;
}

export function geometryId(prefix: string, seed: string): string {
  return `${prefix}-${Math.floor(hash(seed) * 1e9).toString(36)}`;
}

export function placeLabels(blips: Blip[], ids: Set<string>, center: number): Set<string> {
  const placed: { x0: number; x1: number; y: number }[] = [];
  const out = new Set<string>();
  for (const b of [...blips].sort((p, q) => q.topic.score - p.topic.score)) {
    if (!ids.has(b.id)) continue;
    const width = Math.min(b.topic.title.length, 15) * 12;
    const right = b.x < center;
    const x0 = right ? b.x : b.x - width;
    const x1 = right ? b.x + width : b.x;
    if (placed.some((p) => Math.abs(p.y - b.y) < 16 && x0 < p.x1 && p.x0 < x1)) continue;
    placed.push({ x0, x1, y: b.y });
    out.add(b.id);
  }
  return out;
}
