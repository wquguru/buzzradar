import clsx from "clsx";
import Link from "next/link";
import { Growth, Sparkline } from "@/components/bits";
import { PlatformIcon, RadarIcon } from "@/components/Icons";
import { PaletteButton } from "@/components/CommandPalette";
import { CountUp } from "@/components/CountUp";
import { Featured } from "@/components/Featured";
import { AutoRefresh, LiveStatus } from "@/components/LiveStatus";
import { EmptyBoard, Unreachable } from "@/components/States";
import { StreamHero } from "@/components/StreamHero";
import { TopicCard } from "@/components/TopicCard";
import { getBoard, getOverview, getTopic } from "@/lib/api";
import { compact, usd } from "@/lib/format";
import { slimStream } from "@/lib/stream";
import { kindLabel, kinds, platformLabel, platforms } from "@/lib/labels";
import { monidUrl } from "@/lib/links";
import { growth, movers } from "@/lib/trend";
import type { Kind, RadarStatus, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAGE = 24;

function href(radar: string | undefined, kind: string | undefined, all?: boolean) {
  const q = new URLSearchParams();
  if (radar) q.set("radar", radar);
  if (kind) q.set("kind", kind);
  if (all) q.set("all", "1");
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

function CategoryBar({ radars, radar, kind }: { radars: RadarStatus[]; radar?: string; kind?: Kind }) {
  const items = [{ id: undefined as string | undefined, name: "全部", color: "", icon: "", topics: radars.reduce((n, r) => n + r.topics, 0) }, ...radars];
  return (
    <div className="no-scrollbar -mx-4 flex gap-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      {items.map((r) => {
        const on = radar === r.id;
        return (
          <Link
            key={r.id ?? "all"}
            href={href(r.id, kind)}
            scroll={false}
            className={clsx("relative flex shrink-0 items-center gap-2 py-3 text-[15px] font-medium transition-colors", on ? "text-ink" : "text-muted hover:text-ink")}
          >
            {r.color ? <RadarIcon name={r.name} color={r.color} icon={r.icon} size="xs" /> : null}
            {r.name}
            <span className="text-[13px] font-normal text-faint tabular">{r.topics}</span>
            {on ? <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink" /> : null}
          </Link>
        );
      })}
    </div>
  );
}

function Movers({ topics }: { topics: Topic[] }) {
  const list = movers(topics, 6);
  if (list.length === 0) return null;
  return (
    <section className="panel p-5">
      <h2 className="flex items-center gap-1.5 text-[17px] font-semibold">
        正在冒头
        <svg viewBox="0 0 16 16" className="size-4 fill-warm" aria-hidden>
          <path d="M8.6 1c.4 2.2-.6 3.4-1.6 4.5C6 6.6 5 7.7 5 9.6 5 11.5 6.4 13 8 13s3-1.4 3-3.2c0-1-.4-1.8-.9-2.5.9.3 1.7 1.2 2 2.2.4-.9.5-2 .2-3.1C11.6 4.4 9.9 2.6 8.6 1Z" />
        </svg>
      </h2>
      <ol className="mt-3">
        {list.map((t, i) => (
          <li key={t.id}>
            <Link href={`/t/${t.id}`} className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-raised">
              <span className="w-4 shrink-0 text-sm text-faint tabular">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 text-[15px] text-ink">{t.title}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted">
                  <RadarIcon name={t.radarName} color={t.radarColor} icon={t.radarIcon} size="xs" />
                  {t.radarName} · {t.posts} 帖
                </span>
              </span>
              {t.spark.length > 1 ? (
                <span className="hidden shrink-0 sm:block">
                  <Sparkline values={t.spark} color={t.radarColor} width={52} height={22} label={`${t.title} 走势`} />
                </span>
              ) : null}
              <Growth value={growth(t.spark)} className="w-14 shrink-0 text-right text-sm" />
              <span aria-hidden className="text-faint group-hover:text-ink">›</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Pulse({ topics, scanned, spend, budget }: { topics: number; scanned: number; spend: number; budget: number }) {
  const cells = [
    { v: String(topics), l: "在跟踪的话题" },
    { v: compact(scanned), l: "上轮扫描帖子" },
    { v: usd(spend), l: `本月花费 · 上限 ${usd(budget)}` },
  ];
  return (
    <section className="panel grid grid-cols-3 gap-px overflow-hidden bg-line">
      {cells.map((c, i) =>
        i === cells.length - 1 ? (
          <Link key={c.l} href="/costs" className="group bg-panel px-4 py-3.5 transition-colors hover:bg-subtle">
            <div className="flex items-center justify-between text-xl font-semibold text-ink tabular">
              {c.v}
              <span aria-hidden className="text-sm text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink">→</span>
            </div>
            <div className="mt-0.5 text-xs leading-snug text-muted">{c.l}</div>
          </Link>
        ) : (
          <div key={c.l} className="bg-panel px-4 py-3.5">
            <div className="text-xl font-semibold text-ink tabular">{c.v}</div>
            <div className="mt-0.5 text-xs leading-snug text-muted">{c.l}</div>
          </div>
        ),
      )}
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ radar?: string; kind?: string; all?: string }> }) {
  const sp = await searchParams;
  const radar = typeof sp.radar === "string" ? sp.radar : undefined;
  const kind = typeof sp.kind === "string" && (kinds as string[]).includes(sp.kind) ? (sp.kind as Kind) : undefined;
  const showAll = sp.all === "1";
  const [overview, board, all] = await Promise.all([getOverview(), getBoard({ radar, kind }), kind ? getBoard({ radar }) : null]).then(
    ([o, b, a]) => [o, b, a ?? b] as const,
  );
  if (!overview || !board || !all) return <Unreachable />;

  const now = overview.now;
  const radars = overview.radars.filter((r) => r.enabled || r.topics > 0);
  const nextAt = Math.min(...radars.map((r) => r.nextAt).filter((n) => n > 0), Number.MAX_SAFE_INTEGER);
  const scanning = overview.radars.some((r) => r.busy);
  const lead = all.topics.slice(0, 5).find((t) => t.spark.length >= 4) ?? all.topics[0];
  const detail = lead ? await getTopic(lead.id) : null;
  const rest = board.topics.filter((t) => kind || t.id !== lead?.id);

  const evidence = all.topics.reduce((n, t) => n + t.posts, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <AutoRefresh everyMs={scanning ? 15_000 : 60_000} />
      <section className="pb-8 pt-10 sm:pt-16">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-pulse-dot rounded-full bg-brand-2" />
              <span className="relative inline-flex size-2 rounded-full bg-brand-2" />
            </span>
            {overview.demo ? "演示数据" : "实时"}
          </span>
          <span>
            正在跟踪 <span className="font-semibold text-ink"><CountUp value={all.topics.length} /></span> 个话题，背后是{" "}
            <span className="font-semibold text-ink"><CountUp value={evidence} /></span> 条高互动帖子
          </span>
        </div>
        <h1 className="display mt-5 max-w-5xl text-[40px] font-semibold leading-[1.05] text-ink sm:text-6xl lg:text-[76px]">
          此刻正在爆的事。
          <span className="block text-muted/80">每隔几小时，替你扫一遍社媒。</span>
        </h1>
        <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-soft">
          X、TikTok、Reddit、YouTube 上互动最高的帖子，归成话题、算出热度和势头，再给你一个今天就能写的角度。
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <a href="#rising" className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-[15px] font-medium text-white transition-transform hover:-translate-y-0.5">
            看正在冒头的事 <span aria-hidden>↓</span>
          </a>
          <PaletteButton className="py-3 text-[15px]" />
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 sm:gap-x-6">
          <span className="hidden text-[13px] text-faint sm:inline">每轮扫描</span>
          {platforms.map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink sm:gap-2 sm:text-[15px]">
              <PlatformIcon platform={p} className="size-[18px]" mono={p === "x" || p === "tiktok"} />
              {platformLabel[p]}
            </span>
          ))}
          <a
            href={monidUrl}
            target="_blank"
            rel="sponsored noopener"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel py-1 pl-1 pr-3 text-[13px] text-soft shadow-card transition-colors hover:border-line-strong hover:text-ink"
          >
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">数据接口</span>
            Monid
            <span aria-hidden className="text-faint">↗</span>
          </a>
        </div>
        <div className="mt-14 xl:mr-72">
          <StreamHero topics={slimStream(all.topics)} now={now} />
        </div>
      </section>

      <div id="rising" className="flex scroll-mt-24 flex-col gap-1 pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <CategoryBar radars={radars} radar={radar} kind={kind} />
        <div className="shrink-0 py-2 sm:py-0">
          <LiveStatus updatedAt={board.updatedAt} nextAt={nextAt === Number.MAX_SAFE_INTEGER ? 0 : nextAt} scanning={scanning} demo={overview.demo} ready={overview.ready} />
        </div>
      </div>

      {all.topics.length === 0 ? (
        <div className="mt-8">
          <EmptyBoard ready={overview.ready} />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0">{detail ? <Featured detail={detail} now={now} /> : null}</div>
            <aside className="flex flex-col gap-4">
              <Movers topics={all.topics} />
              <Pulse topics={all.topics.length} scanned={board.lastScan?.posts ?? 0} spend={overview.spendMonthMicro} budget={overview.budgetMicro} />
            </aside>
          </div>

          <section aria-labelledby="all-title" className="mt-12">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 id="all-title" className="display text-[28px] font-semibold">
                全部话题 <span className="ml-1 text-base font-normal text-faint tabular">{board.topics.length}</span>
              </h2>
              <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <Link href={href(radar, undefined)} scroll={false} className={clsx("shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium", !kind ? "bg-raised text-ink" : "text-muted hover:text-ink")}>
                  全部
                </Link>
                {kinds
                  .filter((k) => (all.kinds[k] ?? 0) > 0)
                  .map((k) => (
                    <Link key={k} href={href(radar, k)} scroll={false} className={clsx("shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium", kind === k ? "bg-raised text-ink" : "text-muted hover:text-ink")}>
                      {kindLabel[k]} <span className="font-normal text-faint tabular">{all.kinds[k]}</span>
                    </Link>
                  ))}
              </div>
            </div>
            <ol className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {(showAll ? rest : rest.slice(0, PAGE)).map((t, i) => (
                <TopicCard key={t.id} topic={t} rank={i} />
              ))}
            </ol>
            {!showAll && rest.length > PAGE ? (
              <Link
                href={href(radar, kind, true)}
                scroll={false}
                className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-line py-3.5 text-sm font-medium text-soft transition-colors hover:border-line-strong hover:text-ink"
              >
                再看 {rest.length - PAGE} 个话题 <span aria-hidden>↓</span>
              </Link>
            ) : null}
          </section>
        </>
      )}
    </div>
  );
}
