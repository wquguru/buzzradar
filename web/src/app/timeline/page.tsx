import type { Metadata } from "next";
import clsx from "clsx";
import Link from "next/link";
import { HeatBar, KindTag, PlatformChips, RadarTag } from "@/components/bits";
import { Unreachable } from "@/components/States";
import { getOverview, getTimeline } from "@/lib/api";
import { clock, dayLabel, weekday } from "@/lib/format";
import type { Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "爆点记录" };

const ACTIVE_MS = 36 * 3600 * 1000;

function lasted(t: Topic): string {
  const h = Math.max(1, Math.round((t.lastSeen - t.firstSeen) / 3_600_000));
  return h < 48 ? `热了 ${h} 小时` : `热了 ${Math.round(h / 24)} 天`;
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
  const maxPeak = Math.max(1, ...tl.days.map((d) => d.peak));
  const groups = new Map<string, Topic[]>();
  for (const b of tl.bursts) {
    const key = dateOf(b.firstSeen);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  const total = tl.bursts.length;
  const still = tl.bursts.filter((b) => now - b.lastSeen < ACTIVE_MS).length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
      <header className="animate-rise">
        <div className="font-mono text-[11px] tracking-[0.25em] text-mint">BURST LOG</div>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">爆点记录</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-soft">
          过去 14 天里每一次冒出来的话题：什么时候出现、热到多高、热了多久。用它复盘哪些事值得追，下次更早下手。
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/timeline" className={clsx("rounded-full border px-3 py-1 text-xs", !radar ? "border-mint/50 bg-mint/10 text-mint" : "border-line text-muted hover:text-soft")}>
            全部
          </Link>
          {overview.radars.map((r) => (
            <Link key={r.id} href={`/timeline?radar=${r.id}`} className={clsx("rounded-full border px-3 py-1 text-xs", radar === r.id ? "border-mint/50 bg-mint/10 text-mint" : "border-line text-muted hover:text-soft")}>
              {r.name}
            </Link>
          ))}
        </div>
      </header>

      <section className="panel mt-8 p-5 sm:p-6" aria-label="每日爆点数">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">14 天热度带</h2>
          <span className="font-mono text-xs text-muted">
            {total} 次爆点 · {still} 个还在热
          </span>
        </div>
        <div className="mt-6 flex h-40 items-end gap-1.5 sm:gap-2.5">
          {tl.days.map((d, i) => {
            const h = d.count === 0 ? 4 : 14 + 86 * (0.55 * (d.count / maxCount) + 0.45 * (d.peak / maxPeak));
            const today = i === tl.days.length - 1;
            return (
              <a key={d.date} href={d.count ? `#d-${d.date}` : undefined} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" aria-label={`${d.date}：${d.count} 次爆点`}>
                <span className="font-mono text-[10px] text-muted opacity-0 transition-opacity group-hover:opacity-100">{d.count}</span>
                <span
                  className={clsx("w-full rounded-t-md transition-all group-hover:brightness-125", d.count ? "bg-gradient-to-t from-mint/20 to-mint" : "bg-line")}
                  style={{ height: `${h}%`, opacity: d.count ? 0.45 + 0.55 * (d.peak / maxPeak) : 1, boxShadow: d.count ? "0 0 18px color-mix(in oklab, var(--color-mint) 30%, transparent)" : undefined }}
                />
                <span className={clsx("font-mono text-[10px]", today ? "text-mint" : "text-faint")}>
                  <span className="sm:hidden">{Number(d.date.slice(8))}</span>
                  <span className="hidden sm:inline">{dayLabel(d.date)}</span>
                </span>
                <span className="hidden font-mono text-[9px] text-faint sm:block">{weekday(d.date)}</span>
              </a>
            );
          })}
        </div>
      </section>

      <div className="mt-10 space-y-10">
        {[...groups.entries()].map(([date, items]) => (
          <section key={date} id={`d-${date}`} className="scroll-mt-20">
            <h2 className="flex items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold text-ink">{dayLabel(date)}</span>
              <span className="text-sm text-muted">周{weekday(date)} · {items.length} 次</span>
            </h2>
            <ol className="relative mt-4 space-y-3 border-l border-line pl-6">
              {items.map((b) => {
                const live = now - b.lastSeen < ACTIVE_MS;
                return (
                  <li key={b.id} className="relative">
                    <span aria-hidden className="absolute -left-[29px] top-5 size-2.5 rounded-full ring-4 ring-void" style={{ background: b.radarColor, boxShadow: live ? `0 0 12px ${b.radarColor}` : undefined }} />
                    <Link href={`/t/${b.id}`} className="group block rounded-xl border border-line bg-panel/60 p-4 transition-colors hover:border-line-strong hover:bg-raised/70">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        <span className="font-mono text-soft">{clock(b.firstSeen)}</span>
                        <RadarTag name={b.radarName} color={b.radarColor} />
                        <KindTag kind={b.kind} />
                        <span className={clsx("rounded-full px-2 py-0.5 font-medium", live ? "bg-mint/10 text-mint" : "bg-raised text-muted")}>{live ? "还在热" : "已冷却"}</span>
                        <span className="text-faint">{lasted(b)}</span>
                      </div>
                      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h3 className="text-base font-semibold leading-snug text-ink group-hover:text-mint">{b.title}</h3>
                        <div className="flex shrink-0 items-center gap-3 sm:w-56">
                          <span className="whitespace-nowrap font-mono text-[10px] text-muted">峰值</span>
                          <HeatBar score={b.score} color={b.radarColor} />
                          <span className="w-7 text-right font-mono text-sm text-ink tabular">{b.score}</span>
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm text-soft">{b.summary}</p>
                      <div className="mt-2.5">
                        <PlatformChips counts={b.platforms} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        {total === 0 ? <p className="panel p-8 text-center text-sm text-muted">14 天内还没有记录。扫描跑起来后，每一次爆点都会记在这里。</p> : null}
      </div>
    </div>
  );
}
