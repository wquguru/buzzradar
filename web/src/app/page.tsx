import clsx from "clsx";
import Link from "next/link";
import { Metric } from "@/components/bits";
import { AutoRefresh, LiveStatus } from "@/components/LiveStatus";
import { RadarScope, ScopeLegend } from "@/components/RadarScope";
import { EmptyBoard, Unreachable } from "@/components/States";
import { Ticker } from "@/components/Ticker";
import { TopicRow } from "@/components/TopicRow";
import { getBoard, getOverview } from "@/lib/api";
import { compact, usd } from "@/lib/format";
import { kindLabel, kinds, momentumLabel } from "@/lib/labels";
import type { Kind, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

function href(radar: string | undefined, kind: string | undefined) {
  const q = new URLSearchParams();
  if (radar) q.set("radar", radar);
  if (kind) q.set("kind", kind);
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

function Chip({ to, on, children }: { to: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={to}
      scroll={false}
      className={clsx(
        "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
        on ? "border-mint/50 bg-mint/10 text-mint" : "border-line text-muted hover:border-line-strong hover:text-soft",
      )}
    >
      {children}
    </Link>
  );
}

function Movers({ topics }: { topics: Topic[] }) {
  const movers = topics.filter((t) => t.momentum === "rising" || t.momentum === "new").slice(0, 5);
  if (movers.length === 0) return null;
  return (
    <section className="panel p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <span className="text-amber">↑</span> 正在冒头
      </h2>
      <ol className="mt-3 space-y-3">
        {movers.map((t) => (
          <li key={t.id}>
            <Link href={`/t/${t.id}`} className="group flex items-start gap-3">
              <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: t.radarColor, boxShadow: `0 0 8px ${t.radarColor}` }} />
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm leading-snug text-soft group-hover:text-ink">{t.title}</span>
                <span className="mt-0.5 block font-mono text-[11px] text-faint">
                  {momentumLabel[t.momentum]} · 热度 {t.score}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Method() {
  return (
    <section className="panel p-5 text-[13px] leading-relaxed text-soft">
      <h2 className="text-sm font-semibold text-ink">怎么算的</h2>
      <p className="mt-2">每个关注面按自己的节奏去 X、TikTok、Reddit、YouTube 搜一轮，只留近 3 天、互动过门槛的帖子。</p>
      <p className="mt-2">模型把讲同一件事的帖子归成话题，并沿用上一轮的话题，所以能看到一件事从冒头到降温。</p>
      <p className="mt-2">
        <span className="text-ink">热度</span>由互动算出：各平台换到同一量级、按时间衰减，跨平台和多作者再加权。<span className="text-ink">势头</span>和 5 小时前比，涨 15% 为升温，跌 20% 为降温。
      </p>
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ radar?: string; kind?: string }> }) {
  const sp = await searchParams;
  const radar = typeof sp.radar === "string" ? sp.radar : undefined;
  const kind = typeof sp.kind === "string" && (kinds as string[]).includes(sp.kind) ? (sp.kind as Kind) : undefined;
  const [overview, board, all] = await Promise.all([getOverview(), getBoard({ radar, kind }), getBoard({ radar })]);
  if (!overview || !board || !all) return <Unreachable />;

  const now = overview.now;
  const radars = overview.radars.filter((r) => r.enabled || r.topics > 0);
  const scopeTopics = all.topics.slice(0, 40);
  const nextAt = Math.min(...radars.map((r) => r.nextAt).filter((n) => n > 0), Number.MAX_SAFE_INTEGER);
  const scanning = overview.radars.some((r) => r.busy);
  const hottest = all.topics[0];
  const authors = all.topics.reduce((n, t) => n + t.authors, 0);
  const scanned = board.lastScan?.posts ?? 0;
  const current = radars.find((r) => r.id === radar);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <AutoRefresh everyMs={scanning ? 15_000 : 60_000} />
      <section className="grid gap-x-12 gap-y-8 pb-6 pt-6 lg:grid-cols-[1fr_minmax(0,560px)] lg:grid-rows-[1fr_auto_1fr] lg:pt-12">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:self-end">
          <LiveStatus updatedAt={board.updatedAt} nextAt={nextAt === Number.MAX_SAFE_INTEGER ? 0 : nextAt} scanning={scanning} demo={overview.demo} ready={overview.ready} />
          <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            此刻
            <span className="bg-gradient-to-r from-mint via-sky to-pink bg-clip-text text-transparent">正在爆</span>
            的事
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-soft sm:text-lg">
            {current ? current.focus : "盯住 X、TikTok、Reddit、YouTube，把互动最高的帖子归成话题，算出热度、势头，并给你一个今天就能写的角度。"}
          </p>
        </div>
        <div className="min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-center">
          <RadarScope topics={scopeTopics} radars={radars} />
          <div className="mt-4">
            <ScopeLegend radars={radars} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4 lg:col-start-1 lg:row-start-2">
          <Metric label="正在跟踪" value={String(all.topics.length)} hint="个话题" accent />
          <Metric label="本轮扫描" value={compact(scanned)} hint="条高互动帖子" />
          <Metric label="覆盖作者" value={compact(authors)} hint={hottest ? `最热：${hottest.title}` : "暂无"} />
          <Metric label="本月花费" value={usd(overview.spendMonthMicro)} hint={`上限 ${usd(overview.budgetMicro)}`} />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-3 lg:self-start">
          <div className="mb-2 font-mono text-[10px] tracking-[0.25em] text-faint">LIVE SIGNALS</div>
          <Ticker topics={all.topics} />
        </div>
      </section>

      <div className="hairline my-6" />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="board-title" className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="board-title" className="text-xl font-semibold">
              热榜 <span className="ml-1 font-mono text-sm font-normal text-muted">{board.topics.length}</span>
            </h2>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <Chip to={href(undefined, kind)} on={!radar}>
                全部关注面
              </Chip>
              {radars.map((r) => (
                <Chip key={r.id} to={href(r.id, kind)} on={radar === r.id}>
                  {r.name}
                </Chip>
              ))}
            </div>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Chip to={href(radar, undefined)} on={!kind}>
              全部 {all.kinds.all ?? 0}
            </Chip>
            {kinds
              .filter((k) => (all.kinds[k] ?? 0) > 0)
              .map((k) => (
                <Chip key={k} to={href(radar, k)} on={kind === k}>
                  {kindLabel[k]} {all.kinds[k]}
                </Chip>
              ))}
          </div>
          <div className="mt-4">
            {board.topics.length === 0 ? (
              <EmptyBoard ready={overview.ready} />
            ) : (
              <ol className="-mx-4 divide-y divide-line/60 sm:mx-0">
                {board.topics.map((t, i) => (
                  <TopicRow key={t.id} topic={t} rank={i + 1} now={now} index={i} />
                ))}
              </ol>
            )}
          </div>
        </section>
        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <Movers topics={all.topics} />
          <Method />
        </aside>
      </div>
    </div>
  );
}
