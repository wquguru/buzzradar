import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeatBar, MomentumBadge, PlatformChips, PostMetrics, Sparkline } from "./bits";
import { CopyButton } from "./CopyButton";
import { HeatChart } from "./HeatChart";
import { RadarScope } from "./RadarScope";
import { TopicRow } from "./TopicRow";
import type { RadarStatus, Topic } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/" }));

afterEach(cleanup);

const topic: Topic = {
  id: "t1", radarId: "r1", title: "Lumen-4 开源权重发布", summary: "大家在比本地跑分。", angle: "实测量化版速度", kind: "launch",
  heat: 40, peakHeat: 40, peakAt: 0, posts: 12, authors: 9, platforms: { x: 8, reddit: 4 }, firstSeen: 0, lastSeen: 0, updatedAt: 0,
  score: 100, momentum: "rising", spark: [1, 3, 6], radarName: "模型", radarColor: "#7cffb2",
  top: [{ id: "x:1", platform: "x", url: "https://x.com/a/status/1", author: "alice", authorName: "", followers: 0, community: "", text: "weights are out", postedAt: 0, likes: 12000, comments: 0, shares: 0, views: 0, score: 3 }],
};

const radar: RadarStatus = { id: "r1", name: "模型", focus: "", color: "#7cffb2", queries: [], exclude: [], enabled: true, intervalMin: 180, createdAt: 0, nextAt: 0, lastScan: null, busy: false, topics: 1, estCostMicro: 0 };

describe("bits", () => {
  it("renders momentum, platforms, metrics", () => {
    render(
      <div>
        <MomentumBadge momentum="new" />
        <PlatformChips counts={{ x: 3, tiktok: 0, youtube: 1 }} />
        <PostMetrics platform="reddit" likes={1500} shares={0} comments={20} views={0} />
        <HeatBar score={150} color="#7cffb2" />
      </div>,
    );
    expect(screen.getByText("新起")).toBeTruthy();
    expect(screen.getByText("X 3")).toBeTruthy();
    expect(screen.queryByText(/TikTok/)).toBeNull();
    expect(screen.getByText("1.5k")).toBeTruthy();
    expect(screen.getByText("▲")).toBeTruthy();
  });

  it("draws nothing for an empty sparkline", () => {
    const { container } = render(<Sparkline values={[]} color="#fff000" label="x" />);
    expect(container.querySelector("svg")).toBeNull();
    render(<Sparkline values={[1, 2]} color="#fff000" label="走势" />);
    expect(screen.getByRole("img", { name: "走势" })).toBeTruthy();
  });
});

describe("TopicRow", () => {
  it("shows the angle, score, lead post and links to the topic", () => {
    render(<ol><TopicRow topic={topic} rank={1} now={3_600_000} index={0} /></ol>);
    expect(screen.getByText("实测量化版速度")).toBeTruthy();
    expect(screen.getByText("100")).toBeTruthy();
    expect(screen.getByText("weights are out")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/t/t1");
    expect(screen.getByText("升温")).toBeTruthy();
  });
});

describe("RadarScope", () => {
  it("plots one link per topic and shows a card on hover", () => {
    render(<RadarScope topics={[topic, { ...topic, id: "t2", title: "第二个", score: 30 }]} radars={[radar]} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/t/t1", "/t/t2"]);
    fireEvent.mouseEnter(links[0]);
    expect(screen.getByRole("tooltip").textContent).toContain("Lumen-4");
    fireEvent.mouseLeave(links[0]);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("HeatChart", () => {
  it("marks the peak", () => {
    render(<HeatChart snaps={[{ at: 0, heat: 2, posts: 1 }, { at: 3_600_000, heat: 9, posts: 4 }, { at: 7_200_000, heat: 5, posts: 4 }]} color="#7cffb2" peakAt={0} />);
    expect(screen.getByText(/峰值 9\.0/)).toBeTruthy();
  });

  it("waits for a second scan before drawing", () => {
    render(<HeatChart snaps={[{ at: 0, heat: 4, posts: 1 }, { at: 60_000, heat: 4, posts: 1 }]} color="#7cffb2" peakAt={0} />);
    expect(screen.getByText("下一轮扫描后开始画走势")).toBeTruthy();
  });

  it("says when there is no history", () => {
    render(<HeatChart snaps={[]} color="#7cffb2" peakAt={0} />);
    expect(screen.getByText("还没有热度记录")).toBeTruthy();
  });
});

describe("CopyButton", () => {
  it("copies and confirms", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<CopyButton text="hello" />);
    fireEvent.click(screen.getByRole("button"));
    expect(writeText).toHaveBeenCalledWith("hello");
    expect(await screen.findByText("已复制 ✓")).toBeTruthy();
  });
});
