import { describe, expect, it } from "vitest";
import { glyphFor, glyphNames, glyphs } from "./glyphs";
import { platformBrand, platformPath } from "./platformIcons";

describe("glyphFor", () => {
  it("keeps a known icon", () => {
    expect(glyphFor("music", "AI 编程")).toBe("music");
  });

  it("guesses from the name when the icon is empty or unknown", () => {
    expect(glyphFor("", "模型与产品")).toBe("neuron");
    expect(glyphFor(undefined, "AI 编程与 Agent")).toBe("terminal");
    expect(glyphFor("nope", "AI 视频")).toBe("film");
    expect(glyphFor("", "AI 创作")).toBe("sparkles");
    expect(glyphFor("", "加密货币")).toBe("coin");
    expect(glyphFor("", "随便看看")).toBe("flame");
    expect(glyphFor("", "FDE 前线部署")).toBe("briefcase");
  });

  it("has a label and at least one stroke for every glyph", () => {
    expect(glyphNames.length).toBeGreaterThanOrEqual(12);
    for (const g of glyphNames) {
      expect(glyphs[g].label).toBeTruthy();
      expect(glyphs[g].strokes.length).toBeGreaterThan(0);
      for (const d of glyphs[g].strokes) expect(d).toMatch(/^[Mm]/);
    }
  });
});

describe("platform icons", () => {
  it("has a path and brand colour for each platform", () => {
    for (const p of ["x", "tiktok", "reddit", "youtube"] as const) {
      expect(platformPath[p]).toMatch(/^M/);
      expect(platformBrand[p]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
