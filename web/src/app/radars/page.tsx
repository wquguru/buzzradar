import type { Metadata } from "next";
import Link from "next/link";
import { RadarManager } from "@/components/RadarManager";
import { Unreachable } from "@/components/States";
import { getOverview, getScans } from "@/lib/api";
import { ago, usd } from "@/lib/format";
import { platformLabel, platformParts } from "@/lib/labels";
import { RadarIcon } from "@/components/Icons";
import { monidUrl } from "@/lib/links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "关注面" };

export default async function RadarsPage() {
  const [overview, scans] = await Promise.all([getOverview(), getScans(30)]);
  if (!overview || !scans) return <Unreachable />;
  const names = Object.fromEntries(overview.radars.map((r) => [r.id, r]));
  const spent = overview.spendMonthMicro;
  const budgetPct = overview.budgetMicro ? Math.min(100, (spent / overview.budgetMicro) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="display text-4xl font-semibold sm:text-5xl">关注面</h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">每个关注面是一组搜索加一句「我关心什么」。雷达按各自的节奏去扫，模型只留跟它相关的事。</p>
        </div>
        <div className="panel w-full p-4 lg:w-80">
          <div className="flex items-baseline justify-between text-xs text-muted">
            <span>本月付费调用</span>
            <span className="tabular">
              <span className="font-semibold text-ink">{usd(spent)}</span> / {usd(overview.budgetMicro)}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(budgetPct, 1)}%` }} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-faint">
            付费调用走{" "}
            <a href={monidUrl} target="_blank" rel="sponsored noopener" className="font-medium text-soft underline underline-offset-2 hover:text-ink">
              Monid
            </a>
            。到上限后只跑免费接口（Reddit、TikTok），X 与 YouTube 暂停到下个月。{" "}
            <Link href="/costs" className="font-medium text-soft underline underline-offset-2 hover:text-ink">
              看逐笔账本 →
            </Link>
          </p>
        </div>
      </header>

      <div className="mt-8">
        <RadarManager overview={overview} />
      </div>

      <section className="mt-12">
        <h2 className="text-lg font-semibold">扫描日志</h2>
        <div className="panel mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-subtle text-[13px] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">时间</th>
                <th className="px-4 py-3 font-medium">关注面</th>
                <th className="px-4 py-3 text-right font-medium">调用</th>
                <th className="px-4 py-3 text-right font-medium">帖子</th>
                <th className="px-4 py-3 text-right font-medium">留下</th>
                <th className="px-4 py-3 text-right font-medium">话题</th>
                <th className="px-4 py-3 text-right font-medium">花费</th>
                <th className="px-4 py-3 font-medium">平台 / 状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-[13px] tabular">
              {scans.map((s) => (
                <tr key={s.id} className="hover:bg-raised">
                  <td className="whitespace-nowrap px-4 py-2.5 text-soft">{ago(s.startedAt, overview.now)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 text-soft">
                      {names[s.radarId] ? <RadarIcon name={names[s.radarId].name} color={names[s.radarId].color} icon={names[s.radarId].icon} size="xs" /> : null}
                      {names[s.radarId]?.name ?? s.radarId}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-soft">
                    {s.calls}
                    {s.failed ? <span className="text-down"> ({s.failed}✕)</span> : null}
                  </td>
                  <td className="px-4 py-2.5 text-right text-ink">{s.posts}</td>
                  <td className="px-4 py-2.5 text-right text-soft">{s.kept}</td>
                  <td className="px-4 py-2.5 text-right text-accent">{s.topics}</td>
                  <td className="px-4 py-2.5 text-right text-soft">{usd(s.costMicro)}</td>
                  <td className="max-w-64 truncate px-4 py-2.5 text-muted">
                    {s.finishedAt === 0 ? <span className="text-accent">进行中…</span> : s.error ? <span className="text-down">{s.error}</span> : platformParts(s.platforms).map((p) => `${platformLabel[p.platform]} ${p.count}`).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
