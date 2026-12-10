import type { Kind, Momentum, Platform } from "./types";

export const kindLabel: Record<Kind, string> = {
  launch: "发布",
  work: "作品",
  discussion: "讨论",
  industry: "行业",
  other: "其他",
};

export const kinds: Kind[] = ["launch", "work", "discussion", "industry", "other"];

export const momentumLabel: Record<Momentum, string> = {
  new: "新起",
  rising: "升温",
  steady: "平稳",
  cooling: "降温",
};

export const momentumGlyph: Record<Momentum, string> = {
  new: "✦",
  rising: "↑",
  steady: "→",
  cooling: "↓",
};

export const momentumTone: Record<Momentum, string> = {
  new: "text-mint border-mint/40 bg-mint/10",
  rising: "text-amber border-amber/40 bg-amber/10",
  steady: "text-soft border-line-strong bg-raised",
  cooling: "text-ice border-line bg-panel",
};

export const platformLabel: Record<Platform, string> = {
  x: "X",
  tiktok: "TikTok",
  reddit: "Reddit",
  youtube: "YouTube",
};

export const platforms: Platform[] = ["x", "tiktok", "reddit", "youtube"];

export const platformDot: Record<Platform, string> = {
  x: "bg-x",
  tiktok: "bg-tiktok",
  reddit: "bg-reddit",
  youtube: "bg-youtube",
};

export function platformParts(counts: Partial<Record<Platform, number>>): { platform: Platform; count: number }[] {
  return platforms.filter((p) => (counts[p] ?? 0) > 0).map((p) => ({ platform: p, count: counts[p] ?? 0 }));
}
