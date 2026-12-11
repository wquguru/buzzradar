import { describe, expect, it, vi } from "vitest";
import { clip } from "./ogCard";
import { fontFileUrl, glyphs } from "./ogFont";
import { baseFrom } from "./site";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

describe("clip", () => {
  it("keeps short text", () => expect(clip(" 你好 ", 5)).toBe("你好"));
  it("cuts by characters and adds an ellipsis", () => expect(clip("一二三四五六", 4)).toBe("一二三…"));
});

describe("glyphs", () => {
  it("dedupes characters and always carries digits", () => {
    const g = glyphs(["爆点爆点", "ab"]);
    expect(Array.from(g).filter((c) => c === "爆")).toHaveLength(1);
    expect(g).toContain("7");
  });
});

describe("fontFileUrl", () => {
  it("finds the truetype source", () => {
    const css = "@font-face { font-family: 'Noto Sans SC'; src: url(https://fonts.gstatic.com/l/font?kit=abc) format('truetype'); }";
    expect(fontFileUrl(css)).toBe("https://fonts.gstatic.com/l/font?kit=abc");
  });
  it("ignores woff2", () => expect(fontFileUrl("src: url(https://x/a.woff2) format('woff2');")).toBeNull());
});

describe("baseFrom", () => {
  it("uses the forwarded proto", () => expect(baseFrom("buzzradar.wqu.guru", "https").href).toBe("https://buzzradar.wqu.guru/"));
  it("defaults localhost to http", () => expect(baseFrom("localhost:3000", null).protocol).toBe("http:"));
  it("defaults public hosts to https", () => expect(baseFrom("example.com", null).protocol).toBe("https:"));
});
