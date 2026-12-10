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
  zhPosts: number;
  firstSeen: number;
  lastSeen: number;
  updatedAt: number;
  score: number;
  momentum: Momentum;
  zhGap: boolean;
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

interface Call {
  id: number;
  scanId: number;
  radarId: string;
  at: number;
  platform: Platform;
  provider: string;
  endpoint: string;
  free: boolean;
  fallback: boolean;
  ok: boolean;
  posts: number;
  costMicro: number;
  ms: number;
}

export interface EndpointStat {
  platform: Platform;
  provider: string;
  endpoint: string;
  free: boolean;
  calls: number;
  ok: number;
  fallbacks: number;
  posts: number;
  costMicro: number;
  avgMs: number;
}

export interface DayCost {
  day: number;
  freeCalls: number;
  paidCalls: number;
  costMicro: number;
  llmCostMicro: number;
}

interface Spend {
  scans: number;
  calls: number;
  costMicro: number;
  llmTokens: number;
  llmCostMicro: number;
  topics: number;
  posts: number;
  firstCallAt: number;
}

interface PlanSource {
  platform: Platform;
  provider: string;
  endpoint: string;
  free: boolean;
  estMicro: number;
  fallback: string;
  query: string;
}

interface Plan {
  radarId: string;
  name: string;
  color: string;
  icon: string;
  everyMin: number;
  roundMicro: number;
  monthMicro: number;
  sources: PlanSource[];
}

export interface Costs {
  now: number;
  demo: boolean;
  monthStart: number;
  budgetMicro: number;
  llmModel: string;
  month: Spend;
  total: Spend;
  endpoints: EndpointStat[];
  days: DayCost[];
  radars: { radarId: string; calls: number; freeCalls: number; costMicro: number; posts: number }[];
  recent: Call[];
  plans: Plan[];
}
