import { describe, expect, it } from "vitest";
import { growth, growthText, growthTone, handles, movers } from "./trend";
import type { Post, Topic } from "./types";

function post(id: string, author: string, platform: Post["platform"] = "x", community = ""): Post {
  return { id, platform, url: "", author, authorName: "", followers: 0, community, text: "", postedAt: 0, likes: 0, comments: 0, shares: 0, views: 0, score: 0 };
}

function topic(id: string, momentum: Topic["momentum"], spark: number[], score = 50, top: Post[] = []): Topic {
  return {
    id, radarId: "r", title: id, summary: "", angle: "", kind: "launch", heat: 1, peakHeat: 1, peakAt: 0, posts: 1, authors: 1, platforms: {}, zhPosts: 0, zhGap: false,
    firstSeen: 0, lastSeen: 0, updatedAt: 0, score, momentum, spark, top, radarName: "R", radarColor: "#2f7bff", radarIcon: "",
  };
}

describe("trend", () => {
  it("measures growth across the spark window", () => {
    expect(growth([])).toBeNull();
    expect(growth([4])).toBeNull();
    expect(growth([0, 4])).toBeNull();
    expect(growth([10, 12, 15])).toBe(50);
    expect(growth([10, 7])).toBe(-30);
  });

  it("formats and colors growth", () => {
    expect(growthText(null)).toBe("新");
    expect(growthText(0)).toBe("0%");
    expect(growthText(42)).toBe("+42%");
    expect(growthText(-8)).toBe("-8%");
    expect(growthTone(5)).toBe("text-up");
    expect(growthTone(-5)).toBe("text-down");
    expect(growthTone(null)).toBe("text-accent");
  });

  it("ranks movers: brand new first, then by growth", () => {
    const list = movers([topic("cool", "cooling", [9, 3]), topic("slow", "rising", [10, 12]), topic("fast", "rising", [10, 30]), topic("fresh", "new", [5])], 3);
    expect(list.map((t) => t.id)).toEqual(["fresh", "fast", "slow"]);
  });

  it("lists distinct voices, using subreddits for reddit", () => {
    const t = topic("t", "new", [], 1, [post("1", "alice"), post("2", "alice"), post("3", "bob", "reddit", "LocalLLaMA"), post("4", "carol")]);
    expect(handles(t, 2)).toEqual(["@alice", "r/LocalLLaMA"]);
  });
});
