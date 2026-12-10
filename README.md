<p align="center">
  <img src="docs/icon.png" width="128" height="128" alt="爆点雷达 icon">
</p>

<h1 align="center">爆点雷达 BuzzRadar</h1>

<p align="center">自部署的社媒爆点雷达：每隔几小时扫一遍 X、TikTok、Reddit、YouTube，告诉你此刻什么在爆、还在不在升温，以及今天能写的角度。</p>

<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a></p>

<p align="center">
  <a href="https://buzzradar.wqu.guru"><img src="https://img.shields.io/badge/Live-buzzradar.wqu.guru-FF2D87?style=for-the-badge&labelColor=0B0B0F" alt="Live" height="36"></a>
  <a href="#快速开始"><img src="https://img.shields.io/badge/Deploy-docker%20compose%20up-7CFFB2?style=for-the-badge&labelColor=0B0F0D" alt="Deploy" height="36"></a>
  <a href="skill/buzzradar/SKILL.md"><img src="https://img.shields.io/badge/Agent-Skill-FF7AD9?style=for-the-badge&labelColor=0B0F0D" alt="Agent Skill" height="36"></a>
  <a href="https://monid.ai?fpr=wquguru-42ac53"><img src="https://img.shields.io/badge/Data-Monid-111111?style=for-the-badge&labelColor=0B0B0F" alt="Data by Monid" height="36"></a>
  <a href="https://x.com/wquguru"><img src="https://img.shields.io/badge/Follow-@wquguru-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow @wquguru on X" height="36"></a>
</p>

<p align="center">⭐ 如果它帮你早一步发现了选题，点个 star，让更多做内容的人找到它。</p>

<p align="center">
  <img src="docs/media/demo.gif" width="800" alt="首页是一条热度河流图，每条彩带是一个话题；鼠标移上去看话题，⌘K 搜到 Mosaic 进入话题页看曲线、复制选题简报，再翻到 14 天爆点记录">
</p>

<p align="center"><sub>三个关注面、45 个话题、一轮扫描 $0.005。每个话题都有热度、48 小时增长、可写角度和能点开的原帖。</sub></p>

## 快速开始

没有任何 key，先看演示数据：

```sh
git clone https://github.com/wquguru/buzzradar && cd buzzradar
make demo          # 等价于 docker compose -f compose.yaml -f deploy/compose.demo.yaml up -d --build
open http://localhost:3000
```

接上真实数据，只要两个 key：

```sh
cp .env.example .env      # 填 MONID_API_KEY、BUZZRADAR_LLM_API_KEY、BUZZRADAR_ADMIN_TOKEN
make up                   # docker compose up -d --build --wait
```

还没有 Monid key？[在 Monid 注册](https://monid.ai?fpr=wquguru-42ac53)，社媒采集全靠它（链接带推荐码）。

首轮扫描在启动后一分钟内开始，四个默认关注面（模型与产品、AI 创作、AI 编程与 Agent、FDE 前线部署）各跑一遍约 3 分钟。

放到公网不用开端口：在 Cloudflare Zero Trust 建一条 tunnel，public hostname 指向 `http://web:3000`，把 token 填进 `.env` 的 `CLOUDFLARE_TUNNEL_TOKEN`，然后 `make tunnel`。

<details><summary>不用 Docker 本地跑</summary>

需要 Go 1.26、Node 26、pnpm 11。

```sh
cd server && BUZZRADAR_DEMO=1 go run ./cmd/buzzradar      # :8080
cd web && pnpm install && pnpm dev                         # :3000
```

真实数据把 `BUZZRADAR_DEMO=1` 换成 `MONID_API_KEY=... BUZZRADAR_LLM_API_KEY=... BUZZRADAR_ADMIN_TOKEN=...`。

</details>

你会得到：

- 一个热门首页：顶部是热度河流图，每条彩带是一个话题，越宽越热，点一下直接进话题；下面是最热话题的曲线和证据、「正在冒头」榜单和按热度排好的话题卡片（热度、48 小时增长、走势）。⌘K 随时搜话题。证据帖、平台分布都用 X / TikTok / Reddit / YouTube 的官方标识，每个关注面有自己的图标（15 个手绘图标可选）。势头（新起 / 升温 / 平稳 / 降温）按热度快照算，不靠模型拍脑袋。
- 每个话题一页：一句话是什么、可写角度、热度曲线、按互动排序的证据帖，一键复制选题简报。
- 爆点记录：过去 14 天每次冒头的话题，什么时候出现、热到多高、热了多久。
- 一个 Agent Skill 和一份 Markdown 摘要接口，让 Claude Code / Codex 直接替你读雷达。

## 适用场景

| 场景 | 例子 | 得到什么 |
|---|---|---|
| 每天找选题 | 早上打开雷达，看「正在冒头」 | 3–5 个还在升温的话题，每个带可写角度和原帖链接 |
| 追一个领域 | 新建关注面「AI 视频」：`(Sora OR Veo OR Kling) min_faves:300` + `r/aivideo` | 首页多一个分类标签，按自己的节奏扫 |
| 判断还能不能追 | 打开话题页看热度曲线 | 峰值在哪、是不是已经降温，别在退潮时才发 |
| 复盘 | 翻爆点记录 | 哪些事热了两天以上，哪个平台先起来 |
| 交给 Agent | 对 Claude Code 说「今天什么在爆，给我三个角度」 | Skill 读 `/api/digest.md`，按证据回答 |

## 截图

<table>
<tr>
<td width="50%" valign="top"><img src="docs/media/home.png"><br><b>热门</b> · 热度河流图，每条彩带是一个话题</td>
<td width="50%" valign="top"><img src="docs/media/board.png"><br><b>最热话题</b> · 曲线、证据帖，右侧「正在冒头」</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/media/topic.png"><br><b>话题页</b> · 热度曲线、证据帖、可写角度和一键简报</td>
<td width="50%" valign="top"><img src="docs/media/palette.png"><br><b>⌘K</b> · 任何页面都能搜话题、跳页面</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/media/timeline.png"><br><b>爆点记录</b> · 每天冒出几个话题，热到多高、热了多久</td>
<td width="50%" valign="top"><img src="docs/media/radars.png"><br><b>关注面</b> · 搜索、节奏、每轮与每月预估花费</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/media/editor.png"><br><b>编辑关注面</b> · 选图标和颜色，每条搜索点平台标识切换</td>
<td width="50%" valign="top"><img src="docs/media/connect.png"><br><b>接入</b> · Skill、API、CLI</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/media/real-home.png"><br><b>真实数据</b> · 第一轮扫描后的首页，58 个话题；河流图的时间窗随数据自动伸缩</td>
<td width="50%" valign="top"><img src="docs/media/mobile-home.png" width="260"> <img src="docs/media/mobile-topic.png" width="260"><br><b>手机</b> · 底部导航，图表自适应宽度</td>
</tr>
</table>

## 原理

```mermaid
flowchart LR
  A[关注面<br/>搜索 + 关心什么] --> B[Monid 采集<br/>X / TikTok / Reddit / YouTube]
  B --> C[过滤<br/>互动门槛 · 排除词 · 72h 内]
  C --> D[模型归并<br/>话题 · 摘要 · 可写角度]
  D --> E[打分<br/>热度 · 峰值 · 势头]
  E --> F[(SQLite)]
  F --> G[网页 / Skill / API / CLI]
```

1. 每个关注面是一组平台搜索加一句「我关心什么」。到点后并发调用 [Monid](https://monid.ai?fpr=wquguru-42ac53)：Reddit、TikTok 先走免费接口，失败再回落付费；X 用高级搜索语法按热门排序。
2. 按平台互动门槛、排除词和时效过滤，最多留 140 条候选。
3. 模型（默认 OpenRouter 上的 `qwen/qwen3.7-flash`，任何 OpenAI 兼容接口都行）把帖子归进已有话题或开新话题，写摘要和 15–40 字的可写角度。输出不合格会重试一次，仍不合格就丢弃这一轮。
4. 热度和势头是确定性的：帖子分 = log10(互动) × 时间衰减（36 小时），话题热度 = 前 8 帖之和 × 跨平台和多作者加成；和 5 小时前的快照比，涨 15% 算升温，跌 20% 算降温。
5. 数据只在你自己的 SQLite 里，保留 30 天。

## 常见问题

<details>
<summary>和 X 趋势、Google Trends、各种热榜有什么区别？</summary>

那些是全站的、通用的，而且看不到证据。爆点雷达只看你定义的领域，每个话题都能点到原帖，还会给出「今天能写什么」。代价是它只覆盖你写进关注面的搜索，搜索没覆盖到的爆点它看不见。

</details>

<details>
<summary>要花多少钱？</summary>

实测三个关注面每 3 小时一轮，一轮 Monid 合计约 $0.005，一个月约 $1.2；加上 FDE 关注面约 $1.6。模型费用另算，默认的 qwen3.7-flash 很便宜。`BUZZRADAR_BUDGET_USD`（默认 3）是每月付费调用上限，到了只跑免费接口。关注面页面会给出每轮和每月的预估。

</details>

<details>
<summary>需要哪些 key？</summary>

- `MONID_API_KEY`：[monid.ai](https://monid.ai?fpr=wquguru-42ac53) 注册即有免费额度。
- `BUZZRADAR_LLM_API_KEY`：OpenRouter 或任何 OpenAI 兼容接口（配 `BUZZRADAR_LLM_BASE_URL` 和 `BUZZRADAR_LLM_MODEL`）。
- `BUZZRADAR_ADMIN_TOKEN`：自己定一个，用来在网页上改关注面、手动触发扫描。不设就只读。

</details>

<details>
<summary>能放到公网吗？</summary>

可以。默认只绑定 127.0.0.1，改 `BUZZRADAR_BIND=0.0.0.0` 或放在反向代理后面。读接口是公开的，写接口都要管理口令。

</details>

<details>
<summary>摘要可信吗？</summary>

摘要记录的是「大家在聊什么」，不等于事实成立。小模型偶尔会把两件事安到一起，所以每个话题都附原帖。写之前点开证据看一眼。

</details>

## 开发

```sh
make hooks     # 装 pre-commit：拦注释、gofmt、eslint
make verify    # build + test(-race) + golangci-lint + eslint + knip + 无注释检查
```

代码里不写注释，意图靠命名、类型和测试表达，`tools/nocomment` 在 pre-commit 和 CI 里把关。分层和约定见 [AGENTS.md](AGENTS.md)。

## 路线图

- 关注面模板库（独立开发、AI 视频、加密、游戏）
- 话题升温时推送到 Telegram / 邮件
- 同一话题跨关注面合并

## 社区

- 问题和想法：[GitHub Issues](https://github.com/wquguru/buzzradar/issues)
- 更新和后续：X [@wquguru](https://x.com/wquguru)

## 致谢

- [Monid](https://monid.ai?fpr=wquguru-42ac53)：一个 key 调遍社媒数据接口
- [Next.js](https://nextjs.org)、[Tailwind CSS](https://tailwindcss.com)、[modernc.org/sqlite](https://gitlab.com/cznic/sqlite)

## License

[MIT](LICENSE)
