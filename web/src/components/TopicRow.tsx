import Link from "next/link";
import { ago, compact } from "@/lib/format";
import { platformLabel } from "@/lib/labels";
import type { Topic } from "@/lib/types";
import { HeatBar, KindTag, MomentumBadge, PlatformChips, RadarTag, Sparkline } from "./bits";

export function TopicRow({ topic, rank, now, index }: { topic: Topic; rank: number; now: number; index: number }) {
  const color = topic.radarColor || "var(--color-mint)";
  const lead = topic.top[0];
  return (
    <li className="group relative animate-rise" style={{ animationDelay: `${Math.min(index, 12) * 45}ms` }}>
      <Link href={`/t/${topic.id}`} className="block rounded-2xl border border-transparent p-4 transition-colors hover:border-line hover:bg-panel/70 sm:p-5">
        <div className="flex gap-4 sm:gap-5">
          <div className="w-8 shrink-0 pt-0.5 text-right font-mono text-2xl font-semibold tabular sm:w-10 sm:text-3xl" style={{ color: rank <= 3 ? color : undefined }}>
            <span className={rank <= 3 ? "glow-text" : "text-faint"}>{String(rank).padStart(2, "0")}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <MomentumBadge momentum={topic.momentum} />
              <RadarTag name={topic.radarName} color={color} />
              <KindTag kind={topic.kind} />
              <span className="font-mono text-[11px] text-faint">{ago(topic.firstSeen, now)}出现</span>
            </div>
            <h3 className="mt-2 text-[17px] font-semibold leading-snug text-ink transition-colors group-hover:text-mint sm:text-lg">{topic.title}</h3>
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-soft">{topic.summary}</p>
            {topic.angle ? (
              <p className="mt-3 flex gap-2 rounded-xl border border-line bg-raised/60 px-3 py-2 text-[13px] leading-relaxed text-ink">
                <span aria-hidden className="shrink-0 text-amber">✎</span>
                <span>
                  <span className="text-muted">可写角度　</span>
                  {topic.angle}
                </span>
              </p>
            ) : null}
            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <div className="flex w-full items-center gap-3 sm:w-56">
                <HeatBar score={topic.score} color={color} />
                <span className="w-8 shrink-0 text-right font-mono text-sm font-semibold text-ink tabular">{topic.score}</span>
              </div>
              <PlatformChips counts={topic.platforms} />
              <span className="font-mono text-[11px] text-muted tabular">
                {topic.posts} 帖 · {topic.authors} 位作者
              </span>
            </div>
            {lead ? (
              <p className="mt-3 truncate border-l-2 pl-3 text-xs text-muted" style={{ borderColor: color }}>
                <span className="text-soft">
                  {platformLabel[lead.platform]} @{lead.author}
                </span>
                <span className="mx-1.5 font-mono text-faint">♥ {compact(lead.likes)}</span>
                {lead.text}
              </p>
            ) : null}
          </div>
          <div className="hidden shrink-0 flex-col items-end justify-between md:flex">
            <Sparkline values={topic.spark} color={color} label={`${topic.title} 近 48 小时热度`} />
            <span className="font-mono text-[10px] tracking-wider text-faint">48H</span>
          </div>
        </div>
      </Link>
    </li>
  );
}
