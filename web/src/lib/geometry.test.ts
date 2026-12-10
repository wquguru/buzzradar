import { describe, expect, it } from "vitest";
import { chartPoints, geometryId, hash, smoothPath, sparkPath } from "./geometry";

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

describe("paths", () => {
  it("draws sparklines", () => {
    expect(sparkPath([], 100, 20)).toBe("");
    expect(sparkPath([5], 100, 20)).toBe("M2.0,2.0 L98.0,2.0");
    expect(sparkPath([0, 0], 100, 20)).toBe("M2.0,10.0 L98.0,10.0");
    const d = sparkPath([1, 2, 3], 100, 20);
    expect(d.split("L")).toHaveLength(3);
    expect(d).toContain("M2.0,12.7");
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
