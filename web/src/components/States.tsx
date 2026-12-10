import Link from "next/link";
import { Logo } from "./Shell";

export function Unreachable() {
  return (
    <div className="panel mx-auto mt-16 max-w-xl p-8 text-center">
      <Logo className="mx-auto size-12 text-ember" />
      <h1 className="mt-4 text-xl font-semibold">雷达服务连不上</h1>
      <p className="mt-2 text-sm leading-relaxed text-soft">
        前端没能访问到后端 API。确认 server 容器在跑，或者检查 <code className="font-mono text-mint">BUZZRADAR_API_URL</code>。
      </p>
      <pre className="mt-5 overflow-x-auto rounded-xl border border-line bg-void p-4 text-left font-mono text-xs text-soft">docker compose ps{"\n"}docker compose logs server --tail 50</pre>
    </div>
  );
}

export function EmptyBoard({ ready }: { ready: boolean }) {
  return (
    <div className="panel p-8 text-center">
      <div className="mx-auto size-10 animate-pulse rounded-full border border-mint/40 bg-mint/10" />
      <h2 className="mt-4 text-lg font-semibold">{ready ? "第一轮扫描进行中" : "还没开始扫描"}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-soft">
        {ready ? "大约 3–5 分钟后，正在爆的话题会出现在这里。页面会自动刷新。" : "配好 MONID_API_KEY 和模型 key 就会自动开扫；想先看看效果，可以用演示数据启动。"}
      </p>
      {!ready ? (
        <Link href="/connect" className="mt-5 inline-flex rounded-lg border border-mint/40 px-4 py-2 text-sm text-mint hover:bg-mint/10">
          查看配置方法 →
        </Link>
      ) : null}
    </div>
  );
}
