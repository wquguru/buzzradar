import type { Costs, EndpointStat, Platform } from "./types";

const names: Record<string, string> = {
  "/twitter.search": "高级搜索",
  "/free/tiktok/search": "视频搜索",
  "/tiktok.search_keyword": "关键词搜索",
  "/free/reddit/subreddit-posts": "版块热帖",
  "/reddit.subreddit_posts": "版块热帖",
  "/youtube.search": "视频搜索",
};

export function endpointName(endpoint: string): string {
  return names[endpoint] ?? endpoint.replace(/^\/(free\/)?/, "");
}

export function usdFine(micro: number): string {
  const v = micro / 1e6;
  if (v === 0) return "$0";
  if (v < 0.001) return `$${v.toFixed(5)}`;
  if (v < 0.1) return `$${v.toFixed(4)}`;
  return `$${v.toFixed(2)}`;
}

export interface PriceRow {
  platform: Platform;
  endpoint: string;
  free: boolean;
  role: "main" | "fallback";
  unitMicro: number;
  calls: number;
  okRate: number;
  avgMs: number;
  postsPerCall: number;
  costMicro: number;
}

function estUnit(platform: Platform, free: boolean): number {
  if (free) return 0;
  return platform === "x" ? 500 : 300;
}

const order: Platform[] = ["x", "tiktok", "reddit", "youtube"];

export function priceList(c: Costs): PriceRow[] {
  const rows = new Map<string, PriceRow>();
  const add = (platform: Platform, endpoint: string, free: boolean, role: PriceRow["role"]) => {
    if (rows.has(endpoint)) return;
    rows.set(endpoint, { platform, endpoint, free, role, unitMicro: estUnit(platform, free), calls: 0, okRate: 0, avgMs: 0, postsPerCall: 0, costMicro: 0 });
  };
  for (const p of c.plans) {
    for (const s of p.sources) {
      add(s.platform, s.endpoint, s.free, "main");
      if (s.fallback) add(s.platform, s.fallback, false, "fallback");
    }
  }
  const byEndpoint = new Map<string, EndpointStat[]>();
  for (const e of c.endpoints) byEndpoint.set(e.endpoint, [...(byEndpoint.get(e.endpoint) ?? []), e]);
  for (const [endpoint, stats] of byEndpoint) {
    const first = stats[0];
    add(first.platform, endpoint, first.free, stats.every((s) => s.fallbacks === s.calls) ? "fallback" : "main");
    const row = rows.get(endpoint)!;
    const calls = stats.reduce((n, s) => n + s.calls, 0);
    const ok = stats.reduce((n, s) => n + s.ok, 0);
    row.calls = calls;
    row.costMicro = stats.reduce((n, s) => n + s.costMicro, 0);
    row.okRate = calls ? ok / calls : 0;
    row.avgMs = calls ? Math.round(stats.reduce((n, s) => n + s.avgMs * s.calls, 0) / calls) : 0;
    row.postsPerCall = ok ? stats.reduce((n, s) => n + s.posts, 0) / ok : 0;
    if (!row.free && ok) row.unitMicro = Math.round(row.costMicro / calls);
  }
  return [...rows.values()].sort(
    (a, b) => order.indexOf(a.platform) - order.indexOf(b.platform) || (a.role === b.role ? 0 : a.role === "main" ? -1 : 1),
  );
}

export interface Split {
  free: number;
  paid: number;
  fallback: number;
  total: number;
  freeShare: number;
}

export function callSplit(endpoints: EndpointStat[]): Split {
  let free = 0;
  let paid = 0;
  let fallback = 0;
  for (const e of endpoints) {
    if (e.free) free += e.calls;
    else {
      fallback += e.fallbacks;
      paid += e.calls - e.fallbacks;
    }
  }
  const total = free + paid + fallback;
  return { free, paid, fallback, total, freeShare: total ? free / total : 0 };
}

export function per(micro: number, n: number): number {
  return n > 0 ? Math.round(micro / n) : 0;
}
