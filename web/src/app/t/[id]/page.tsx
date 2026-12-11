import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Growth, KindTag, MomentumBadge, ZhGapBadge, PlatformChips, RadarIcon } from "@/components/bits";
import { PlatformStack } from "@/components/Icons";
import { CopyButton } from "@/components/CopyButton";
import { HeatChart } from "@/components/HeatChart";
import { PostItem } from "@/components/PostItem";
import { getBoard, getOverview, getTopic } from "@/lib/api";
import { ago, clock, compact } from "@/lib/format";
import { momentumLabel, platformLabel } from "@/lib/labels";
import { siteName } from "@/lib/site";
import { growth } from "@/lib/trend";
import type { TopicDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const d = await getTopic(id);
  if (!d) return { title: "话题" };
  const title = `${d.topic.title} · 爆点雷达`;
  const description = d.topic.angle ? `${d.topic.summary} 可写角度：${d.topic.angle}` : d.topic.summary;
  return {
    title: d.topic.title,
    description,
    openGraph: { type: "article", siteName, locale: "zh_CN", title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

function brief(d: TopicDetail): string {
  const t = d.topic;
  const lines = [
    `# ${t.title}`,
    "",
    `热度 ${t.score} · ${momentumLabel[t.momentum]} · ${t.posts} 帖 / ${t.authors} 位作者`,
    "",
    t.summary,
    "",
    t.angle ? `可写角度：${t.angle}` : "",
    "",
    "证据：",
    ...d.posts.slice(0, 5).map((p) => `- ${platformLabel[p.platform]} @${p.author}：${p.text.slice(0, 80)} ${p.url}`),
  ];
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [d, overview] = await Promise.all([getTopic(id), getOverview()]);
  if (!d) notFound();
  const t = d.topic;
  const related = (await getBoard({ radar: t.radarId }))?.topics.filter((x) => x.id !== t.id).slice(0, 5) ?? [];
  const now = overview?.now ?? t.updatedAt;
  const color = t.radarColor || "var(--color-accent)";
  const reach = d.posts.reduce((n, p) => n + p.views, 0);
  const likes = d.posts.reduce((n, p) => n + p.likes, 0);
  const g = growth(t.spark);
  const stats = [
    { l: "热度", v: <span className="text-accent">{t.score}</span> },
    { l: "48 小时增长", v: <Growth value={g} /> },
    { l: "帖子", v: t.posts },
    { l: "作者", v: t.authors },
    { l: "点赞合计", v: compact(likes) },
    { l: "浏览合计", v: reach ? compact(reach) : "—" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <header className="flex items-start gap-4">
            <RadarIcon name={t.radarName} color={color} icon={t.radarIcon} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <Link href={`/?radar=${t.radarId}`} className="hover:text-ink">
                  {t.radarName}
                </Link>
                <span aria-hidden>·</span>
                <KindTag kind={t.kind} />
                <span aria-hidden>·</span>
                <span>{ago(t.firstSeen, now)}出现</span>
                <MomentumBadge momentum={t.momentum} className="ml-1" />
                <ZhGapBadge gap={t.zhGap} className="ml-1" />
              </div>
              <h1 className="display mt-1 text-[28px] font-semibold leading-tight sm:text-4xl">{t.title}</h1>
            </div>
          </header>
          <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-soft">{t.summary}</p>

          <section className="mt-6">
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: color }} />
                热度 <span className="font-semibold text-ink tabular">{t.heat.toFixed(1)}</span>
              </span>
              <span>
                峰值 <span className="font-semibold text-ink tabular">{t.peakHeat.toFixed(1)}</span>
                {t.peakAt ? ` · ${clock(t.peakAt)}` : ""}
              </span>
              <span className="ml-auto text-faint">每轮扫描记一个点 · {ago(t.lastSeen, now)}更新</span>
            </div>
            <HeatChart snaps={d.snaps} color={color} peakAt={t.peakAt} height={320} />
          </section>

          <dl className="mt-4 grid grid-cols-3 gap-y-4 border-y border-line py-4 sm:grid-cols-6">
            {stats.map((s) => (
              <div key={s.l}>
                <dd className="text-lg font-semibold text-ink tabular">{s.v}</dd>
                <dt className="text-xs text-muted">{s.l}</dt>
              </div>
            ))}
          </dl>

          {t.angle ? (
            <section className="panel mt-5 overflow-hidden lg:hidden">
              <div className="bg-warm-soft px-5 py-4">
                <div className="text-xs font-medium text-warm">可写角度</div>
                <p className="mt-1.5 text-[17px] font-semibold leading-snug text-ink">{t.angle}</p>
              </div>
              <div className="flex flex-col gap-2 p-5">
                <CopyButton text={brief(d)} label="复制选题简报" primary />
                <p className="text-center text-xs text-muted">标题、摘要、角度和 5 条证据链接，Markdown 格式</p>
              </div>
            </section>
          ) : null}

          <section className="mt-8">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-[19px] font-semibold">
                证据帖 <span className="ml-1 text-sm font-normal text-faint tabular">{d.posts.length}</span>
              </h2>
              <PlatformChips counts={t.platforms} />
            </div>
            <p className="mt-1 text-[13px] text-muted">按互动排序。摘要记录的是大家在聊什么，写之前点开原帖核实。</p>
            <ul className="mt-2 divide-y divide-line">
              {d.posts.slice(0, 6).map((p) => (
                <PostItem key={p.id} post={p} now={now} />
              ))}
            </ul>
            {d.posts.length > 6 ? (
              <details className="group">
                <summary className="mt-2 flex cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-medium text-soft transition-colors hover:border-line-strong hover:text-ink [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">再看 {d.posts.length - 6} 条证据帖</span>
                  <span className="hidden group-open:inline">收起</span>
                  <span aria-hidden className="transition-transform group-open:rotate-180">↓</span>
                </summary>
                <ul className="mt-2 divide-y divide-line">
                  {d.posts.slice(6).map((p) => (
                    <PostItem key={p.id} post={p} now={now} />
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          {t.angle ? (
            <section className="panel hidden overflow-hidden lg:block">
              <div className="bg-warm-soft px-5 py-4">
                <div className="text-xs font-medium text-warm">可写角度</div>
                <p className="mt-1.5 text-[17px] font-semibold leading-snug text-ink">{t.angle}</p>
              </div>
              <div className="flex flex-col gap-2 p-5">
                <CopyButton text={brief(d)} label="复制选题简报" primary />
                <p className="text-center text-xs text-muted">标题、摘要、角度和 5 条证据链接，Markdown 格式</p>
              </div>
            </section>
          ) : null}
          {related.length ? (
            <section className="panel p-5">
              <h2 className="text-[15px] font-semibold">{t.radarName}里还在聊</h2>
              <ul className="mt-2">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link href={`/t/${r.id}`} className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-raised">
                      <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug text-soft group-hover:text-ink">{r.title}</span>
                      <PlatformStack counts={r.platforms} />
                      <span className="w-8 shrink-0 text-right text-base font-semibold text-accent tabular">{r.score}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
