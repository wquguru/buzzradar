"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PaletteButton } from "./CommandPalette";
import { Logo } from "./Logo";

const links = [
  { href: "/", label: "热门", match: (p: string) => p === "/" || p.startsWith("/t/") },
  { href: "/timeline", label: "爆点记录", match: (p: string) => p.startsWith("/timeline") },
  { href: "/radars", label: "关注面", match: (p: string) => p.startsWith("/radars") },
  { href: "/connect", label: "接入", match: (p: string) => p.startsWith("/connect") },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 rounded-2xl border border-line/80 bg-void/75 px-3 shadow-card backdrop-blur-xl sm:px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <Logo className="size-8" />
          <span className="display text-[17px] font-semibold text-ink">爆点雷达</span>
        </Link>
        <nav aria-label="主导航" className="hidden items-center gap-1 sm:flex">
          {links.map((l) => {
            const on = l.match(path);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={clsx("rounded-lg px-3 py-1.5 text-[15px] font-medium transition-colors", on ? "bg-raised text-ink" : "text-muted hover:text-ink")}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <PaletteButton className="hidden md:inline-flex" />
          <a href="https://github.com/wquguru/buzzradar" className="hidden rounded-xl bg-ink px-3.5 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-85 sm:inline-flex">
            GitHub
          </a>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-subtle pb-16 sm:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span className="flex items-center gap-2">
          <Logo className="size-5" />
          爆点雷达 · X、TikTok、Reddit、YouTube 上正在爆的事
        </span>
        <span>数据经 Monid 采集 · 话题由模型归并 · 热度与势头按互动计算</span>
      </div>
    </footer>
  );
}

export function MobileTabs() {
  const path = usePathname();
  return (
    <nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden">
      <ul className="grid grid-cols-4">
        {links.map((l) => {
          const on = l.match(path);
          return (
            <li key={l.href}>
              <Link href={l.href} aria-current={on ? "page" : undefined} className={clsx("flex h-14 items-center justify-center text-[13px] font-medium", on ? "text-accent" : "text-muted")}>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
