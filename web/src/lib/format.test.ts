import { describe, expect, it } from "vitest";
import { ago, clock, compact, dayLabel, percent, until, usd, weekday } from "./format";

const now = Date.UTC(2026, 11, 9, 12, 0, 0);

describe("format", () => {
  it("compacts counts", () => {
    expect(compact(0)).toBe("0");
    expect(compact(-5)).toBe("0");
    expect(compact(999)).toBe("999");
    expect(compact(1500)).toBe("1.5k");
    expect(compact(2000)).toBe("2k");
    expect(compact(12_345)).toBe("12k");
    expect(compact(3_400_000)).toBe("3.4M");
    expect(compact(2_000_000)).toBe("2M");
  });

  it("describes elapsed time", () => {
    expect(ago(now - 20_000, now)).toBe("刚刚");
    expect(ago(now - 5 * 60_000, now)).toBe("5 分钟前");
    expect(ago(now - 3 * 3_600_000, now)).toBe("3 小时前");
    expect(ago(now - 3 * 86_400_000, now)).toBe("3 天前");
    expect(ago(now + 60_000, now)).toBe("刚刚");
  });

  it("describes time until", () => {
    expect(until(now - 1, now)).toBe("即将开始");
    expect(until(now + 90_000, now)).toBe("2 分钟后");
    expect(until(now + 2 * 3_600_000, now)).toBe("2 小时后");
    expect(until(now + 150 * 60_000, now)).toBe("2 小时 30 分后");
  });

  it("formats money and percentages", () => {
    expect(usd(0)).toBe("$0");
    expect(usd(1400)).toBe("$0.0014");
    expect(usd(180_000)).toBe("$0.18");
    expect(percent(1, 4)).toBe(25);
    expect(percent(5, 0)).toBe(0);
    expect(percent(9, 4)).toBe(100);
  });

  it("formats dates", () => {
    expect(dayLabel("2026-12-09")).toBe("12/9");
    expect(weekday("2026-12-09")).toBe("三");
    expect(clock(new Date(2026, 0, 1, 7, 5).getTime())).toBe("07:05");
  });
});
