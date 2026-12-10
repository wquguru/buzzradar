"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clock, until } from "@/lib/format";

function useNow(intervalMs: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function AutoRefresh({ everyMs }: { everyMs: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(id);
  }, [router, everyMs]);
  return null;
}

export function LiveStatus({ updatedAt, nextAt, scanning, demo, ready }: { updatedAt: number; nextAt: number; scanning: boolean; demo: boolean; ready: boolean }) {
  const now = useNow(15_000);
  const live = ready || demo;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] tracking-wide text-muted">
      <span className={clsx("inline-flex items-center gap-2 rounded-full border px-2.5 py-1", live ? "border-mint/30 text-mint" : "border-line text-muted")}>
        <span className="relative flex size-2">
          {live ? <span className="absolute inline-flex size-full animate-ping-slow rounded-full bg-mint" /> : null}
          <span className={clsx("relative inline-flex size-2 rounded-full", live ? "bg-mint" : "bg-faint")} />
        </span>
        {scanning ? "SCANNING" : demo ? "DEMO" : live ? "LIVE" : "IDLE"}
      </span>
      {updatedAt ? <span>{clock(updatedAt)} 更新</span> : <span>等待第一轮扫描</span>}
      {nextAt && now ? <span>下一轮 {until(nextAt, now)}</span> : null}
    </div>
  );
}
