import type { Metadata } from "next";
import clsx from "clsx";
import { PlatformIcon, RadarIcon } from "@/components/Icons";
import { Unreachable } from "@/components/States";
import { getCosts } from "@/lib/api";
import { callSplit, endpointName, per, priceList, usdFine } from "@/lib/costs";
import { ago, clock, compact } from "@/lib/format";
import { platformLabel } from "@/lib/labels";
import { monidUrl } from "@/lib/links";
import type { Costs, DayCost } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "成本账本" };

function Ring({ share }: { share: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden>
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-white/10" />
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-up" strokeDasharray={`${share * c} ${c}`} />
    </svg>
  );
}

function Tag({ free, fallback }: { free: boolean; fallback?: boolean }) {
  if (fallback) return <span className="rounded-md bg-warm-soft px-1.5 py-0.5 text-[11px] font-medium text-warm">回落付费</span>;
  return free ? (
    <span className="rounded-md bg-up-soft px-1.5 py-0.5 text-[11px] font-medium text-up">免费</span>
  ) : (
    <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent">付费</span>
  );
}

function Hero({ c }: { c: Costs }) {
  const m = c.month;
  const total = m.costMicro + m.llmCostMicro;
  const split = callSplit(c.endpoints);
  const projected = c.plans.reduce((n, p) => n + p.monthMicro, 0);
  const budgetPct = c.budgetMicro ? Math.min(100, (m.costMicro / c.budgetMicro) * 100) : 0;
  const monidPct = total ? (m.costMicro / total) * 100 : 50;
  const bar = (n: number) => `${split.total ? (n / split.total) * 100 : 0}%`;
  return (
    <section className="relative mt-8 overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-lift sm:p-8">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-32 size-96 rounded-full bg-brand-2/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 left-1/3 size-96 rounded-full bg-brand-3/20 blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <div className="text-sm text-white/60">本月一共花了</div>
          <div className="display mt-1 bg-linear-to-r from-brand-1 via-brand-2 to-brand-3 bg-clip-text text-6xl font-semibold leading-none text-transparent tabular sm:text-8xl">
            {usdFine(total)}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/70">
            <span>
              Monid 接口 <b className="font-semibold text-white tabular">{usdFine(m.costMicro)}</b>
            </span>
            <span>
              模型 <b className="font-semibold text-white tabular">{usdFine(m.llmCostMicro)}</b>
              <span className="text-white/40"> · {compact(m.llmTokens)} tokens</span>
            </span>
          </div>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-linear-to-r from-brand-1 to-brand-2" style={{ width: `${monidPct}%` }} />
            <div className="h-full bg-brand-3" style={{ width: `${100 - monidPct}%` }} />
          </div>
          <div className="mt-6 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
            <div className="flex items-baseline justify-between text-xs text-white/60">
              <span>付费接口预算</span>
              <span className="tabular">
                <b className="font-semibold text-white">{usdFine(m.costMicro)}</b> / {usdFine(c.budgetMicro)}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(budgetPct, 0.8)}%` }} />
            </div>
            <div className="mt-2 text-xs text-white/50">
              照现在的节奏，一个月约 <b className="font-medium text-white/80 tabular">{usdFine(projected)}</b>，用掉预算的 {c.budgetMicro ? Math.round((projected / c.budgetMicro) * 100) : 0}%
            </div>
          </div>
        </div>

        <div className="grid content-start gap-3">
          <div className="flex items-center gap-4 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
            <div className="relative grid place-items-center">
              <Ring share={split.freeShare} />
              <span className="absolute text-sm font-semibold tabular">{Math.round(split.freeShare * 100)}%</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">的调用一分钱不花</div>
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="bg-up" style={{ width: bar(split.free) }} />
                <div className="bg-accent" style={{ width: bar(split.paid) }} />
                <div className="bg-warm" style={{ width: bar(split.fallback) }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/60 tabular">
                <span><i className="mr-1 inline-block size-1.5 rounded-full bg-up align-middle" />免费 {split.free}</span>
                <span><i className="mr-1 inline-block size-1.5 rounded-full bg-accent align-middle" />付费 {split.paid}</span>
                <span><i className="mr-1 inline-block size-1.5 rounded-full bg-warm align-middle" />回落 {split.fallback}</span>
                <span className="text-white/40">近 30 天</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { v: usdFine(per(total, m.scans)), l: "每轮扫描" },
              { v: usdFine(per(total, m.topics)), l: "每个话题" },
              { v: usdFine(per(m.costMicro, m.posts)), l: "每条帖子" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10 sm:p-4">
                <div className="text-[15px] font-semibold tracking-tight tabular sm:text-xl">{s.v}</div>
                <div className="mt-0.5 text-[11px] text-white/55">{s.l}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 text-white/90">
            {[
              { v: compact(m.scans), l: "轮扫描" },
              { v: compact(m.calls), l: "次接口调用" },
              { v: compact(m.posts), l: "条帖子" },
            ].map((s) => (
              <div key={s.l} className="px-1">
                <div className="text-lg font-semibold tabular">{s.v}</div>
                <div className="text-[11px] text-white/50">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PriceList({ c }: { c: Costs }) {
  const rows = priceList(c);
  return (
    <section className="mt-14">
      <SectionHead title="价目表" note="每个平台走哪个接口、一次多少钱。免费接口失败时才回落到付费接口；数字来自近 30 天的真实调用。" />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <div key={r.endpoint} className={clsx("panel relative overflow-hidden p-5", r.role === "fallback" && "border-dashed")}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-subtle ring-1 ring-line">
                  <PlatformIcon platform={r.platform} className="size-5" />
                </span>
                <div>
                  <div className="text-[15px] font-semibold">
                    {platformLabel[r.platform]} {endpointName(r.endpoint)}
                  </div>
                  <div className="font-mono text-[11px] text-faint">{r.endpoint}</div>
                </div>
              </div>
              <Tag free={r.free} fallback={r.role === "fallback"} />
            </div>
            <div className="mt-5 flex items-end justify-between gap-3">
              <div>
                <div className={clsx("text-3xl font-semibold tracking-tight tabular", r.free ? "text-up" : "text-ink")}>{r.free ? "$0" : usdFine(r.unitMicro)}</div>
                <div className="text-[11px] text-muted">{r.free ? "每次，永久免费" : r.calls ? "每次，实测均价" : "每次，按上限估"}</div>
              </div>
              <div className="text-right text-[11px] leading-5 text-muted tabular">
                {r.calls ? (
                  <>
                    <div>
                      <b className="font-medium text-soft">{r.calls}</b> 次 · 成功 {Math.round(r.okRate * 100)}%
                    </div>
                    <div>
                      每次 {Math.round(r.postsPerCall)} 帖 · {(r.avgMs / 1000).toFixed(1)}s
                    </div>
                    <div>
                      合计 <b className="font-medium text-soft">{usdFine(r.costMicro)}</b>
                    </div>
                  </>
                ) : (
                  <div>{r.role === "fallback" ? "免费接口没失败过，还没用到" : "还没有调用"}</div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Days({ days, now }: { days: DayCost[]; now: number }) {
  const span = 14;
  const dayMs = 86_400_000;
  const today = Math.floor(now / dayMs);
  const byDay = new Map(days.map((d) => [Math.floor(d.day / dayMs), d]));
  const list = Array.from({ length: span }, (_, i) => {
    const k = today - span + 1 + i;
    return byDay.get(k) ?? { day: k * dayMs, freeCalls: 0, paidCalls: 0, costMicro: 0, llmCostMicro: 0 };
  });
  const peak = Math.max(1, ...list.map((d) => d.costMicro + d.llmCostMicro));
  return (
    <section className="mt-14">
      <SectionHead title="最近两周" note="每天的钱花在哪：Monid 付费接口和模型分开算，柱子下面是当天的免费 / 付费调用次数。" />
      <div className="panel mt-5 p-4 sm:p-6">
        <div>
          <div className="flex h-56 items-end gap-1.5 sm:gap-2.5">
            {list.map((d, i) => {
              const sum = d.costMicro + d.llmCostMicro;
              const date = new Date(d.day);
              return (
                <div key={d.day} className={clsx("group h-full flex-1 flex-col items-center justify-end", i < span / 2 ? "hidden sm:flex" : "flex")} title={`Monid ${usdFine(d.costMicro)} · 模型 ${usdFine(d.llmCostMicro)}`}>
                  <div className="mb-1 text-[10px] text-muted opacity-0 transition-opacity tabular group-hover:opacity-100">{usdFine(sum)}</div>
                  <div className="flex w-full flex-col justify-end overflow-hidden rounded-md" style={{ height: `${Math.max((sum / peak) * 100, sum ? 3 : 1)}%` }}>
                    <div className="w-full bg-brand-3" style={{ flexGrow: d.llmCostMicro || 0 }} />
                    <div className="w-full bg-linear-to-b from-brand-2 to-brand-1" style={{ flexGrow: d.costMicro || (sum ? 0 : 1) }} />
                  </div>
                  <div className="mt-2 text-[10px] text-faint tabular">
                    {date.getMonth() + 1}/{date.getDate()}
                  </div>
                  <div className="text-[10px] tabular">
                    <span className="text-up">{d.freeCalls}</span>
                    <span className="text-faint">/</span>
                    <span className="text-accent">{d.paidCalls}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
          <span><i className="mr-1.5 inline-block size-2 rounded-sm bg-brand-2 align-middle" />Monid 付费接口</span>
          <span><i className="mr-1.5 inline-block size-2 rounded-sm bg-brand-3 align-middle" />模型归类</span>
          <span><span className="text-up">免费</span> / <span className="text-accent">付费</span> 调用次数</span>
        </div>
      </div>
    </section>
  );
}

function Plans({ c }: { c: Costs }) {
  const actual = new Map(c.radars.map((r) => [r.radarId, r]));
  return (
    <section className="mt-14">
      <SectionHead title="每个关注面，一轮怎么花" note="雷达每一轮按这张单子调用。X 和 YouTube 只有付费接口；Reddit 和 TikTok 先走免费接口。" />
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {c.plans.map((p) => {
          const a = actual.get(p.radarId);
          const free = p.sources.filter((s) => s.free).length;
          return (
            <div key={p.radarId} className="panel min-w-0 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <RadarIcon name={p.name} color={p.color} icon={p.icon} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.name}</div>
                  <div className="text-xs text-muted">
                    每 {p.everyMin >= 60 ? `${p.everyMin / 60} 小时` : `${p.everyMin} 分钟`}一轮 · {p.sources.length} 次调用，{free} 次免费
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-semibold tabular">{usdFine(p.roundMicro)}</div>
                  <div className="text-[11px] text-muted">每轮</div>
                </div>
              </div>
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {p.sources.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 px-3 py-2.5">
                    <PlatformIcon platform={s.platform} className="size-4" />
                    <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-soft" title={s.query}>
                      {s.query}
                    </span>
                    <Tag free={s.free} />
                    <span className={clsx("w-16 text-right text-xs tabular", s.free ? "text-up" : "text-ink")}>{usdFine(s.estMicro)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted">
                <span>
                  一个月约 <b className="font-medium text-ink tabular">{usdFine(p.monthMicro)}</b>
                </span>
                <span>
                  本月实际 <b className="font-medium text-ink tabular">{usdFine(a?.costMicro ?? 0)}</b>
                  {a ? ` · ${a.calls} 次调用` : ""}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Ledger({ c }: { c: Costs }) {
  const names = new Map(c.plans.map((p) => [p.radarId, p]));
  return (
    <section className="mt-14">
      <SectionHead title="调用流水" note="最近 40 次真实接口调用，一条不漏。" />
      <div className="panel mt-5 overflow-hidden">
        {c.recent.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">账本刚开，下一轮扫描后这里就有流水了。</div>
        ) : (
          <ul className="grid lg:grid-cols-2 lg:gap-x-px lg:bg-line">
            {c.recent.map((k) => {
              const r = names.get(k.radarId);
              return (
                <li key={k.id} className="flex items-center gap-3 border-b border-line bg-panel px-4 py-3 sm:gap-4 sm:px-5">
                  <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-subtle ring-1 ring-line">
                    <PlatformIcon platform={k.platform} className="size-4" />
                    {!k.ok ? <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-down ring-2 ring-panel" /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-medium">
                        {platformLabel[k.platform]} {endpointName(k.endpoint)}
                      </span>
                      <Tag free={k.free} fallback={k.fallback} />
                      {!k.ok ? <span className="text-[11px] text-down">失败</span> : null}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                      {r ? <RadarIcon name={r.name} color={r.color} icon={r.icon} size="xs" /> : null}
                      <span className="truncate">{r?.name ?? k.radarId}</span>
                      <span aria-hidden>·</span>
                      <span className="tabular">{clock(k.at)}</span>
                      <span className="hidden sm:inline">· {ago(k.at, c.now)}</span>
                      <span aria-hidden>·</span>
                      <span className="tabular">{k.posts} 帖</span>
                      <span className="hidden tabular sm:inline">· {(k.ms / 1000).toFixed(1)}s</span>
                    </div>
                  </div>
                  <div className={clsx("shrink-0 text-right text-sm font-semibold tabular", k.costMicro ? "text-ink" : "text-up")}>{usdFine(k.costMicro)}</div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function SectionHead({ title, note }: { title: string; note: string }) {
  return (
    <div>
      <h2 className="display text-2xl font-semibold sm:text-3xl">{title}</h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{note}</p>
    </div>
  );
}

export default async function CostsPage() {
  const c = await getCosts();
  if (!c) return <Unreachable />;
  const since = c.total.firstCallAt;
  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
      <header>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 font-medium text-soft ring-1 ring-line">
            <span className="size-1.5 animate-pulse rounded-full bg-up" />
            {c.demo ? "演示账本" : "实时账本"}
          </span>
          {since ? <span>从 {new Date(since).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })} 开始逐笔记录</span> : null}
          {c.llmModel ? <span className="hidden sm:inline">· 模型 {c.llmModel}</span> : null}
        </div>
        <h1 className="display mt-4 text-4xl font-semibold leading-[1.05] sm:text-6xl">
          每一分钱，
          <br />
          <span className="text-faint">都摊开给你看。</span>
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">
          哪些调用免费、哪些付费、一次多少钱、这个月花了多少，全部来自服务器逐笔记下的账，不是估算。
        </p>
      </header>

      <Hero c={c} />
      <PriceList c={c} />
      <Days days={c.days} now={c.now} />
      <Plans c={c} />
      <Ledger c={c} />

      <a
        href={monidUrl}
        target="_blank"
        rel="sponsored noopener"
        className="group mt-14 flex flex-col items-start justify-between gap-4 rounded-[24px] border border-line bg-subtle p-6 transition-colors hover:border-line-strong sm:flex-row sm:items-center"
      >
        <div>
          <div className="text-lg font-semibold">四个平台，一个 key</div>
          <div className="mt-1 text-sm text-muted">上面的每一次调用都走 Monid。免费接口不花钱，付费接口按次计费，自己部署一份也是这个价。</div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-transform group-hover:-translate-y-0.5">
          去 Monid 拿 key ↗
        </span>
      </a>
    </div>
  );
}
