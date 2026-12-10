import type { Topic } from "./types";

export type StreamTopic = Pick<Topic, "id" | "title" | "heat" | "spark" | "firstSeen" | "posts" | "radarName" | "score">;

export function slimStream(topics: Topic[], n = 14): StreamTopic[] {
  return topics.slice(0, n).map(({ id, title, heat, spark, firstSeen, posts, radarName, score }) => ({ id, title, heat, spark, firstSeen, posts, radarName, score }));
}

export const streamPalette = ["#ff5a1f", "#ff2d87", "#8b5cff", "#2f7bff", "#00b8c8", "#ffb020", "#e0368f", "#5b4bff", "#ff7a45", "#14a37f", "#c04dff", "#ff4f6d"];

export interface Layer {
  topic: StreamTopic;
  color: string;
  upper: { x: number; y: number }[];
  lower: { x: number; y: number }[];
  path: string;
  peakX: number;
  peakY: number;
  value: number;
}

const HOUR = 3600 * 1000;
const MAX_WINDOW = 48 * HOUR;
const MIN_WINDOW = 2 * HOUR;

export function windowFor(topics: StreamTopic[], now: number): number {
  if (topics.length === 0) return MAX_WINDOW;
  const oldest = Math.min(...topics.map((t) => t.firstSeen));
  const span = (now - oldest) * 1.25;
  const hours = Math.ceil(Math.min(Math.max(span, MIN_WINDOW), MAX_WINDOW) / HOUR / 2) * 2;
  return hours * HOUR;
}

export function seriesAt(t: StreamTopic, times: number[], now: number, windowMs = MAX_WINDOW): number[] {
  const values = t.spark.length ? t.spark : [t.heat];
  const start = Math.max(t.firstSeen, now - windowMs);
  const span = Math.max(now - start, 1);
  const ramp = windowMs / 16;
  return times.map((at) => {
    if (at < start) {
      const lead = (start - at) / ramp;
      return lead < 1 ? values[0] * (1 - lead) * 0.35 : 0;
    }
    const pos = ((at - start) / span) * (values.length - 1);
    const i = Math.min(Math.floor(pos), values.length - 1);
    const j = Math.min(i + 1, values.length - 1);
    const f = pos - i;
    return Math.max(0, values[i] * (1 - f) + values[j] * f);
  });
}

function curve(points: { x: number; y: number }[], move: boolean): string {
  let d = "";
  const n = points.length;
  points.forEach((p, i) => {
    if (i === 0) {
      d += `${move ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      return;
    }
    const p0 = points[Math.max(i - 2, 0)];
    const p1 = points[i - 1];
    const p3 = points[Math.min(i + 1, n - 1)];
    const c1x = p1.x + (p.x - p0.x) / 6;
    const c1y = p1.y + (p.y - p0.y) / 6;
    const c2x = p.x - (p3.x - p1.x) / 6;
    const c2y = p.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  });
  return d;
}

export function smooth(values: number[]): number[] {
  return values.map((v, i) => {
    if (i === 0 || i === values.length - 1) return v;
    return 0.25 * values[i - 1] + 0.5 * v + 0.25 * values[i + 1];
  });
}

export function streamLayers(topics: StreamTopic[], now: number, width: number, height: number, samples = 48, windowMs = MAX_WINDOW): Layer[] {
  if (topics.length === 0) return [];
  const times = Array.from({ length: samples }, (_, i) => now - windowMs + (i / (samples - 1)) * windowMs);
  const ranked = [...topics].sort((a, b) => b.score - a.score);
  const order: StreamTopic[] = [];
  ranked.forEach((t, i) => (i % 2 === 0 ? order.push(t) : order.unshift(t)));
  const series = order.map((t) => smooth(smooth(seriesAt(t, times, now, windowMs))));
  const totals = times.map((_, k) => series.reduce((n, s) => n + s[k], 0));
  const peak = Math.max(...totals, 1e-9);
  const scale = (height * 0.92) / peak;
  const mid = height / 2;
  const xs = times.map((_, k) => (k / (samples - 1)) * width);
  const base = totals.map((tot) => mid - (tot * scale) / 2);
  const running = [...base];
  return order.map((t, li) => {
    const lower: { x: number; y: number }[] = [];
    const upper: { x: number; y: number }[] = [];
    let peakK = 0;
    series[li].forEach((v, k) => {
      const y0 = running[k];
      const y1 = y0 + v * scale;
      upper.push({ x: xs[k], y: y0 });
      lower.push({ x: xs[k], y: y1 });
      running[k] = y1;
      if (v > series[li][peakK]) peakK = k;
    });
    const path = `${curve(upper, true)} ${curve([...lower].reverse(), false)} Z`;
    return {
      topic: t,
      color: streamPalette[ranked.indexOf(t) % streamPalette.length],
      upper,
      lower,
      path,
      peakX: xs[peakK],
      peakY: (upper[peakK].y + lower[peakK].y) / 2,
      value: series[li][samples - 1],
    };
  });
}
