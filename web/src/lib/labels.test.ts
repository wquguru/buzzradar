import { describe, expect, it } from "vitest";
import { kindLabel, kinds, momentumLabel, platformParts } from "./labels";

describe("labels", () => {
  it("covers every kind and momentum", () => {
    expect(kinds.every((k) => kindLabel[k])).toBe(true);
    expect(Object.keys(momentumLabel)).toEqual(["new", "rising", "steady", "cooling"]);
  });

  it("orders platform counts and drops empty ones", () => {
    expect(platformParts({ youtube: 2, x: 5, tiktok: 0 })).toEqual([
      { platform: "x", count: 5 },
      { platform: "youtube", count: 2 },
    ]);
  });
});
