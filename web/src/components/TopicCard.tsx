import Link from "next/link";
import { compact } from "@/lib/format";
import { growth } from "@/lib/trend";
import type { Topic } from "@/lib/types";
import { Growth, KindTag, MomentumBadge, ZhGapBadge, PlatformChips, RadarTag, Sparkline } from "./bits";
import { PlatformIcon } from "./Icons";

export function TopicCard({ topic, rank }: { topic: Topic; rank: number }) {
  const color = topic.radarColor || "var(--color-accent)";
  const g = growth(topic.spark);
  const lead = topic.top[0];
  return (
    <li className="animate-fade" style={{ animationDelay: `${Math.min(rank, 12) * 30}ms` }}>
      <Link href={`/t/${topic.id}`} className="panel group flex h-full flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift">
        <div className="flex items-start justify-between gap-4">
          <h3 className="line-clamp-2 min-h-[2.75rem] text-[16px] font-semibold leading-snug text-ink">{topic.title}</h3>
          <div className="shrink-0 text-right" title="热度 / 48 小时增长">
            <div className="text-[26px] font-semibold leading-7 tracking-tight text-accent tabular">{topic.score}</div>
            <Growth value={g} className="text-[13px]" />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <MomentumBadge momentum={topic.momentum} />
          <ZhGapBadge gap={topic.zhGap} />
          <RadarTag name={topic.radarName} color={color} icon={topic.radarIcon} />
          <KindTag kind={topic.kind} />
        </div>
        <div className="mt-4">
          {topic.spark.length > 1 ? (
            <Sparkline values={topic.spark} color={color} width={320} height={92} label={`${topic.title} 近 48 小时热度`} grid fluid />
          ) : lead ? (
            <blockquote className="flex h-[92px] flex-col justify-center rounded-lg bg-subtle px-3.5">
              <span className="line-clamp-2 text-[13px] leading-relaxed text-soft">“{lead.text}”</span>
              <span className="mt-1 flex items-center gap-1.5 text-xs text-muted tabular">
                <PlatformIcon platform={lead.platform} className="size-3" />@{lead.author} · {compact(lead.likes)} 赞
              </span>
            </blockquote>
          ) : null}
        </div>
        <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-soft">{topic.summary}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <PlatformChips counts={topic.platforms} />
          <span className="shrink-0 rounded-md bg-accent-soft px-2 py-1 text-xs font-medium text-accent transition-colors group-hover:bg-accent group-hover:text-white">查看话题 →</span>
        </div>
      </Link>
    </li>
  );
}
