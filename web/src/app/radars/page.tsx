import type { Metadata } from "next";
import { RadarManager } from "@/components/RadarManager";
import { Unreachable } from "@/components/States";
import { getOverview, getScans } from "@/lib/api";
import { ago, usd } from "@/lib/format";
import { platformLabel, platformParts } from "@/lib/labels";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "关注面" };

export default async function RadarsPage() {
  const [overview, scans] = await Promise.all([getOverview(), getScans(30)]);
  if (!overview || !scans) return <Unreachable />;
  const names = Object.fromEntries(overview.radars.map((r) => [r.id, r]));
  const spent = overview.spendMonthMicro;
  const budgetPct = overview.budgetMicro ? Math.min(100, (spent / overview.budgetMicro) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="font-mono text-[11px] tracking-[0.25em] text-mint">FOCUS AREAS</div>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">关注面</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-soft">每个关注面是一组搜索加一句「我关心什么」。雷达按各自的节奏去扫，模型只留跟它相关的事。</p>
        </div>
        <div className="panel w-full p-4 lg:w-80">
          <div className="flex items-baseline justify-between text-xs text-muted">
            <span>本月付费调用</span>
            <span className="font-mono">
              <span className="text-ink">{usd(spent)}</span> / {usd(overview.budgetMicro)}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-gradient-to-r from-mint-deep to-mint" style={{ width: `${Math.max(budgetPct, 1)}%` }} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-faint">到上限后只跑免费接口（Reddit、TikTok），X 与 YouTube 暂停到下个月。</p>
        </div>
      </header>

      <div className="mt-8">
        <RadarManager overview={overview} />
      </div>

      <section className="mt-12">
        <h2 className="text-lg font-semibold">扫描日志</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-panel font-mono text-[11px] tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 font-normal">时间</th>
                <th className="px-4 py-3 font-normal">关注面</th>
                <th className="px-4 py-3 text-right font-normal">调用</th>
                <th className="px-4 py-3 text-right font-normal">帖子</th>
                <th className="px-4 py-3 text-right font-normal">留下</th>
                <th className="px-4 py-3 text-right font-normal">话题</th>
                <th className="px-4 py-3 text-right font-normal">花费</th>
                <th className="px-4 py-3 font-normal">平台 / 状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70 font-mono text-xs">
              {scans.map((s) => (
                <tr key={s.id} className="hover:bg-panel/60">
                  <td className="whitespace-nowrap px-4 py-2.5 text-soft">{ago(s.startedAt, overview.now)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 font-sans text-soft">
                      <span aria-hidden className="size-1.5 rounded-full" style={{ background: names[s.radarId]?.color }} />
                      {names[s.radarId]?.name ?? s.radarId}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-soft">
                    {s.calls}
                    {s.failed ? <span className="text-ember"> ({s.failed}✕)</span> : null}
                  </td>
                  <td className="px-4 py-2.5 text-right text-ink">{s.posts}</td>
                  <td className="px-4 py-2.5 text-right text-soft">{s.kept}</td>
                  <td className="px-4 py-2.5 text-right text-mint">{s.topics}</td>
                  <td className="px-4 py-2.5 text-right text-soft">{usd(s.costMicro)}</td>
                  <td className="max-w-64 truncate px-4 py-2.5 text-muted">
                    {s.finishedAt === 0 ? <span className="text-mint">进行中…</span> : s.error ? <span className="text-ember">{s.error}</span> : platformParts(s.platforms).map((p) => `${platformLabel[p.platform]} ${p.count}`).join(" · ")}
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
