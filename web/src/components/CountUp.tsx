"use client";

import { useEffect, useState } from "react";
import { compact, usd } from "@/lib/format";

const formats = {
  int: (n: number) => Math.round(n).toLocaleString("en-US"),
  compact: (n: number) => compact(n),
  usd: (n: number) => usd(Math.round(n)),
};

export function CountUp({ value, format = "int", ms = 1400 }: { value: number; format?: keyof typeof formats; ms?: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const f = Math.min(1, (t - start) / ms);
      setShown(value * (1 - Math.pow(1 - f, 3)));
      if (f < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <span className="tabular">{formats[format](shown)}</span>;
}
