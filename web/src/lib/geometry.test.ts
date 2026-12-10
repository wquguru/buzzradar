import { describe, expect, it } from "vitest";
import { chartPoints, geometryId, hash, layoutBlips, placeLabels, smoothPath, sparkPath } from "./geometry";
import type { Topic } from "./types";

function topic(id: string, radarId: string, score: number, posts = 5): Topic {
  return {
    id, radarId, score, posts, title: `话题 ${id}`, summary: "", angle: "", kind: "launch", heat: score, peakHeat: score, peakAt: 0,
    authors: posts, platforms: {}, firstSeen: 0, lastSeen: 0, updatedAt: 0, momentum: "new", spark: [], top: [], radarName: radarId, radarColor: "#7cffb2",
  };
}

describe("hash", () => {
  it("is deterministic and in range", () => {
    expect(hash("abc")).toBe(hash("abc"));
    expect(hash("abc")).not.toBe(hash("abd"));
    for (const s of ["", "a", "很长的中文字符串"]) {
      expect(hash(s)).toBeGreaterThanOrEqual(0);
      expect(hash(s)).toBeLessThanOrEqual(1);
    }
    expect(geometryId("spark", "x")).toMatch(/^spark-[0-9a-z]+$/);
  });
});

describe("layoutBlips", () => {
  const topics = [topic("a", "r1", 100, 20), topic("b", "r1", 50), topic("c", "r2", 10, 1)];
  const blips = layoutBlips(topics, ["r1", "r2"], 600);

  it("keeps every blip inside the scope", () => {
    for (const b of blips) {
      expect(Math.hypot(b.x - 300, b.y - 300)).toBeLessThan(300 - 18);
    }
  });

  it("puts hotter topics closer to the center", () => {
    const dist = (id: string) => {
      const b = blips.find((x) => x.id === id)!;
      return Math.hypot(b.x - 300, b.y - 300);
    };
    expect(dist("a")).toBeLessThan(dist("b"));
    expect(dist("b")).toBeLessThan(dist("c"));
  });

  it("sizes by posts and places each radar in its own sector", () => {
    const a = blips.find((b) => b.id === "a")!;
    const c = blips.find((b) => b.id === "c")!;
    expect(a.r).toBeGreaterThan(c.r);
    const sector = (angle: number) => Math.floor((((angle + Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / Math.PI);
    expect(sector(a.angle)).toBe(0);
    expect(sector(c.angle)).toBe(1);
  });

  it("skips labels that would collide", () => {
    const crowded = [topic("x", "r1", 90), topic("y", "r1", 89)];
    const placed = layoutBlips(crowded, ["r1"], 600).map((b, i) => ({ ...b, x: 200, y: 200 + i * 4 }));
    const kept = placeLabels(placed, new Set(["x", "y"]), 300);
    expect(kept.size).toBe(1);
    expect(kept.has("x")).toBe(true);
  });
});

describe("paths", () => {
  it("draws sparklines", () => {
    expect(sparkPath([], 100, 20)).toBe("");
    expect(sparkPath([5], 100, 20).startsWith("M")).toBe(true);
    const d = sparkPath([1, 2, 3], 100, 20);
    expect(d.split("L")).toHaveLength(3);
    expect(d).toContain("M2.0,18.0");
    expect(d).toContain("L98.0,2.0");
  });

  it("maps chart points and smooths them", () => {
    const pts = chartPoints([{ at: 0, heat: 0 }, { at: 10, heat: 5 }, { at: 20, heat: 10 }], 100, 50, { l: 0, r: 0, t: 0, b: 0 });
    expect(pts.map((p) => p.x)).toEqual([0, 50, 100]);
    expect(pts[2].y).toBe(0);
    expect(pts[0].y).toBe(50);
    expect(chartPoints([], 100, 50, { l: 0, r: 0, t: 0, b: 0 })).toEqual([]);
    expect(chartPoints([{ at: 3, heat: 4 }], 100, 50, { l: 0, r: 0, t: 0, b: 0 })[0].x).toBe(50);
    expect(smoothPath(pts)).toContain(" C");
    expect(smoothPath([])).toBe("");
    expect(smoothPath([{ x: 1, y: 2 }])).toBe("M1,2");
  });
});
