import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Growth, MomentumBadge, PlatformChips, PostMetrics, RadarIcon, Sparkline } from "./bits";
import { CopyButton } from "./CopyButton";
import { Featured } from "./Featured";
import { HeatChart } from "./HeatChart";
import { TopicCard } from "./TopicCard";
import type { Topic } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/" }));

afterEach(cleanup);

const topic: Topic = {
  id: "t1", radarId: "r1", title: "Lumen-4 开源权重发布", summary: "大家在比本地跑分。", angle: "实测量化版速度", kind: "launch",
  heat: 40, peakHeat: 40, peakAt: 0, posts: 12, authors: 9, platforms: { x: 8, reddit: 4 }, zhPosts: 0, firstSeen: 0, lastSeen: 0, updatedAt: 0,
  score: 100, momentum: "rising", zhGap: true, spark: [10, 15, 20], radarName: "模型与产品", radarColor: "#2f7bff", radarIcon: "",
  top: [{ id: "x:1", platform: "x", url: "https://x.com/a/status/1", author: "alice", authorName: "", followers: 0, community: "", text: "weights are out", postedAt: 0, likes: 12000, comments: 0, shares: 0, views: 0, score: 3 }],
};

const snaps = [
  { at: 0, heat: 2, posts: 1 },
  { at: 3_600_000, heat: 9, posts: 4 },
  { at: 7_200_000, heat: 5, posts: 4 },
];

describe("bits", () => {
  it("renders momentum, platforms, growth and metrics", () => {
    render(
      <div>
        <MomentumBadge momentum="new" />
        <PlatformChips counts={{ x: 3, tiktok: 0, youtube: 1 }} />
        <PostMetrics platform="reddit" likes={1500} shares={0} comments={20} views={0} />
        <Growth value={35} />
        <RadarIcon name="AI 创作" color="#ff2d87" />
      </div>,
    );
    expect(screen.getByText("新起")).toBeTruthy();
    expect(screen.getByRole("img", { name: "X" })).toBeTruthy();
    expect(screen.getByTitle("X").textContent).toBe("3");
    expect(screen.queryByText(/TikTok/)).toBeNull();
    expect(screen.getByText("1.5k")).toBeTruthy();
    expect(screen.getByText("赞同")).toBeTruthy();
    expect(screen.getByText("+35%").className).toContain("text-up");
    expect(document.querySelector("[data-glyph=\"sparkles\"] svg path")).toBeTruthy();
  });

  it("draws nothing for an empty sparkline", () => {
    const { container } = render(<Sparkline values={[]} color="#fff000" label="x" />);
    expect(container.querySelector("svg")).toBeNull();
    render(<Sparkline values={[1, 2]} color="#fff000" label="走势" grid fluid />);
    const svg = screen.getByRole("img", { name: "走势" });
    expect(svg.getAttribute("width")).toBeNull();
    expect(svg.querySelectorAll("line")).toHaveLength(4);
  });
});

describe("TopicCard", () => {
  it("shows heat, growth and links to the topic", () => {
    render(<ol><TopicCard topic={topic} rank={0} /></ol>);
    expect(screen.getByText("100")).toBeTruthy();
    expect(screen.getByText("+100%")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/t/t1");
    expect(screen.getByText("升温")).toBeTruthy();
    expect(screen.getByText("中文空白")).toBeTruthy();
  });

  it("hides the gap badge once Chinese posts exist", () => {
    render(<ol><TopicCard topic={{ ...topic, zhPosts: 2, zhGap: false }} rank={0} /></ol>);
    expect(screen.queryByText("中文空白")).toBeNull();
  });
});

describe("Featured", () => {
  it("leads with numbers, angle, evidence and chart", () => {
    render(<Featured detail={{ topic, posts: topic.top, snaps }} now={3_600_000} />);
    expect(screen.getByText("实测量化版速度")).toBeTruthy();
    expect(screen.getByText("weights are out")).toBeTruthy();
    expect(screen.getByText("12k 赞")).toBeTruthy();
    expect(screen.getAllByText("@alice").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("img", { name: "X" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("img", { name: "话题热度走势" })).toBeTruthy();
  });
});

describe("HeatChart", () => {
  it("draws a scaled axis and shows a tooltip on hover", () => {
    render(<HeatChart snaps={snaps} color="#2f7bff" peakAt={0} />);
    const svg = screen.getByRole("img", { name: "话题热度走势" });
    expect(screen.getByText("10")).toBeTruthy();
    svg.getBoundingClientRect = () => ({ left: 0, width: 880, top: 0, height: 280, right: 880, bottom: 280, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerMove(svg, { clientX: 440 });
    expect(screen.getByText("热度 9.0")).toBeTruthy();
  });

  it("waits for a second scan before drawing", () => {
    render(<HeatChart snaps={[{ at: 0, heat: 4, posts: 1 }, { at: 60_000, heat: 4, posts: 1 }]} color="#2f7bff" peakAt={0} />);
    expect(screen.getByText("下一轮扫描后开始画走势")).toBeTruthy();
  });

  it("says when there is no history", () => {
    render(<HeatChart snaps={[]} color="#2f7bff" peakAt={0} />);
    expect(screen.getByText("还没有热度记录")).toBeTruthy();
  });
});

describe("CopyButton", () => {
  it("copies and confirms", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<CopyButton text="hello" primary />);
    fireEvent.click(screen.getByRole("button"));
    expect(writeText).toHaveBeenCalledWith("hello");
    expect(await screen.findByText("已复制 ✓")).toBeTruthy();
  });
});
