import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandPalette, match, PaletteButton } from "./CommandPalette";
import { CountUp } from "./CountUp";
import { Logo } from "./Logo";
import { StreamHero } from "./StreamHero";
import { SiteFooter } from "./Shell";
import { PlatformIcon, PlatformSprite } from "./Icons";
import { monidUrl } from "@/lib/links";
import type { Topic } from "@/lib/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push }), usePathname: () => "/" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  push.mockReset();
});

const H = 3600 * 1000;

function topic(id: string, title: string, score: number): Topic {
  return {
    id, radarId: "r", title, summary: `${title} 摘要`, angle: "", kind: "launch", heat: score / 10, peakHeat: 0, peakAt: 0, posts: 3, authors: 2, platforms: {}, zhPosts: 0, zhGap: false,
    firstSeen: 90 * H, lastSeen: 100 * H, updatedAt: 100 * H, score, momentum: "rising", spark: [1, 2, 3], top: [], radarName: "AI 创作", radarColor: "#ff2d87", radarIcon: "",
  };
}

describe("match", () => {
  const items = [
    { id: "a", label: "Prism Video 2", hint: "AI 创作 · 一镜到底", href: "/t/a" },
    { id: "b", label: "Forge CLI", hint: "AI 编程", href: "/t/b" },
  ];
  it("matches every term against label and hint, case-insensitively", () => {
    expect(match(items, "")).toHaveLength(2);
    expect(match(items, "prism").map((i) => i.id)).toEqual(["a"]);
    expect(match(items, "ai 编程").map((i) => i.id)).toEqual(["b"]);
    expect(match(items, "prism 编程")).toEqual([]);
  });
});

describe("CommandPalette", () => {
  it("opens on ⌘K, searches topics and navigates on Enter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ topics: [topic("t1", "Lumen-4 开源", 90), topic("t2", "Prism Video 2", 80)] }))));
    render(<CommandPalette />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    const input = await screen.findByPlaceholderText("搜话题、关注面或页面…");
    await screen.findByText("Prism Video 2");
    fireEvent.change(input, { target: { value: "prism" } });
    expect(screen.queryByText("Lumen-4 开源")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/t/t2");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens from the button and closes on Escape", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    render(
      <>
        <PaletteButton />
        <CommandPalette />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /搜索话题/ }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.getByText("爆点记录")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Logo", () => {
  it("draws the b stem, two radar waves and the hot dot", () => {
    const { container } = render(<Logo />);
    expect(container.querySelectorAll("path")).toHaveLength(3);
    expect(container.querySelector("circle")).toBeTruthy();
    expect(container.querySelector("rect")).toBeTruthy();
    const plain = render(<Logo plain />).container;
    expect(plain.querySelector("rect")).toBeNull();
  });
});

describe("CountUp", () => {
  it("ends on the exact value", async () => {
    vi.useFakeTimers();
    render(<CountUp value={1234} ms={100} />);
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByText("1,234")).toBeTruthy();
    vi.useRealTimers();
  });
});

describe("StreamHero", () => {
  it("renders one linked ribbon per topic and reveals a card on hover", () => {
    render(<StreamHero topics={[topic("a", "热点甲", 100), topic("b", "热点乙", 60)]} now={100 * H} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href")).sort()).toEqual(["/t/a", "/t/b"]);
    fireEvent.mouseEnter(links.find((l) => l.getAttribute("href") === "/t/a")!.querySelector("path")!);
    expect(screen.getAllByText("热点甲").length).toBeGreaterThan(0);
    expect(screen.getByText(/点击查看/)).toBeTruthy();
  });

  it("renders nothing without topics", () => {
    const { container } = render(<StreamHero topics={[]} now={0} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("SiteFooter", () => {
  it("credits Monid with the referral link, marked sponsored", () => {
    render(<SiteFooter />);
    const a = screen.getByRole("link", { name: "Monid" });
    expect(a.getAttribute("href")).toBe(monidUrl);
    expect(a.getAttribute("rel")).toContain("sponsored");
    expect(monidUrl).toContain("fpr=wquguru-42ac53");
  });
});

describe("PlatformSprite", () => {
  it("defines each platform path once and icons reference it", () => {
    const { container } = render(
      <>
        <PlatformSprite />
        <PlatformIcon platform="x" />
        <PlatformIcon platform="x" />
      </>,
    );
    expect(container.querySelectorAll("symbol")).toHaveLength(4);
    expect(container.querySelectorAll("path")).toHaveLength(4);
    expect([...container.querySelectorAll("use")].map((u) => u.getAttribute("href"))).toEqual(["#pi-x", "#pi-x"]);
  });
});
