import { describe, expect, it } from "vitest";
import { callSplit, endpointName, per, priceList, usdFine } from "./costs";
import type { Costs, EndpointStat } from "./types";

const stat = (o: Partial<EndpointStat>): EndpointStat => ({
  platform: "x", provider: "anyapi", endpoint: "/twitter.search", free: false, calls: 0, ok: 0, fallbacks: 0, posts: 0, costMicro: 0, avgMs: 0, ...o,
});

const base: Costs = {
  now: 0, demo: false, monthStart: 0, budgetMicro: 3_000_000, llmModel: "m",
  month: { scans: 0, calls: 0, costMicro: 0, llmTokens: 0, llmCostMicro: 0, topics: 0, posts: 0, firstCallAt: 0 },
  total: { scans: 0, calls: 0, costMicro: 0, llmTokens: 0, llmCostMicro: 0, topics: 0, posts: 0, firstCallAt: 0 },
  endpoints: [], days: [], radars: [], recent: [],
  plans: [{ radarId: "r", name: "R", color: "#000000", icon: "", everyMin: 180, roundMicro: 500, monthMicro: 120000, sources: [
    { platform: "x", provider: "anyapi", endpoint: "/twitter.search", free: false, estMicro: 500, fallback: "", query: "q" },
    { platform: "reddit", provider: "sft", endpoint: "/free/reddit/subreddit-posts", free: true, estMicro: 0, fallback: "/reddit.subreddit_posts", query: "LocalLLaMA" },
  ] }],
};

describe("costs", () => {
  it("formats tiny dollar amounts without rounding them to zero", () => {
    expect(usdFine(0)).toBe("$0");
    expect(usdFine(340)).toBe("$0.00034");
    expect(usdFine(4200)).toBe("$0.0042");
    expect(usdFine(1_234_000)).toBe("$1.23");
  });

  it("names endpoints in plain words", () => {
    expect(endpointName("/twitter.search")).toBe("高级搜索");
    expect(endpointName("/free/new/thing")).toBe("new/thing");
  });

  it("lists planned endpoints, including fallbacks, before any calls exist", () => {
    const rows = priceList(base);
    expect(rows.map((r) => [r.endpoint, r.free, r.role, r.unitMicro])).toEqual([
      ["/twitter.search", false, "main", 500],
      ["/free/reddit/subreddit-posts", true, "main", 0],
      ["/reddit.subreddit_posts", false, "fallback", 300],
    ]);
  });

  it("fills in measured price, success rate and yield from the ledger", () => {
    const rows = priceList({ ...base, endpoints: [stat({ calls: 4, ok: 3, posts: 60, costMicro: 1800, avgMs: 2000 })] });
    const x = rows[0];
    expect(x.unitMicro).toBe(450);
    expect(x.okRate).toBe(0.75);
    expect(x.postsPerCall).toBe(20);
    expect(x.avgMs).toBe(2000);
  });

  it("splits calls into free, paid and fallback", () => {
    const s = callSplit([
      stat({ calls: 5 }),
      stat({ platform: "reddit", endpoint: "/free/reddit/subreddit-posts", free: true, calls: 12 }),
      stat({ platform: "reddit", endpoint: "/reddit.subreddit_posts", calls: 3, fallbacks: 3 }),
    ]);
    expect(s).toEqual({ free: 12, paid: 5, fallback: 3, total: 20, freeShare: 0.6 });
    expect(callSplit([]).freeShare).toBe(0);
  });

  it("divides safely", () => {
    expect(per(1000, 3)).toBe(333);
    expect(per(1000, 0)).toBe(0);
  });
});
