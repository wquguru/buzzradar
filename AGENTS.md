# buzzradar

自部署的社媒爆点雷达：Go 后端（`server/`，SQLite）+ Next.js 前端（`web/`）+ Agent Skill（`skill/buzzradar/`）。

## 规则

- 代码里不写注释（Go、TS、CSS、SQL 都不行）。意图靠命名、类型和测试表达。`tools/nocomment` 在 pre-commit 和 `make lint` 里把关；`make hooks` 装好钩子。
- 改完跑 `make verify`（build + test + lint）。Go 测试带 `-race`；前端是 vitest + eslint（零警告）+ knip（不留未用导出）。
- 前端颜色只用 `web/src/app/globals.css` 的 `@theme` token，eslint 会拦方括号里的颜色字面量。雷达自己的颜色来自数据，走 `style`。
- 后端分层：`model` 纯类型；`score` 只做确定性计算；`collect` 拼 Monid 请求、归一化输出；`group` 管提示词和解析；`scan` 编排一轮；`store` 是唯一碰 SQLite 的包；`api` 只依赖 store / scan / score。
- 新加迁移按序号放 `server/internal/store/migrations/`，只追加不改旧文件。
- 热度与势头必须是确定性的（`score` 包），不要交给模型判断。模型只做归并、摘要和角度。
- 外部调用都要有测试替身：Monid 走 `scan.Runner` 接口，模型走 `llm.Completer`。

## 常用

| 做什么 | 命令 |
|---|---|
| 本地演示数据 | `cd server && BUZZRADAR_DEMO=1 go run ./cmd/buzzradar` + `cd web && pnpm dev` |
| 立即扫一个关注面 | `go run ./cmd/buzzradar scan ai-models`（需要 `MONID_API_KEY` 与模型 key） |
| 打印热榜 | `go run ./cmd/buzzradar digest` |
| 容器 | `make up` / `make demo` / `make logs` |
