import type { Metadata } from "next";
import { headers } from "next/headers";
import { CopyButton } from "@/components/CopyButton";
import { githubUrl, monidUrl } from "@/lib/links";

export const metadata: Metadata = { title: "接入" };

function Code({ code }: { code: string }) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl bg-ink">
      <div className="flex items-center justify-between border-b border-white/10 py-1.5 pl-4 pr-1.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
        </span>
        <CopyButton text={code} className="bg-panel" />
      </div>
      <pre className="no-scrollbar overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-white/85">{code}</pre>
    </div>
  );
}

function Way({ n, title, who, children }: { n: string; title: string; who: string; children: React.ReactNode }) {
  return (
    <section className="panel relative overflow-hidden p-5 sm:p-6">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-sm text-accent">{n}</span>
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
    <div className="mx-auto max-w-4xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
      <h1 className="display text-4xl font-semibold sm:text-5xl">五种用法</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">同一份雷达数据，网页给人看，Skill 给 Agent 用，API 接你自己的工作流，命令行适合定时任务。</p>

      <div className="mt-8 grid gap-4">
        <Way n="01" title="网页" who="给自己和团队：每天打开看一眼">
          <p>就是你现在看的这个站。首页是此刻在热的话题，「爆点记录」是过去 14 天的复盘，「关注面」里增删你要盯的领域。</p>
        </Way>

        <Way n="02" title="Agent Skill" who="给 Claude Code、Codex、Cursor：让 Agent 替你找选题">
          <p>把下面这句发给你的 Agent，它会从本站下载 Skill 装好，并把雷达地址记下来：</p>
          <Code code={`请安装爆点雷达 Skill：下载 ${base}/skill.md，存成你的 skills 目录下的 buzzradar/SKILL.md（Claude Code 是 ~/.claude/skills/buzzradar/SKILL.md）。雷达地址是 ${base}，记下来，之后读雷达都用它。`} />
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
        <Way n="05" title="自己部署一个" who="给想要自己的雷达、自己的关注面的人：一台机器 + 两个 key">
          <ol className="mt-1 space-y-3">
            <li className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">1</span>
              <div className="min-w-0 flex-1">
                <p>在 Monid 注册，拿一个 API key。X、TikTok、Reddit、YouTube 的采集都走它，三个关注面每 3 小时一轮，一个月大约 $1.2。</p>
                <a
                  href={monidUrl}
                  target="_blank"
                  rel="sponsored noopener"
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-transform hover:-translate-y-0.5"
                >
                  去 Monid 注册拿 key <span aria-hidden>↗</span>
                </a>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">2</span>
              <div className="min-w-0 flex-1">
                <p>再准备一个 OpenAI 兼容的模型 key（默认 OpenRouter 上的 qwen3.7-flash），填进 .env 启动：</p>
                <Code code={`git clone ${githubUrl} && cd buzzradar\ncp .env.example .env   # 填 MONID_API_KEY、BUZZRADAR_LLM_API_KEY\nmake up`} />
              </div>
            </li>
          </ol>
        </Way>
      </div>
    </div>
  );
}
