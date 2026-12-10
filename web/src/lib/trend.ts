import type { Topic } from "./types";

export function growth(spark: number[]): number | null {
  if (spark.length < 2) return null;
  const first = spark[0];
  const last = spark[spark.length - 1];
  if (first <= 0) return null;
  return Math.round(((last - first) / first) * 100);
}

export function growthText(g: number | null): string {
  if (g === null) return "新";
  if (g === 0) return "0%";
  return `${g > 0 ? "+" : ""}${g}%`;
}

export function growthTone(g: number | null): string {
  if (g === null) return "text-accent";
  if (g > 0) return "text-up";
  if (g < 0) return "text-down";
  return "text-muted";
}

export function movers(topics: Topic[], n: number): Topic[] {
  return [...topics]
    .filter((t) => t.momentum === "new" || t.momentum === "rising")
    .sort((a, b) => (growth(b.spark) ?? 1000) - (growth(a.spark) ?? 1000) || b.score - a.score)
    .slice(0, n);
}

export function handles(t: Topic, n: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of t.top) {
    const h = p.platform === "reddit" && p.community ? `r/${p.community}` : `@${p.author}`;
    if (seen.has(h)) continue;
    seen.add(h);
    out.push(h);
    if (out.length === n) break;
  }
  return out;
}
