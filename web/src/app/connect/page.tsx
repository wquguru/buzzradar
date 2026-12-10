import type { Metadata } from "next";
import { headers } from "next/headers";
import { CopyButton } from "@/components/CopyButton";

export const metadata: Metadata = { title: "接入" };

function Code({ code }: { code: string }) {
  return (
    <div className="group relative mt-3 overflow-hidden rounded-xl border border-line bg-void">
      <pre className="overflow-x-auto p-4 pr-20 font-mono text-[12.5px] leading-relaxed text-soft">{code}</pre>
      <CopyButton text={code} className="absolute right-2 top-2 bg-void" />
    </div>
  );
}

function Way({ n, title, who, children }: { n: string; title: string; who: string; children: React.ReactNode }) {
  return (
    <section className="panel relative overflow-hidden p-5 sm:p-6">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-sm text-mint">{n}</span>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      <p className="mt-1 text-sm text-muted">{who}</p>
      <div className="mt-3 text-sm leading-relaxed text-soft">{children}</div>
    </section>
  );
}

export default async function ConnectPage() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const base = `${proto}://${host}`;

  return (
    <div className="mx-auto max-w-4xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
      <div className="font-mono text-[11px] tracking-[0.25em] text-mint">CONNECT</div>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">四种用法</h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-soft">同一份雷达数据，网页给人看，Skill 给 Agent 用，API 接你自己的工作流，命令行适合定时任务。</p>

      <div className="mt-8 grid gap-4">
        <Way n="01" title="网页" who="给自己和团队：每天打开看一眼">
          <p>就是你现在看的这个站。首页是此刻在热的话题，「爆点记录」是过去 14 天的复盘，「关注面」里增删你要盯的领域。</p>
        </Way>

        <Way n="02" title="Agent Skill" who="给 Claude Code、Codex、Cursor：让 Agent 替你找选题">
          <p>把下面这句发给你的 Agent，它会装好 Skill，并把雷达地址记下来：</p>
          <Code code={`请安装爆点雷达 Skill：把仓库里的 skill/buzzradar 复制到 ~/.claude/skills/buzzradar，雷达地址是 ${base}`} />
          <p className="mt-3">之后直接问「今天 AI 创作圈什么在爆？给我三个能写的角度」，Agent 会读雷达、挑话题、附上证据链接。</p>
        </Way>

        <Way n="03" title="HTTP API" who="给自动化：飞书机器人、n8n、日报脚本">
          <p>Markdown 摘要，适合直接塞进提示词或群消息：</p>
          <Code code={`curl -s ${base}/api/digest.md`} />
          <p className="mt-3">JSON 热榜（可按关注面和类型筛）与单个话题详情：</p>
          <Code code={`curl -s "${base}/api/board?radar=ai-creation&kind=launch"\ncurl -s ${base}/api/topics/<id>`} />
          <p className="mt-3">改关注面、立即扫描需要管理口令：</p>
          <Code code={`curl -X POST ${base}/api/radars/ai-models/scan \\\n  -H "Authorization: Bearer $BUZZRADAR_ADMIN_TOKEN"`} />
        </Way>

        <Way n="04" title="命令行" who="给服务器上的定时任务">
          <Code code={`docker compose exec server buzzradar digest      # 打印当前热榜\ndocker compose exec server buzzradar scan ai-coding  # 立即扫一个关注面`} />
        </Way>
      </div>
    </div>
  );
}
