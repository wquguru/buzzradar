import type { Metadata } from "next";
import clsx from "clsx";
import Link from "next/link";
import { PlatformChips } from "@/components/bits";
import { RadarIcon } from "@/components/Icons";
import { Unreachable } from "@/components/States";
import { getOverview, getTimeline } from "@/lib/api";
import { ago, clock, dayLabel, weekday } from "@/lib/format";
import type { Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "爆点记录" };

const ACTIVE_MS = 36 * 3600 * 1000;

function lasted(t: Topic): string {
  const h = Math.max(1, Math.round((t.lastSeen - t.firstSeen) / 3_600_000));
  return h < 48 ? `${h} 小时` : `${Math.round(h / 24)} 天`;
}

function dateOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ radar?: string }> }) {
  const sp = await searchParams;
  const radar = typeof sp.radar === "string" ? sp.radar : undefined;
  const [tl, overview] = await Promise.all([getTimeline(14, radar), getOverview()]);
  if (!tl || !overview) return <Unreachable />;
  const now = overview.now;
  const maxCount = Math.max(1, ...tl.days.map((d) => d.count));
  const groups = new Map<string, Topic[]>();
  for (const b of tl.bursts) {
    const key = dateOf(b.firstSeen);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  const total = tl.bursts.length;
  const still = tl.bursts.filter((b) => now - b.lastSeen < ACTIVE_MS).length;
  const longest = [...tl.bursts].sort((a, b) => b.lastSeen - b.firstSeen - (a.lastSeen - a.firstSeen))[0];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
      <header>
        <h1 className="display text-4xl font-semibold sm:text-5xl">爆点记录</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">过去 14 天每一次冒出来的话题：什么时候出现、热到多高、热了多久。</p>
      </header>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {[{ id: undefined as string | undefined, name: "全部关注面", color: "", icon: "" }, ...overview.radars].map((r) => (
            <Link
              key={r.id ?? "all"}
              href={r.id ? `/timeline?radar=${r.id}` : "/timeline"}
              className={clsx(
                "inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                radar === r.id ? "border-ink bg-ink text-white" : "border-line text-soft hover:border-line-strong",
              )}
            >
              {r.color ? <RadarIcon name={r.name} color={r.color} icon={r.icon} size="xs" /> : null}
              {r.name}
            </Link>
          ))}
        </div>
      </div>

      <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]" aria-label="每日爆点数">
        <div className="panel p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">每天冒出的话题</h2>
            <span className="text-xs text-muted">最近 14 天</span>
          </div>
          <div className="mt-5 flex h-36 items-end gap-1.5 sm:gap-2">
            {tl.days.map((d, i) => {
              const today = i === tl.days.length - 1;
              return (
                <a key={d.date} href={d.count ? `#d-${d.date}` : undefined} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" aria-label={`${d.date}：${d.count} 个话题`}>
                  <span className="text-[11px] font-medium text-soft tabular">{d.count || ""}</span>
                  <span
                    className={clsx("w-full rounded-md transition-opacity", d.count ? "group-hover:opacity-100" : "bg-line")}
                    style={
                      d.count
                        ? { height: `${12 + (d.count / maxCount) * 80}%`, opacity: today ? 1 : 0.35 + 0.5 * (d.count / maxCount), background: "linear-gradient(180deg, var(--color-brand-3), var(--color-brand-2) 55%, var(--color-brand-1))" }
                        : { height: "3px" }
                    }
                  />
                  <span className={clsx("text-[11px] tabular", today ? "font-medium text-accent" : "text-faint")}>
                    <span className="sm:hidden">{Number(d.date.slice(8))}</span>
                    <span className="hidden sm:inline">{dayLabel(d.date)}</span>
                  </span>
                </a>
              );
            })}
          </div>
        </div>
        <div className="panel grid grid-cols-3 gap-px overflow-hidden bg-line lg:grid-cols-1">
          <div className="bg-panel p-4">
            <div className="text-2xl font-semibold tabular">{total}</div>
            <div className="text-xs text-muted">个话题冒头</div>
          </div>
          <div className="bg-panel p-4">
            <div className="text-2xl font-semibold text-up tabular">{still}</div>
            <div className="text-xs text-muted">个还在热</div>
          </div>
          <div className="min-w-0 bg-panel p-4">
            <div className="text-2xl font-semibold tabular">{longest ? lasted(longest) : "—"}</div>
            <div className="truncate text-xs text-muted">最长：{longest?.title ?? "暂无"}</div>
          </div>
        </div>
      </section>

      <section className="panel mt-6 overflow-hidden">
        <div className="hidden grid-cols-[minmax(0,1fr)_120px_150px_90px_220px] gap-4 border-b border-line bg-subtle px-5 py-3 text-[13px] font-medium text-muted md:grid">
          <span>话题</span>
          <span>峰值热度</span>
          <span>出现</span>
          <span>持续</span>
          <span>平台</span>
        </div>
        {[...groups.entries()].map(([date, items]) => (
          <div key={date} id={`d-${date}`} className="scroll-mt-20">
            <div className="border-b border-line bg-subtle/60 px-5 py-2 text-[13px] font-semibold text-soft">
              {dayLabel(date)} 周{weekday(date)} <span className="ml-1 font-normal text-muted">· {items.length} 个话题</span>
            </div>
            <ol>
              {items.map((b) => {
                const live = now - b.lastSeen < ACTIVE_MS;
                return (
                  <li key={b.id} className="border-b border-line last:border-b-0">
                    <Link href={`/t/${b.id}`} className="block px-4 py-4 transition-colors active:bg-raised md:hidden">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[15px] font-medium leading-snug text-ink">{b.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted">
                            <RadarIcon name={b.radarName} color={b.radarColor} icon={b.radarIcon} size="xs" />
                            {b.radarName}
                            <span aria-hidden>·</span>
                            <span className="tabular">{clock(b.firstSeen)} 出现</span>
                            <span aria-hidden>·</span>
                            <span className="tabular">持续 {lasted(b)}</span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-xl font-semibold leading-6 text-ink tabular">{b.score}</div>
                          <div className="text-[11px] text-muted tabular">{b.posts} 帖</div>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <span className={clsx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium", live ? "bg-up-soft text-up" : "bg-raised text-muted")}>
                          {live ? "↗ 还在热" : `已冷却 · ${ago(b.lastSeen, now)}`}
                        </span>
                        <PlatformChips counts={b.platforms} />
                      </div>
                    </Link>
                    <Link href={`/t/${b.id}`} className="hidden gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-raised md:grid md:grid-cols-[minmax(0,1fr)_120px_150px_90px_220px] md:items-center">
                      <div className="min-w-0">
                        <div className="text-[16px] font-medium leading-snug text-ink">{b.title}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                          <RadarIcon name={b.radarName} color={b.radarColor} icon={b.radarIcon} size="xs" />
                          {b.radarName}
                        </div>
                      </div>
                      <div className="flex items-baseline gap-2 md:block">
                        <span className="text-lg font-semibold text-ink tabular">{b.score}</span>
                        <span className="text-xs text-muted md:block">{b.posts} 帖</span>
                      </div>
                      <div className="flex items-center gap-2 md:block">
                        <div className="text-[15px] text-ink tabular">{clock(b.firstSeen)}</div>
                        <span className={clsx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium", live ? "bg-up-soft text-up" : "bg-raised text-muted")}>
                          {live ? "↗ 还在热" : `已冷却 · ${ago(b.lastSeen, now)}`}
                        </span>
                      </div>
                      <div className="text-[15px] text-soft tabular">{lasted(b)}</div>
                      <PlatformChips counts={b.platforms} />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        {total === 0 ? <p className="p-10 text-center text-sm text-muted">14 天内还没有记录。扫描跑起来后，每一次冒头都会记在这里。</p> : null}
      </section>
    </div>
  );
}
