import clsx from "clsx";
import Link from "next/link";
import { compact } from "@/lib/format";
import { platformDot, platformLabel } from "@/lib/labels";
import type { Topic } from "@/lib/types";

export function Ticker({ topics }: { topics: Topic[] }) {
  const items = topics.flatMap((t) => t.top.slice(0, 2).map((p) => ({ topic: t, post: p }))).slice(0, 16);
  if (items.length === 0) return null;
  const loop = [...items, ...items];
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-panel/50 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-label="最新高互动帖子">
      <ul className="flex w-max animate-marquee gap-8 py-3 pl-8 hover:[animation-play-state:paused]">
        {loop.map(({ topic, post }, i) => (
          <li key={`${post.id}-${i}`} aria-hidden={i >= items.length} className="shrink-0">
            <Link href={`/t/${topic.id}`} tabIndex={i >= items.length ? -1 : undefined} className="flex items-center gap-2 text-xs text-muted hover:text-ink">
              <span className={clsx("size-1.5 rounded-full", platformDot[post.platform])} />
              <span className="text-soft">{platformLabel[post.platform]}</span>
              <span className="font-mono text-faint">♥ {compact(post.likes)}</span>
              <span className="max-w-72 truncate">{post.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
