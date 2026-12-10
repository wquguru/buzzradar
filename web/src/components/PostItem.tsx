import { ago } from "@/lib/format";
import { platformLabel } from "@/lib/labels";
import type { Post } from "@/lib/types";
import { PostMetrics } from "./bits";
import { PlatformIcon } from "./Icons";

export function PostItem({ post, now }: { post: Post; now: number }) {
  return (
    <li>
      <a href={post.url} target="_blank" rel="noopener noreferrer nofollow" className="group -mx-3 flex gap-4 rounded-xl px-3 py-4 transition-colors hover:bg-raised">
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-panel" title={platformLabel[post.platform]}>
          <PlatformIcon platform={post.platform} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 text-[13px]">
            <span className="font-semibold text-ink">{post.authorName || post.author}</span>
            <span className="text-muted">
              @{post.author}
              {post.community ? ` · r/${post.community}` : ""}
            </span>
            <span className="text-faint">· {ago(post.postedAt, now)}</span>
          </div>
          <p className="mt-1 line-clamp-3 text-[15px] leading-relaxed text-soft">{post.text}</p>
          <div className="mt-2">
            <PostMetrics likes={post.likes} shares={post.shares} comments={post.comments} views={post.views} platform={post.platform} />
          </div>
        </div>
        <span aria-hidden className="shrink-0 self-center text-sm text-faint group-hover:text-accent">
          ↗
        </span>
      </a>
    </li>
  );
}
