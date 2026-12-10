import { ago } from "@/lib/format";
import { platformDot, platformLabel } from "@/lib/labels";
import type { Post } from "@/lib/types";
import { PostMetrics } from "./bits";
import clsx from "clsx";

export function PostItem({ post, now }: { post: Post; now: number }) {
  return (
    <li>
      <a href={post.url} target="_blank" rel="noopener noreferrer nofollow" className="group block rounded-xl border border-line bg-panel/60 p-4 transition-colors hover:border-line-strong hover:bg-raised/70">
        <div className="flex items-center gap-2 text-xs">
          <span aria-hidden className={clsx("size-1.5 rounded-full", platformDot[post.platform])} />
          <span className="font-medium text-soft">{platformLabel[post.platform]}</span>
          <span className="truncate text-muted">
            @{post.author}
            {post.community ? ` · r/${post.community}` : ""}
          </span>
          <span className="ml-auto shrink-0 font-mono text-faint">{ago(post.postedAt, now)}</span>
        </div>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink/90 group-hover:text-ink">{post.text}</p>
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <PostMetrics likes={post.likes} shares={post.shares} comments={post.comments} views={post.views} platform={post.platform} />
          <span aria-hidden className="text-xs text-faint transition-colors group-hover:text-mint">
            原帖 ↗
          </span>
        </div>
      </a>
    </li>
  );
}
