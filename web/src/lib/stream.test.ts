import { describe, expect, it } from "vitest";
import { seriesAt, smooth, streamLayers, streamPalette, windowFor } from "./stream";
import type { Topic } from "./types";

const H = 3600 * 1000;
const now = 100 * H;

function topic(id: string, score: number, spark: number[], firstSeen: number): Topic {
  return {
    id, radarId: "r", title: id, summary: "", angle: "", kind: "launch", heat: spark[spark.length - 1] ?? 0, peakHeat: 0, peakAt: 0, posts: 1, authors: 1,
    platforms: {}, zhPosts: 0, zhGap: false, firstSeen, lastSeen: now, updatedAt: now, score, momentum: "rising", spark, top: [], radarName: "R", radarColor: "#000000", radarIcon: "",
  };
}

describe("seriesAt", () => {
  it("is zero long before a topic appears and follows its spark after", () => {
    const t = topic("a", 50, [2, 4, 6], now - 10 * H);
    const v = seriesAt(t, [now - 40 * H, now - 10 * H, now - 5 * H, now], now);
    expect(v[0]).toBe(0);
    expect(v[1]).toBe(2);
    expect(v[2]).toBeCloseTo(4);
    expect(v[3]).toBe(6);
  });

  it("falls back to current heat when there is no spark", () => {
    const t = { ...topic("a", 50, [], now - H), heat: 7 };
    expect(seriesAt(t, [now], now)).toEqual([7]);
  });
});

describe("streamLayers", () => {
  const topics = [topic("hot", 100, [5, 10, 20], now - 30 * H), topic("mid", 60, [8, 8, 8], now - 40 * H), topic("new", 30, [3], now - 2 * H)];
  const layers = streamLayers(topics, now, 600, 200, 16);

  it("stacks every topic inside the box, centered", () => {
    expect(layers).toHaveLength(3);
    for (const l of layers) {
      for (const p of [...l.upper, ...l.lower]) {
        expect(p.y).toBeGreaterThanOrEqual(-0.01);
        expect(p.y).toBeLessThanOrEqual(200.01);
      }
      expect(l.path.startsWith("M")).toBe(true);
      expect(l.path.endsWith("Z")).toBe(true);
    }
    const last = layers.map((l) => l.lower[15].y - l.upper[15].y).reduce((a, b) => a + b, 0);
    const top = Math.min(...layers.map((l) => l.upper[15].y));
    expect(top + last / 2).toBeCloseTo(100, 0);
  });

  it("keeps the hottest stream in the middle and colors by rank", () => {
    expect(layers[1].topic.id).toBe("hot");
    expect(layers[1].color).toBe(streamPalette[0]);
    expect(layers.find((l) => l.topic.id === "new")!.value).toBe(3);
  });

  it("returns nothing without topics", () => {
    expect(streamLayers([], now, 600, 200)).toEqual([]);
  });
});

describe("smooth", () => {
  it("softens spikes but keeps the ends", () => {
    expect(smooth([0, 4, 0, 8])).toEqual([0, 2, 3, 8]);
  });
});

describe("windowFor", () => {
  it("fits young data, clamped between 2 and 48 hours", () => {
    expect(windowFor([], now)).toBe(48 * H);
    expect(windowFor([topic("a", 1, [1], now - H)], now)).toBe(2 * H);
    expect(windowFor([topic("a", 1, [1], now - 8 * H)], now)).toBe(9 * H);
    expect(windowFor([topic("a", 1, [1], now - 100 * H)], now)).toBe(48 * H);
  });
});
