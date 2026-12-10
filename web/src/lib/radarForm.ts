import { glyphFor } from "./glyphs";
import type { Platform, Query, Radar } from "./types";

export interface RadarDraft {
  id?: string;
  name: string;
  focus: string;
  color: string;
  icon: string;
  intervalMin: number;
  enabled: boolean;
  queries: Query[];
  exclude: string;
}

export const swatches = ["#2f7bff", "#ff2d87", "#8b5cff", "#ff5a1f", "#00b8c8", "#14a37f"];

export const intervals = [60, 120, 180, 360, 720, 1440];

export const queryHint: Record<Platform, string> = {
  x: "X 高级搜索语法，如 (Sora OR Veo) min_faves:300",
  tiktok: "关键词，如 ai video",
  reddit: "版块名，如 LocalLLaMA",
  youtube: "关键词，如 AI news",
};

export function emptyDraft(): RadarDraft {
  return { name: "", focus: "", color: swatches[3], icon: "", intervalMin: 180, enabled: true, queries: [{ platform: "x", query: "" }], exclude: "" };
}

export function draftFrom(r: Radar): RadarDraft {
  return { id: r.id, name: r.name, focus: r.focus, color: r.color, icon: r.icon, intervalMin: r.intervalMin, enabled: r.enabled, queries: r.queries.map((q) => ({ ...q })), exclude: r.exclude.join(", ") };
}

export function toPayload(d: RadarDraft) {
  return {
    name: d.name.trim(),
    focus: d.focus.trim(),
    color: d.color,
    icon: glyphFor(d.icon, `${d.name} ${d.focus}`),
    intervalMin: d.intervalMin,
    enabled: d.enabled,
    queries: d.queries.map((q) => ({ platform: q.platform, query: q.query.trim() })).filter((q) => q.query),
    exclude: d.exclude
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

export function validateDraft(d: RadarDraft): string | null {
  const p = toPayload(d);
  if (!p.name) return "给这个关注面起个名字";
  if (!p.focus) return "写一句你关心什么，模型靠它判断帖子相不相关";
  if (p.queries.length === 0) return "至少加一条搜索";
  return null;
}

export function monthlyCost(estPerScanMicro: number, intervalMin: number): number {
  return Math.round(estPerScanMicro * ((30 * 24 * 60) / Math.max(intervalMin, 30)));
}
