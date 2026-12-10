export type Platform = "x" | "tiktok" | "reddit" | "youtube";

export type Kind = "launch" | "work" | "discussion" | "industry" | "other";

export type Momentum = "new" | "rising" | "steady" | "cooling";

export interface Query {
  platform: Platform;
  query: string;
}

export interface Radar {
  id: string;
  name: string;
  focus: string;
  color: string;
  icon: string;
  queries: Query[];
  exclude: string[];
  enabled: boolean;
  intervalMin: number;
  createdAt: number;
}

export interface Scan {
  id: number;
  radarId: string;
  startedAt: number;
  finishedAt: number;
  calls: number;
  failed: number;
  posts: number;
  kept: number;
  topics: number;
  costMicro: number;
  platforms: Partial<Record<Platform, number>>;
  error: string;
}

export interface RadarStatus extends Radar {
  nextAt: number;
  lastScan: Scan | null;
  busy: boolean;
  topics: number;
  estCostMicro: number;
}

export interface Overview {
  now: number;
  ready: boolean;
  demo: boolean;
  adminEnabled: boolean;
  radars: RadarStatus[];
  totals: { topics: number; posts: number; scans: number };
  spendMonthMicro: number;
  budgetMicro: number;
}

export interface Post {
  id: string;
  platform: Platform;
  url: string;
  author: string;
  authorName: string;
  followers: number;
  community: string;
  text: string;
  postedAt: number;
  likes: number;
  comments: number;
  shares: number;
  views: number;
  score: number;
}

export interface Topic {
  id: string;
  radarId: string;
  title: string;
  summary: string;
  angle: string;
  kind: Kind;
  heat: number;
  peakHeat: number;
  peakAt: number;
  posts: number;
  authors: number;
  platforms: Partial<Record<Platform, number>>;
  firstSeen: number;
  lastSeen: number;
  updatedAt: number;
  score: number;
  momentum: Momentum;
  spark: number[];
  top: Post[];
  radarName: string;
  radarColor: string;
  radarIcon: string;
}

export interface Board {
  updatedAt: number;
  topics: Topic[];
  kinds: Record<string, number>;
  platforms: Partial<Record<Platform, number>>;
  lastScan: Scan | null;
}

export interface Snap {
  at: number;
  heat: number;
  posts: number;
}

export interface TopicDetail {
  topic: Topic;
  posts: Post[];
  snaps: Snap[];
}

interface TimelineDay {
  date: string;
  count: number;
  peak: number;
}

export interface Timeline {
  days: TimelineDay[];
  bursts: Topic[];
}
