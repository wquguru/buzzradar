import Link from "next/link";
import { Logo } from "@/components/Shell";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <Logo className="mx-auto size-14 text-faint" />
      <h1 className="mt-5 text-2xl font-semibold">雷达上没有这个信号</h1>
      <p className="mt-2 text-sm text-soft">这个话题可能已经冷却下榜，或者链接写错了。</p>
      <Link href="/" className="mt-6 inline-flex rounded-lg border border-accent/40 px-4 py-2 text-sm text-accent hover:bg-accent/10">
        回到雷达
      </Link>
    </div>
  );
}
