"use client";

import clsx from "clsx";
import { useState } from "react";

export function CopyButton({ text, label = "复制", className, primary }: { text: string; label?: string; className?: string; primary?: boolean }) {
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
        "shrink-0 rounded-lg font-medium transition-colors",
        primary ? "px-4 py-2.5 text-[15px]" : "border px-2.5 py-1 text-xs",
        primary && (done ? "bg-up text-white" : "bg-accent text-white hover:bg-accent-strong"),
        !primary && (done ? "border-up/40 bg-up-soft text-up" : "border-line text-soft hover:border-line-strong hover:text-ink"),
        className,
      )}
    >
      {done ? "已复制 ✓" : label}
    </button>
  );
}
