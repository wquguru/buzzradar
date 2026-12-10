"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "热门", match: (p: string) => p === "/" || p.startsWith("/t/") },
  { href: "/timeline", label: "爆点记录", match: (p: string) => p.startsWith("/timeline") },
  { href: "/radars", label: "关注面", match: (p: string) => p.startsWith("/radars") },
  { href: "/connect", label: "接入", match: (p: string) => p.startsWith("/connect") },
];

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <path d="M7 21.5 L12.5 15 L16.5 18.5 L24.5 9.5" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24.5" cy="9.5" r="2.6" fill="white" />
    </svg>
  );
}

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-void/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <Logo className="size-8" />
          <span className="text-[17px] font-semibold tracking-tight text-ink">爆点雷达</span>
        </Link>
        <nav aria-label="主导航" className="hidden h-full items-stretch gap-6 sm:flex">
          {links.map((l) => {
            const on = l.match(path);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={clsx("relative flex items-center text-[15px] font-medium transition-colors", on ? "text-ink" : "text-muted hover:text-ink")}
              >
                {l.label}
                {on ? <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink" /> : null}
              </Link>
            );
          })}
        </nav>
        <a
          href="https://github.com/wquguru/buzzradar"
          className="ml-auto hidden rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-soft transition-colors hover:border-line-strong hover:text-ink sm:inline-flex"
        >
          GitHub
        </a>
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
