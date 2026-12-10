"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "雷达", glyph: "◎", match: (p: string) => p === "/" || p.startsWith("/t/") },
  { href: "/timeline", label: "爆点记录", glyph: "▦", match: (p: string) => p.startsWith("/timeline") },
  { href: "/radars", label: "关注面", glyph: "◇", match: (p: string) => p.startsWith("/radars") },
  { href: "/connect", label: "接入", glyph: "⌘", match: (p: string) => p.startsWith("/connect") },
];

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
      <path d="M16 16 L16 2 A14 14 0 0 1 28.1 9 Z" fill="currentColor" fillOpacity="0.3" />
      <circle cx="16" cy="16" r="2.4" fill="currentColor" />
      <circle cx="23" cy="8.6" r="2" fill="currentColor" />
    </svg>
  );
}

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-void/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-mint">
          <Logo className="size-7 drop-shadow-[0_0_8px_var(--color-mint)]" />
          <span className="text-[15px] font-semibold tracking-wide text-ink">
            爆点雷达
            <span className="ml-2 hidden font-mono text-[11px] font-normal tracking-[0.2em] text-muted sm:inline">BUZZRADAR</span>
          </span>
        </Link>
        <nav aria-label="主导航" className="hidden flex-1 justify-end gap-1 sm:flex">
          {links.map((l) => {
            const on = l.match(path);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={clsx(
                  "relative shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors",
                  on ? "bg-raised text-ink" : "text-muted hover:bg-panel hover:text-soft",
                )}
              >
                {l.label}
                {on ? <span aria-hidden className="absolute inset-x-3 -bottom-[11px] h-px bg-mint shadow-[0_0_8px_var(--color-mint)]" /> : null}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-20 border-t border-line/70 pb-16 sm:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span>爆点雷达 · 盯住 X、TikTok、Reddit、YouTube 上正在爆的事</span>
        <span className="font-mono">数据经 Monid 采集 · 话题由模型归并 · 热度与势头按互动计算</span>
      </div>
    </footer>
  );
}

export function MobileTabs() {
  const path = usePathname();
  return (
    <nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden">
      <ul className="grid grid-cols-4">
        {links.map((l) => {
          const on = l.match(path);
          return (
            <li key={l.href}>
              <Link href={l.href} aria-current={on ? "page" : undefined} className={clsx("flex flex-col items-center gap-0.5 py-2.5 text-[11px]", on ? "text-mint" : "text-muted")}>
                <span aria-hidden className={clsx("text-base leading-none", on && "drop-shadow-[0_0_6px_var(--color-mint)]")}>
                  {l.glyph}
                </span>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
