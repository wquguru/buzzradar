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

export function sparkPath(values: number[], width: number, height: number, pad = 2): string {
  if (values.length === 0) return "";
  const series = values.length === 1 ? [values[0], values[0]] : values;
  const lo = Math.min(0, ...series);
  const hi = Math.max(...series);
  const range = hi - lo;
  const step = (width - pad * 2) / (series.length - 1);
  return series
    .map((v, i) => {
      const x = pad + i * step;
      const y = range === 0 ? height / 2 : height - pad - ((v - lo) / range) * (height - pad * 2);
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
