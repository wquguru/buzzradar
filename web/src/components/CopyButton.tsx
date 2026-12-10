"use client";

import clsx from "clsx";
import { useState } from "react";

export function CopyButton({ text, label = "复制", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      setDone(false);
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={clsx(
        "shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors",
        done ? "border-mint/50 bg-mint/10 text-mint" : "border-line text-muted hover:border-line-strong hover:text-ink",
        className,
      )}
    >
      {done ? "已复制 ✓" : label}
    </button>
  );
}
