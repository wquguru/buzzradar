import { describe, expect, it } from "vitest";
import { draftFrom, emptyDraft, monthlyCost, toPayload, validateDraft } from "./radarForm";

describe("radar form", () => {
  it("validates required fields", () => {
    const d = emptyDraft();
    expect(validateDraft(d)).toMatch(/名字/);
    d.name = "独立开发";
    expect(validateDraft(d)).toMatch(/关心什么/);
    d.focus = "产品发布";
    expect(validateDraft(d)).toMatch(/搜索/);
    d.queries = [{ platform: "reddit", query: " SideProject " }];
    expect(validateDraft(d)).toBeNull();
  });

  it("builds a clean payload", () => {
    const p = toPayload({ ...emptyDraft(), name: " A ", focus: " f ", queries: [{ platform: "x", query: " q " }, { platform: "x", query: "  " }], exclude: "抽奖， giveaway,\n,spam" });
    expect(p.name).toBe("A");
    expect(p.queries).toEqual([{ platform: "x", query: "q" }]);
    expect(p.exclude).toEqual(["抽奖", "giveaway", "spam"]);
  });

  it("round-trips an existing radar", () => {
    const d = draftFrom({ id: "r", name: "R", focus: "f", color: "#ffffff", icon: "film", queries: [{ platform: "youtube", query: "ai" }], exclude: ["a", "b"], enabled: false, intervalMin: 60, createdAt: 1 });
    expect(d.exclude).toBe("a, b");
    expect(toPayload(d).exclude).toEqual(["a", "b"]);
    expect(d.enabled).toBe(false);
  });

  it("projects a monthly cost", () => {
    expect(monthlyCost(1000, 180)).toBe(240_000);
    expect(monthlyCost(1000, 5)).toBe(1_440_000);
  });
});
