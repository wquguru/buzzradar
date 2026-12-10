"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ago, until, usd } from "@/lib/format";
import { platformDot, platformLabel, platforms } from "@/lib/labels";
import { draftFrom, emptyDraft, intervals, monthlyCost, queryHint, swatches, toPayload, validateDraft, type RadarDraft } from "@/lib/radarForm";
import type { Overview, Platform, RadarStatus } from "@/lib/types";

const TOKEN_KEY = "buzzradar-admin-token";
const listeners = new Set<() => void>();

function readToken(): string {
  return typeof window === "undefined" ? "" : (window.localStorage.getItem(TOKEN_KEY) ?? "");
}

function writeToken(v: string) {
  if (v) window.localStorage.setItem(TOKEN_KEY, v);
  else window.localStorage.removeItem(TOKEN_KEY);
  listeners.forEach((l) => l());
}

function useToken() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readToken,
    () => "",
  );
}

async function call(path: string, token: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...(init?.headers ?? {}) } });
  if (res.ok) return null;
  try {
    const body = (await res.json()) as { message?: string };
    return body.message ?? `请求失败（${res.status}）`;
  } catch {
    return `请求失败（${res.status}）`;
  }
}

function Unlock({ enabled }: { enabled: boolean }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  if (!enabled) {
    return (
      <p className="rounded-xl border border-line bg-panel/60 px-4 py-3 text-sm text-muted">
        只读模式。设置 <code className="font-mono text-mint">BUZZRADAR_ADMIN_TOKEN</code> 后可以在这里增删关注面、立即扫描。
      </p>
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await call("/api/auth", value.trim());
    if (err) setError("口令不对");
    else writeToken(value.trim());
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border border-line bg-panel/60 p-3 sm:flex-row sm:items-center">
      <label htmlFor="token" className="shrink-0 px-1 text-sm text-soft">
        管理口令
      </label>
      <input
        id="token"
        type="password"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="BUZZRADAR_ADMIN_TOKEN"
        className="min-w-0 flex-1 rounded-lg border border-line bg-void px-3 py-2 font-mono text-sm text-ink outline-none focus:border-mint/60"
      />
      <button type="submit" className="rounded-lg bg-mint px-4 py-2 text-sm font-medium text-void hover:brightness-110">
        解锁编辑
      </button>
      {error ? <span className="text-sm text-ember">{error}</span> : null}
    </form>
  );
}

function Editor({ initial, token, onClose }: { initial: RadarDraft; token: string; onClose: () => void }) {
  const router = useRouter();
  const [d, setD] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<RadarDraft>) => setD((cur) => ({ ...cur, ...patch }));
  const setQuery = (i: number, patch: Partial<{ platform: Platform; query: string }>) => set({ queries: d.queries.map((q, j) => (j === i ? { ...q, ...patch } : q)) });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validateDraft(d);
    if (invalid) return setError(invalid);
    setBusy(true);
    const err = await call(d.id ? `/api/radars/${d.id}` : "/api/radars", token, { method: d.id ? "PUT" : "POST", body: JSON.stringify(toPayload(d)) });
    setBusy(false);
    if (err) return setError(err);
    onClose();
    router.refresh();
  }

  async function remove() {
    if (!d.id || !window.confirm(`删除「${d.name}」和它的全部话题记录？`)) return;
    const err = await call(`/api/radars/${d.id}`, token, { method: "DELETE" });
    if (err) return setError(err);
    onClose();
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-void/70 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <form onSubmit={save} className="panel max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-b-none p-5 sm:rounded-b-[18px] sm:p-6">
        <div className="flex items-center justify-between">
          <h2 id="editor-title" className="text-lg font-semibold">
            {d.id ? "编辑关注面" : "新建关注面"}
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-muted hover:text-ink" aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block">
            <span className="text-xs text-muted">名字</span>
            <input value={d.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} placeholder="例如：独立开发" className="mt-1 w-full rounded-lg border border-line bg-void px-3 py-2 text-sm outline-none focus:border-mint/60" />
          </label>
          <fieldset>
            <legend className="text-xs text-muted">颜色</legend>
            <div className="mt-2 flex gap-2">
              {swatches.map((c) => (
                <button key={c} type="button" onClick={() => set({ color: c })} aria-label={`颜色 ${c}`} className={clsx("size-7 rounded-full border-2", d.color === c ? "border-ink" : "border-transparent")} style={{ background: c }} />
              ))}
            </div>
          </fieldset>
        </div>
        <label className="mt-4 block">
          <span className="text-xs text-muted">关心什么（模型据此判断帖子是否相关、给出可写角度）</span>
          <textarea value={d.focus} onChange={(e) => set({ focus: e.target.value })} rows={2} maxLength={400} placeholder="例如：独立开发者的新产品发布、收入公开、增长打法" className="mt-1 w-full rounded-lg border border-line bg-void px-3 py-2 text-sm outline-none focus:border-mint/60" />
        </label>
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">搜索（每条每轮调用一次）</span>
            <button type="button" onClick={() => set({ queries: [...d.queries, { platform: "x", query: "" }] })} className="text-xs text-mint hover:underline">
              + 加一条
            </button>
          </div>
          <ul className="mt-2 space-y-2">
            {d.queries.map((q, i) => (
              <li key={i} className="flex gap-2">
                <select value={q.platform} onChange={(e) => setQuery(i, { platform: e.target.value as Platform })} aria-label="平台" className="rounded-lg border border-line bg-void px-2 py-2 text-sm outline-none focus:border-mint/60">
                  {platforms.map((p) => (
                    <option key={p} value={p}>
                      {platformLabel[p]}
                    </option>
                  ))}
                </select>
                <input value={q.query} onChange={(e) => setQuery(i, { query: e.target.value })} placeholder={queryHint[q.platform]} aria-label="搜索词" className="min-w-0 flex-1 rounded-lg border border-line bg-void px-3 py-2 font-mono text-xs outline-none focus:border-mint/60" />
                <button type="button" onClick={() => set({ queries: d.queries.filter((_, j) => j !== i) })} aria-label="删除这条" className="rounded-lg px-2 text-muted hover:text-ember">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs text-muted">扫描间隔</span>
            <select value={d.intervalMin} onChange={(e) => set({ intervalMin: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-void px-3 py-2 text-sm outline-none focus:border-mint/60">
              {intervals.map((m) => (
                <option key={m} value={m}>
                  每 {m >= 60 ? `${m / 60} 小时` : `${m} 分钟`}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-muted">排除词（逗号分隔）</span>
            <input value={d.exclude} onChange={(e) => set({ exclude: e.target.value })} placeholder="giveaway, 抽奖" className="mt-1 w-full rounded-lg border border-line bg-void px-3 py-2 text-sm outline-none focus:border-mint/60" />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-soft">
          <input type="checkbox" checked={d.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="accent-mint" />
          按间隔自动扫描
        </label>
        {error ? <p className="mt-4 text-sm text-ember">{error}</p> : null}
        <div className="mt-6 flex items-center justify-between gap-3">
          {d.id ? (
            <button type="button" onClick={remove} className="text-sm text-muted hover:text-ember">
              删除
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-line px-4 py-2 text-sm text-soft hover:text-ink">
              取消
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-mint px-4 py-2 text-sm font-medium text-void hover:brightness-110 disabled:opacity-50">
              {busy ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function RadarCard({ r, now, token, ready, onEdit }: { r: RadarStatus; now: number; token: string; ready: boolean; onEdit: () => void }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const scanning = r.busy;
  useEffect(() => {
    if (!scanning) return;
    const id = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(id);
  }, [scanning, router]);

  async function scan() {
    setMsg("");
    const err = await call(`/api/radars/${r.id}/scan`, token, { method: "POST" });
    if (err) setMsg(err);
    else router.refresh();
  }

  const last = r.lastScan;
  return (
    <li className="panel relative overflow-hidden p-5">
      <span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${r.color}, transparent)` }} />
      {scanning ? <span aria-hidden className="absolute inset-x-0 top-0 h-px w-1/4 animate-scan-line" style={{ background: r.color, boxShadow: `0 0 12px ${r.color}` }} /> : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: r.color, boxShadow: `0 0 12px ${r.color}` }} />
            {r.name}
            {!r.enabled ? <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-normal text-muted">已暂停</span> : null}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-soft">{r.focus}</p>
        </div>
        {token ? (
          <button type="button" onClick={onEdit} className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink">
            编辑
          </button>
        ) : null}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 font-mono text-xs">
        <div>
          <dt className="text-faint">话题</dt>
          <dd className="mt-0.5 text-base text-ink">{r.topics}</dd>
        </div>
        <div>
          <dt className="text-faint">每轮约</dt>
          <dd className="mt-0.5 text-base text-ink">{usd(r.estCostMicro)}</dd>
        </div>
        <div>
          <dt className="text-faint">每月约</dt>
          <dd className="mt-0.5 text-base text-ink">{usd(monthlyCost(r.estCostMicro, r.intervalMin))}</dd>
        </div>
      </dl>
      <ul className="mt-4 flex flex-wrap gap-1.5">
        {r.queries.map((q, i) => (
          <li key={i} className="flex max-w-full items-center gap-1.5 rounded-md border border-line bg-void/60 px-2 py-1 font-mono text-[11px] text-soft">
            <span aria-hidden className={clsx("size-1.5 shrink-0 rounded-full", platformDot[q.platform])} />
            <span className="truncate">{q.platform === "reddit" ? `r/${q.query}` : q.query}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
        <span className="font-mono">
          {scanning ? <span className="text-mint">扫描中…</span> : last ? `上一轮 ${ago(last.finishedAt, now)} · ${last.posts} 帖 → ${last.topics} 话题` : "还没扫过"}
          {!scanning && r.nextAt && r.enabled ? ` · 下一轮 ${until(r.nextAt, now)}` : ""}
        </span>
        {token && ready ? (
          <button type="button" disabled={scanning} onClick={scan} className="rounded-lg border border-mint/40 px-3 py-1.5 text-mint hover:bg-mint/10 disabled:opacity-40">
            ⟳ 立即扫描
          </button>
        ) : null}
      </div>
      {msg ? <p className="mt-2 text-xs text-ember">{msg}</p> : null}
    </li>
  );
}

export function RadarManager({ overview }: { overview: Overview }) {
  const token = useToken();
  const [editing, setEditing] = useState<RadarDraft | null>(null);
  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {token ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-mint">● 已解锁编辑</span>
            <button type="button" onClick={() => writeToken("")} className="text-muted hover:text-ink">
              锁定
            </button>
          </div>
        ) : (
          <div className="flex-1">
            <Unlock enabled={overview.adminEnabled} />
          </div>
        )}
        {token ? (
          <button type="button" onClick={() => setEditing(emptyDraft())} className="rounded-lg bg-mint px-4 py-2 text-sm font-medium text-void hover:brightness-110">
            + 新建关注面
          </button>
        ) : null}
      </div>
      <ul className="mt-6 grid gap-4 lg:grid-cols-2">
        {overview.radars.map((r) => (
          <RadarCard key={r.id} r={r} now={overview.now} token={token} ready={overview.ready} onEdit={() => setEditing(draftFrom(r))} />
        ))}
      </ul>
      {editing ? <Editor initial={editing} token={token} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
