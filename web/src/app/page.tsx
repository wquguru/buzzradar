import clsx from "clsx";
import Link from "next/link";
import { Growth } from "@/components/bits";
import { Featured } from "@/components/Featured";
import { AutoRefresh, LiveStatus } from "@/components/LiveStatus";
import { EmptyBoard, Unreachable } from "@/components/States";
import { TopicCard } from "@/components/TopicCard";
import { getBoard, getOverview, getTopic } from "@/lib/api";
import { compact, usd } from "@/lib/format";
import { kindLabel, kinds } from "@/lib/labels";
import { growth, movers } from "@/lib/trend";
import type { Kind, RadarStatus, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

function href(radar: string | undefined, kind: string | undefined) {
  const q = new URLSearchParams();
  if (radar) q.set("radar", radar);
  if (kind) q.set("kind", kind);
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

function CategoryBar({ radars, radar, kind }: { radars: RadarStatus[]; radar?: string; kind?: Kind }) {
  const items = [{ id: undefined as string | undefined, name: "全部", color: "", topics: radars.reduce((n, r) => n + r.topics, 0) }, ...radars];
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
            {r.color ? <span aria-hidden className="size-2 rounded-full" style={{ background: r.color }} /> : null}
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
                  <span aria-hidden className="size-1.5 rounded-full" style={{ background: t.radarColor }} />
                  {t.radarName} · {t.posts} 帖
                </span>
              </span>
              <Growth value={growth(t.spark)} className="shrink-0 text-sm" />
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
    { v: String(topics), l: "正在跟踪的话题" },
    { v: compact(scanned), l: "上一轮扫描的帖子" },
    { v: usd(spend), l: `本月花费 / ${usd(budget)}` },
  ];
  return (
    <section className="panel grid grid-cols-3 gap-px overflow-hidden bg-line">
      {cells.map((c) => (
        <div key={c.l} className="bg-panel px-4 py-3.5">
          <div className="text-xl font-semibold text-ink tabular">{c.v}</div>
          <div className="mt-0.5 text-xs leading-snug text-muted">{c.l}</div>
        </div>
      ))}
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
  const nextAt = Math.min(...radars.map((r) => r.nextAt).filter((n) => n > 0), Number.MAX_SAFE_INTEGER);
  const scanning = overview.radars.some((r) => r.busy);
  const lead = all.topics.slice(0, 5).find((t) => t.spark.length >= 4) ?? all.topics[0];
  const detail = lead ? await getTopic(lead.id) : null;
  const rest = board.topics.filter((t) => kind || t.id !== lead?.id);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <AutoRefresh everyMs={scanning ? 15_000 : 60_000} />
      <div className="flex flex-col gap-1 pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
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
              <h2 id="all-title" className="text-[22px] font-semibold tracking-tight">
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
              {rest.map((t, i) => (
                <TopicCard key={t.id} topic={t} rank={i} />
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
