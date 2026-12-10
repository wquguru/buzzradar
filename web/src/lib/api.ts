import "server-only";
import type { Board, Costs, Overview, Scan, Timeline, TopicDetail } from "./types";

export function apiBase(): string {
  return (process.env.BUZZRADAR_API_URL ?? "http://127.0.0.1:8080").replace(/\/$/, "");
}

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${apiBase()}${path}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function getOverview() {
  return get<Overview>("/api/overview");
}

export function getBoard(params: { radar?: string; kind?: string }) {
  const q = new URLSearchParams();
  if (params.radar) q.set("radar", params.radar);
  if (params.kind) q.set("kind", params.kind);
  const s = q.toString();
  return get<Board>(`/api/board${s ? `?${s}` : ""}`);
}

export function getTopic(id: string) {
  return get<TopicDetail>(`/api/topics/${encodeURIComponent(id)}`);
}

export function getTimeline(days: number, radar?: string) {
  const q = new URLSearchParams({ days: String(days) });
  if (radar) q.set("radar", radar);
  return get<Timeline>(`/api/timeline?${q}`);
}

export async function getScans(limit: number) {
  const res = await get<{ scans: Scan[] }>(`/api/scans?limit=${limit}`);
  return res?.scans ?? null;
}

export function getCosts() {
  return get<Costs>("/api/costs");
}
