"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Board, Topic } from "@/lib/types";
import { RadarIcon } from "./Icons";

interface Item {
  id: string;
  label: string;
  hint: string;
  href: string;
  color?: string;
  icon?: string;
  radar?: string;
  score?: number;
}

const pages: Item[] = [
  { id: "p-home", label: "热门", hint: "页面", href: "/" },
  { id: "p-timeline", label: "爆点记录", hint: "页面", href: "/timeline" },
  { id: "p-radars", label: "关注面", hint: "页面", href: "/radars" },
  { id: "p-connect", label: "接入：Skill、API、CLI", hint: "页面", href: "/connect" },
];

export function match(items: Item[], q: string): Item[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return items;
  return items.filter((it) => terms.every((t) => `${it.label} ${it.hint}`.toLowerCase().includes(t)));
}

function toItems(topics: Topic[]): Item[] {
  return topics.map((t) => ({ id: t.id, label: t.title, hint: `${t.radarName} · ${t.summary}`, href: `/t/${t.id}`, color: t.radarColor, icon: t.radarIcon, radar: t.radarName, score: t.score }));
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [topics, setTopics] = useState<Item[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const loaded = useRef(0);

  const show = useCallback(() => {
    setOpen(true);
    setQ("");
    setSel(0);
    if (loaded.current && Date.now() - loaded.current < 60_000) return;
    loaded.current = Date.now();
    fetch("/api/board")
      .then((r) => (r.ok ? (r.json() as Promise<Board>) : null))
      .then((b) => b && setTopics(toItems(b.topics)))
      .catch(() => {
        loaded.current = 0;
        setTopics([]);
      });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) setOpen(false);
        else show();
      }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => show();
    window.addEventListener("keydown", onKey);
    window.addEventListener("buzzradar:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("buzzradar:palette", onOpen);
    };
  }, [open, show]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const results = useMemo(() => [...match(topics, q).slice(0, 8), ...match(pages, q)], [topics, q]);

  function go(it: Item | undefined) {
    if (!it) return;
    setOpen(false);
    router.push(it.href);
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/25 px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="搜索话题">
      <div className="w-full max-w-xl animate-fade overflow-hidden rounded-2xl border border-line bg-panel shadow-lift" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg viewBox="0 0 20 20" className="size-4 shrink-0 fill-none stroke-muted" strokeWidth="2" aria-hidden>
            <circle cx="9" cy="9" r="6" />
            <path d="m14 14 4 4" strokeLinecap="round" />
          </svg>
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(s + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(s - 1, 0));
              } else if (e.key === "Enter") {
                go(results[sel]);
              }
            }}
            placeholder="搜话题、关注面或页面…"
            className="h-14 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
          />
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-muted">esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 ? <li className="px-3 py-8 text-center text-sm text-muted">没有匹配的话题</li> : null}
          {results.map((it, i) => (
            <li key={it.id}>
              <button
                type="button"
                onMouseEnter={() => setSel(i)}
                onClick={() => go(it)}
                className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === sel ? "bg-raised" : "")}
              >
                {it.color ? <RadarIcon name={it.radar ?? ""} color={it.color} icon={it.icon} size="sm" /> : <span className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-raised text-xs text-muted">↗</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{it.label}</span>
                  <span className="block truncate text-xs text-muted">{it.hint}</span>
                </span>
                {it.score !== undefined ? <span className="text-sm font-semibold text-accent tabular">{it.score}</span> : null}
                {i === sel ? <span className="text-xs text-faint">↵</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function PaletteButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("buzzradar:palette"))}
      className={clsx("inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-1.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-ink", className)}
    >
      <svg viewBox="0 0 20 20" className="size-3.5 fill-none stroke-current" strokeWidth="2" aria-hidden>
        <circle cx="9" cy="9" r="6" />
        <path d="m14 14 4 4" strokeLinecap="round" />
      </svg>
      搜索话题
      <kbd className="ml-2 rounded-md bg-raised px-1.5 text-[11px] font-medium text-soft">⌘K</kbd>
    </button>
  );
}
