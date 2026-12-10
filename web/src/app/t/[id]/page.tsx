import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KindTag, Metric, MomentumBadge, PlatformChips, RadarTag } from "@/components/bits";
import { CopyButton } from "@/components/CopyButton";
import { HeatChart } from "@/components/HeatChart";
import { PostItem } from "@/components/PostItem";
import { getOverview, getTopic } from "@/lib/api";
import { ago, compact } from "@/lib/format";
import { momentumLabel, platformLabel, platformParts } from "@/lib/labels";
import type { TopicDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const d = await getTopic(id);
  return { title: d?.topic.title ?? "话题", description: d?.topic.summary };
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
  const now = overview?.now ?? t.updatedAt;
  const color = t.radarColor || "var(--color-mint)";
  const reach = d.posts.reduce((n, p) => n + p.views, 0);
  const likes = d.posts.reduce((n, p) => n + p.likes, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
      <Link href="/" className="font-mono text-xs text-muted hover:text-mint">
        ← 返回雷达
      </Link>
      <header className="mt-5 animate-rise">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <MomentumBadge momentum={t.momentum} />
          <RadarTag name={t.radarName} color={color} />
          <KindTag kind={t.kind} />
          <span className="font-mono text-[11px] text-faint">
            {ago(t.firstSeen, now)}出现 · {ago(t.lastSeen, now)}更新
          </span>
        </div>
        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t.title}</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-soft">{t.summary}</p>
      </header>

      {t.angle ? (
        <section className="mt-6 overflow-hidden rounded-2xl border border-amber/30 bg-gradient-to-r from-amber/10 via-amber/5 to-transparent p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <span aria-hidden className="text-2xl text-amber">✎</span>
              <div>
                <div className="font-mono text-[11px] tracking-[0.2em] text-amber">可写角度</div>
                <p className="mt-1 text-lg font-medium leading-snug text-ink">{t.angle}</p>
              </div>
            </div>
            <CopyButton text={brief(d)} label="复制选题简报" className="self-start sm:self-center" />
          </div>
        </section>
      ) : null}

      <section className="panel mt-6 grid grid-cols-2 gap-6 p-5 sm:grid-cols-5">
        <Metric label="热度" value={String(t.score)} hint={`原始 ${t.heat.toFixed(1)}`} accent />
        <Metric label="帖子" value={String(t.posts)} hint={`${t.authors} 位作者`} />
        <Metric label="点赞合计" value={compact(likes)} />
        <Metric label="浏览合计" value={reach ? compact(reach) : "—"} />
        <div className="col-span-2 sm:col-span-1">
          <div className="text-[11px] tracking-wider text-muted">平台</div>
          <div className="mt-2">
            <PlatformChips counts={t.platforms} size="md" />
          </div>
        </div>
      </section>

      <section className="panel mt-6 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">热度走势</h2>
          <span className="font-mono text-[11px] text-muted">每轮扫描记一个点</span>
        </div>
        <div className="mt-3">
          <HeatChart snaps={d.snaps} color={color} peakAt={t.peakAt} />
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="text-lg font-semibold">
            证据帖 <span className="font-mono text-sm font-normal text-muted">{d.posts.length}</span>
          </h2>
          <span className="text-xs text-muted">{platformParts(t.platforms).map((p) => `${platformLabel[p.platform]} ${p.count}`).join(" · ")}</span>
        </div>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {d.posts.map((p) => (
            <PostItem key={p.id} post={p} now={now} />
          ))}
        </ul>
      </section>
    </div>
  );
}
