import Link from "next/link";
import { ago, compact } from "@/lib/format";
import { growth, handles } from "@/lib/trend";
import type { TopicDetail } from "@/lib/types";
import { Growth, KindTag, MomentumBadge, ZhGapBadge, RadarIcon } from "./bits";
import { PlatformIcon } from "./Icons";
import { HeatChart } from "./HeatChart";

export function Featured({ detail, now }: { detail: TopicDetail; now: number }) {
  const t = detail.topic;
  const color = t.radarColor || "var(--color-accent)";
  const g = growth(t.spark);
  const voices = handles(t, 4);
  return (
    <article className="panel overflow-hidden">
      <div className="flex items-start gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
        <RadarIcon name={t.radarName} color={color} icon={t.radarIcon} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            <span>{t.radarName}</span>
            <span aria-hidden>·</span>
            <KindTag kind={t.kind} />
            <span aria-hidden>·</span>
            <span>{ago(t.firstSeen, now)}出现</span>
          </div>
          <Link href={`/t/${t.id}`} className="mt-1 block text-2xl font-semibold leading-tight tracking-tight text-ink hover:underline sm:text-[28px]">
            {t.title}
          </Link>
        </div>
        <span className="hidden sm:block">
          <MomentumBadge momentum={t.momentum} />
          <ZhGapBadge gap={t.zhGap} />
        </span>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col">
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
            <div className="bg-panel px-3 py-2.5">
              <dd className="text-2xl font-semibold text-accent tabular">{t.score}</dd>
              <dt className="text-xs text-muted">热度</dt>
            </div>
            <div className="bg-panel px-3 py-2.5">
              <dd>
                <Growth value={g} className="text-2xl" />
              </dd>
              <dt className="text-xs text-muted">48 小时增长</dt>
            </div>
            <div className="bg-panel px-3 py-2.5">
              <dd className="text-2xl font-semibold text-ink tabular">{t.posts}</dd>
              <dt className="text-xs text-muted">{t.authors} 位作者</dt>
            </div>
          </dl>

          {t.angle ? (
            <div className="mt-4 rounded-xl bg-warm-soft px-4 py-3">
              <div className="text-xs font-medium text-warm">可写角度</div>
              <p className="mt-1 text-[15px] font-medium leading-snug text-ink">{t.angle}</p>
            </div>
          ) : null}

          <ul className="mt-4 divide-y divide-line">
            {detail.posts.slice(0, 3).map((p) => (
              <li key={p.id}>
                <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="group flex items-start gap-3 py-2.5">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-raised">
                    <PlatformIcon platform={p.platform} className="size-3" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted">@{p.author}</span>
                    <span className="line-clamp-1 text-sm text-soft group-hover:text-ink">{p.text}</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-soft tabular">{compact(p.likes)} 赞</span>
                </a>
              </li>
            ))}
          </ul>
          {voices.length ? (
            <p className="mt-auto pt-3 text-xs leading-relaxed text-muted">
              <span className="font-medium text-up">在聊：</span>
              {voices.join("、")}
            </p>
          ) : null}
        </div>

        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: color }} />
              热度 <span className="font-semibold text-ink tabular">{t.heat.toFixed(1)}</span>
            </span>
            <span>
              峰值 <span className="font-semibold text-ink tabular">{t.peakHeat.toFixed(1)}</span>
            </span>
            <span className="ml-auto text-faint">每轮扫描记一个点</span>
          </div>
          <HeatChart snaps={detail.snaps} color={color} peakAt={t.peakAt} height={300} />
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line bg-subtle px-5 py-3 text-[13px] text-muted sm:px-6">
        <span className="tabular">
          {compact(detail.posts.reduce((n, p) => n + p.likes, 0))} 赞 · {compact(detail.posts.reduce((n, p) => n + p.views, 0))} 浏览
        </span>
        <Link href={`/t/${t.id}`} className="font-medium text-accent hover:underline">
          完整话题 →
        </Link>
      </div>
    </article>
  );
}
