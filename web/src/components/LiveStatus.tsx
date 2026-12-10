"use client";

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
  const label = scanning ? "正在扫描" : demo ? "演示数据" : live ? "实时" : "未开始";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
        <span className="relative flex size-2">
          {live ? <span className="absolute inline-flex size-full animate-pulse-dot rounded-full bg-down" /> : null}
          <span className={live ? "relative inline-flex size-2 rounded-full bg-down" : "relative inline-flex size-2 rounded-full bg-faint"} />
        </span>
        {label}
      </span>
      {updatedAt ? <span className="tabular">{clock(updatedAt)} 更新</span> : <span>等待第一轮扫描</span>}
      {nextAt && now ? <span className="tabular">下一轮 {until(nextAt, now)}</span> : null}
    </div>
  );
}
