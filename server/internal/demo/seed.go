package demo

import (
	"context"
	"fmt"
	"math"
	"math/rand/v2"
	"strconv"
	"time"

	"github.com/wquguru/buzzradar/server/internal/collect"
	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/score"
	"github.com/wquguru/buzzradar/server/internal/store"
)

type curve int

const (
	curveNew curve = iota
	curveRising
	curveSteady
	curveCooling
)

type fixture struct {
	radar   string
	title   string
	summary string
	angle   string
	kind    model.Kind
	ageH    int
	curve   curve
	posts   int
	mix     []model.Platform
	lines   []string
	reach   float64
}

const hourMs = int64(3600 * 1000)

var fixtures = []fixture{
	{"ai-models", "Lumen-4 开源权重发布", "Lumen Labs 放出 Lumen-4 的 70B 开源权重，大家在比本地跑分和显存占用，有人在 Mac Studio 上跑通了 4bit 量化版。", "实测 Lumen-4 量化版在 Mac 上的速度和效果，给想本地部署的人看", model.KindLaunch, 4, curveNew, 24, []model.Platform{model.X, model.Reddit, model.YouTube}, []string{"Lumen-4 weights are out. 70B, Apache-2.0, and it beats last month's frontier on our eval suite.", "Running Lumen-4 Q4 on a Mac Studio: 18 tok/s, surprisingly coherent on long context.", "本地跑了一下 Lumen-4 的 4bit 版，中文能力比上一代好太多"}, 1.0},
	{"ai-models", "Aria 3 推理模型登顶 Atlas 榜", "Northwind 发布 Aria 3，在 Atlas Bench 推理榜排到第一；讨论集中在成本是否真比上一代低一半，以及榜单是否被针对性优化。", "把 Aria 3 和上一代放进同一道真实任务里对比，写一篇不看榜单的实测", model.KindLaunch, 16, curveRising, 31, []model.Platform{model.X, model.Reddit}, []string{"Aria 3 just took #1 on Atlas Bench reasoning. Price is half of Aria 2.", "Before you trust the Atlas jump: half the gain is on one subset.", "Aria 3 一出，榜单又洗牌了，价格也砍半"}, 0.92},
	{"ai-models", "Pebble 1.5 手机端小模型", "Pebble 1.5 是 3B 参数的端侧模型，演示里离线完成翻译和摘要；大家关心它能不能装进中端安卓机。", "做一期「旧手机能不能跑 Pebble 1.5」的实测", model.KindLaunch, 28, curveSteady, 12, []model.Platform{model.X, model.YouTube}, []string{"Pebble 1.5 runs fully offline on a 3-year-old Android. Translation + summary in under a second.", "Pebble 1.5 review: the best 3B model I've tried on device."}, 0.55},
	{"ai-models", "Kestrel AI 完成 1.2 亿美元 A 轮", "做企业智能体的 Kestrel AI 宣布 1.2 亿美元 A 轮，估值未公开；讨论集中在这个赛道是否已经过热。", "梳理今年智能体赛道的融资节奏，给想入局的创业者看", model.KindIndustry, 20, curveCooling, 9, []model.Platform{model.X}, []string{"Kestrel AI raises $120M Series A to build enterprise agents.", "Another nine-figure agent round. Is anyone asking about revenue?"}, 0.42},
	{"ai-models", "OpenField 新模型命名之争（传闻）", "传闻 OpenField 内部在讨论下一代模型是否跳过版本号，泄露截图未证实；社区主要在猜发布时间。", "汇总几次版本号跳跃的前例，做一条轻松的科普", model.KindDiscussion, 9, curveRising, 14, []model.Platform{model.X, model.Reddit}, []string{"Rumor: OpenField's next model skips straight to v7.", "Leaked slide (unverified) shows OpenField v7 naming."}, 0.6},
	{"ai-creation", "Prism Video 2 一镜到底长视频", "Prism Video 2 支持 60 秒一镜到底，创作者在比镜头连贯性和人物一致性，TikTok 上相关教程爆量。", "用同一段分镜分别跑 Prism Video 2 和上一代，做对比长图", model.KindLaunch, 5, curveNew, 28, []model.Platform{model.X, model.TikTok, model.YouTube}, []string{"Prism Video 2: one continuous 60s take, no cuts. This changes music videos.", "Tested Prism Video 2 for character consistency. 9/10.", "Prism Video 2 一镜到底 60 秒，人物居然不崩"}, 0.97},
	{"ai-creation", "《雾港》AI 短片破千万播放", "全 AI 制作的短片《雾港》在 TikTok 与 YouTube 播放破千万，作者公开了从分镜到配乐的完整工作流。", "拆解《雾港》的工作流，整理成一份能照抄的清单", model.KindWork, 30, curveSteady, 18, []model.Platform{model.TikTok, model.YouTube, model.X}, []string{"Fog Harbor — a fully AI-made short film. 10M views in two days.", "The Fog Harbor creator shared the whole pipeline. Thread.", "雾港这个 AI 短片的运镜是真的好"}, 0.85},
	{"ai-creation", "Mosaic 图层分解玩法刷屏", "Mosaic 新增「一键拆图层」，设计师把海报拆成可编辑图层再二次创作，X 上相关帖子集中在设计圈。", "给设计师写一份 Mosaic 拆图层的 5 分钟上手", model.KindLaunch, 12, curveRising, 21, []model.Platform{model.X, model.Reddit}, []string{"Mosaic can now split any poster into editable layers. Designers are going to love this.", "Tried Mosaic layer split on 20 posters. Works on 17."}, 0.74},
	{"ai-creation", "Tempo 翻唱挑战", "音乐模型 Tempo 的翻唱功能在 TikTok 发起挑战，大量用户用自己的声音翻唱经典曲目；版权讨论随之出现。", "做一期翻唱挑战的玩法和版权边界科普", model.KindDiscussion, 40, curveCooling, 15, []model.Platform{model.TikTok, model.X}, []string{"The #TempoCover challenge is everywhere on my feed.", "Fun until the label lawyers show up."}, 0.5},
	{"ai-coding", "Forge CLI 1.0 智能体发布", "终端智能体 Forge CLI 发布 1.0，支持多仓库重构和自动跑测试；开发者在比它和同类工具的 token 消耗。", "用同一个重构任务实测 Forge CLI 的 token 账单", model.KindLaunch, 3, curveNew, 19, []model.Platform{model.X, model.Reddit, model.YouTube}, []string{"Forge CLI 1.0 is out: multi-repo refactors, runs your tests, opens the PR.", "Forge CLI used 40% fewer tokens than my usual setup on the same refactor."}, 0.88},
	{"ai-coding", "独立开发者 48 小时做出记账 App", "一位独立开发者记录了用智能体 48 小时做完记账 App 并上架的过程，帖子里公开了提示词和收入截图。", "复盘这条帖子的工作流，写成「普通人也能抄」的版本", model.KindWork, 18, curveRising, 16, []model.Platform{model.X, model.Reddit}, []string{"I built and shipped a budgeting app in 48 hours with an agent. Here's every prompt.", "48 小时做完一个记账 App 上架，全程用 agent"}, 0.7},
	{"ai-coding", "Relay MCP 市场上线", "Relay 上线 MCP 插件市场，首批 200 个插件；讨论集中在权限隔离和恶意插件风险。", "列一份安装 MCP 插件前要检查的 5 件事", model.KindLaunch, 26, curveSteady, 11, []model.Platform{model.X}, []string{"Relay just launched an MCP marketplace with 200 servers.", "Before you install random MCP servers: check what they can read."}, 0.5},
	{"ai-coding", "Halcyon IDE 定价调整争议", "Halcyon IDE 把无限额度改成按量计费，老用户反弹明显；也有人认为新价格对轻度用户更便宜。", "算一笔账：不同使用强度下新旧价格谁更划算", model.KindDiscussion, 33, curveCooling, 13, []model.Platform{model.X, model.Reddit}, []string{"Halcyon IDE pricing change is rough for heavy users.", "Did the math: new Halcyon pricing is cheaper for 70% of users."}, 0.46},
	{"fde", "Lattice 一次开放 200 个 FDE 岗位", "AI 公司 Lattice 一次开放 200 个前线部署工程师岗位并公开薪资区间；讨论集中在 FDE 和解决方案工程师到底差在哪。", "对比 FDE、解决方案工程师、咨询顾问三种岗位的日常和薪资，写给想转岗的工程师", model.KindIndustry, 7, curveRising, 17, []model.Platform{model.X, model.Reddit, model.YouTube}, []string{"Lattice is hiring 200 forward deployed engineers. Comp bands are public.", "FDE vs solutions engineer: one ships code at the customer, the other ships slides.", "一次招 200 个 FDE，这个岗位真的要起来了"}, 0.81},
	{"fde", "「人人都在招 FDE」是不是泡沫", "一条「每家 AI 公司都在招 FDE」的帖子引发争论：有人认为这是产品不够好用的补丁，也有人说这是 AI 落地最短的路。", "写一篇「FDE 是补丁还是护城河」，带上三家公司的真实招聘要求", model.KindDiscussion, 2, curveNew, 11, []model.Platform{model.X, model.Reddit, model.TikTok}, []string{"Every AI startup is hiring FDEs. That tells you the product isn't self-serve yet.", "Hot take: forward deployed engineering is the moat, not the model.", "FDE 到底是不是换了名字的外包？"}, 0.66},
	{"fde", "FDE 驻场 90 天落地复盘", "一位 FDE 公开驻场 90 天帮制造业客户落地智能体的复盘：前两周只做数据清点，真正写代码的时间不到三成。", "把这份复盘整理成「FDE 驻场 90 天」检查清单", model.KindDiscussion, 22, curveSteady, 13, []model.Platform{model.X, model.YouTube}, []string{"90 days embedded at a manufacturer as an FDE. Week one was all spreadsheets.", "What I wish I knew before my first forward deployed engagement."}, 0.6},
}

var history = []struct {
	radar, title, summary string
	kind                  model.Kind
	daysAgo               int
	peak                  float64
}{
	{"ai-models", "Vela 2 多模态模型发布", "Vela 2 支持图像、音频、视频统一输入，发布当天成为讨论最多的模型。", model.KindLaunch, 3, 0.9},
	{"ai-models", "Atlas Bench 被指数据泄漏", "有研究者指出 Atlas Bench 部分题目出现在训练集里，榜单可信度引发讨论。", model.KindDiscussion, 5, 0.7},
	{"ai-models", "Quill 7B 中文小模型开源", "Quill 7B 开源，中文写作评测接近大模型，社区在测长文本能力。", model.KindLaunch, 8, 0.55},
	{"ai-models", "Northwind 联合创始人离职", "Northwind 一位联合创始人宣布离职创业，带走部分研究团队。", model.KindIndustry, 11, 0.5},
	{"ai-creation", "Canvas Motion 动画工具上线", "Canvas Motion 把静态插画变成循环动画，插画师社区试用热烈。", model.KindLaunch, 2, 0.8},
	{"ai-creation", "AI 音乐专辑登上流媒体榜单", "一张由 AI 辅助制作的专辑进入流媒体新歌榜前十，引发创作署名讨论。", model.KindWork, 6, 0.75},
	{"ai-creation", "Sketchbook AI 分镜功能", "Sketchbook 推出 AI 分镜，导演和短剧团队在讨论能否替代分镜师。", model.KindLaunch, 9, 0.45},
	{"ai-creation", "短剧团队全流程 AI 化案例", "一家短剧公司公开了全流程 AI 化后的成本对比，单集成本下降七成。", model.KindIndustry, 12, 0.6},
	{"ai-coding", "Patchwork 代码审查机器人开源", "Patchwork 开源自托管代码审查机器人，GitHub 上一天涨星数千。", model.KindLaunch, 1, 0.85},
	{"ai-coding", "智能体误删生产数据库事件", "一位开发者分享智能体误删生产数据库的经过，讨论集中在权限和回滚设计。", model.KindDiscussion, 4, 0.95},
	{"ai-coding", "Loom Agents 框架 2.0", "Loom Agents 2.0 重写调度器，多智能体协作的样例在社区流传。", model.KindLaunch, 7, 0.5},
	{"ai-coding", "AI 编程训练营退款风波", "某 AI 编程训练营被学员集体要求退款，讨论速成课程的真实效果。", model.KindDiscussion, 10, 0.4},
	{"ai-models", "Ember 语音模型实时对话", "Ember 语音模型把对话延迟压到 200 毫秒以内，演示视频广泛传播。", model.KindLaunch, 13, 0.65},
	{"ai-creation", "Lumen 图像模型海报挑战", "社区发起用新图像模型做电影海报的挑战，优秀作品被官方转发。", model.KindWork, 4, 0.5},
	{"fde", "FDE 面试题合集走红", "一份整理自十几家 AI 公司的 FDE 面试题合集在 X 上被大量收藏，重点考客户沟通和现场排障。", model.KindDiscussion, 3, 0.7},
	{"fde", "Meridian 推出 FDE 训练营", "Meridian 推出面向后端工程师的 FDE 转岗训练营，课程包含驻场模拟和客户谈判。", model.KindIndustry, 8, 0.5},
}

var handles = []string{"mira_builds", "devon_ai", "kaito_lab", "lin_creates", "noah_ships", "aiko_frames", "omar_codes", "yuna_ml", "felix_render", "sana_agent", "theo_bench", "ruth_ux", "jun_prompt", "ivy_music", "ben_open", "leo_film", "chen_dev", "zoe_pixels", "kai_infra", "mei_story"}

var communities = map[string][]string{"ai-models": {"LocalLLaMA", "singularity"}, "ai-creation": {"aivideo", "StableDiffusion"}, "ai-coding": {"ClaudeAI", "ChatGPTCoding"}, "fde": {"cscareerquestions", "ExperiencedDevs"}}

func heatAt(c curve, frac float64) float64 {
	switch c {
	case curveNew:
		return 0.4 + 0.6*frac
	case curveRising:
		return 0.3 + 0.7*frac*frac
	case curveCooling:
		return 1.0 - 0.55*math.Pow(frac, 1.4)
	}
	return 0.85 + 0.1*math.Sin(frac*math.Pi)
}

func Seed(ctx context.Context, st *store.Store, nowMs int64) error {
	if err := SeedRadars(ctx, st, nowMs); err != nil {
		return err
	}
	if t, err := st.Totals(ctx); err != nil || t.Topics > 0 {
		return err
	}
	rng := rand.New(rand.NewPCG(7, 11))
	for i, f := range fixtures {
		if err := seedTopic(ctx, st, rng, i, f, nowMs); err != nil {
			return err
		}
	}
	for i, h := range history {
		if err := seedHistory(ctx, st, rng, i, h.radar, h.title, h.summary, h.kind, h.daysAgo, h.peak, nowMs); err != nil {
			return err
		}
	}
	return seedScans(ctx, st, rng, nowMs)
}

func samplePost(rng *rand.Rand, f fixture, topicIdx, n int, postedAt, nowMs int64) model.Post {
	p := f.mix[n%len(f.mix)]
	text := f.lines[n%len(f.lines)]
	if n >= len(f.lines) {
		text = fmt.Sprintf("%s (%s)", text, []string{"thread", "demo", "hands-on", "first look", "benchmarks"}[n%5])
	}
	base := math.Pow(10, 2.4+1.6*f.reach*rng.Float64()) * (1 - 0.03*float64(n))
	post := model.Post{
		ID:       fmt.Sprintf("%s:demo%d_%d", p, topicIdx, n),
		Platform: p, URL: fmt.Sprintf("https://example.com/demo/%d/%d", topicIdx, n),
		Author: handles[(topicIdx*7+n)%len(handles)], Text: text, PostedAt: postedAt,
		FirstSeen: postedAt, LastSeen: nowMs,
	}
	post.AuthorName = post.Author
	switch p {
	case model.X:
		post.Likes, post.Shares, post.Comments, post.Views = int64(base*3), int64(base*0.4), int64(base*0.2), int64(base*90)
	case model.TikTok:
		post.Likes, post.Shares, post.Comments, post.Views = int64(base*40), int64(base*3), int64(base*2), int64(base*600)
	case model.Reddit:
		post.Likes, post.Comments = int64(base*0.6), int64(base*0.15)
		post.Community = communities[f.radar][n%2]
	case model.YouTube:
		post.Likes, post.Comments, post.Views = int64(base*5), int64(base*0.5), int64(base*120)
	}
	return post
}

func seedTopic(ctx context.Context, st *store.Store, rng *rand.Rand, idx int, f fixture, nowMs int64) error {
	first := nowMs - int64(f.ageH)*hourMs
	var posts []model.Post
	for n := range f.posts {
		at := first + int64(float64(nowMs-first)*rng.Float64()*0.9)
		posts = append(posts, samplePost(rng, f, idx, n, at, nowMs))
	}
	if err := st.UpsertPosts(ctx, posts); err != nil {
		return err
	}
	id := "demo" + strconv.Itoa(idx)
	final := score.TopicStats(posts, nowMs)
	steps := max(f.ageH, 2)
	for s := 0; s <= steps; s++ {
		at := first + int64(s)*(nowMs-first)/int64(steps)
		frac := float64(s) / float64(steps)
		wobble := 1 + 0.05*math.Sin(float64(s)*1.9+float64(idx))*frac*(1-frac)*4
		heat := math.Round(final.Heat*heatAt(f.curve, frac)*wobble*100) / 100
		cnt := max(int(float64(len(posts))*math.Min(1, 0.2+frac)), 1)
		t := model.Topic{ID: id, RadarID: f.radar, Title: f.title, Summary: f.summary, Angle: f.angle, Kind: f.kind,
			Heat: heat, Posts: int64(cnt), Authors: final.Authors, Platforms: final.Platforms, FirstSeen: first, LastSeen: at}
		links := map[string][]string{}
		if s == steps {
			for _, p := range posts {
				links[id] = append(links[id], p.ID)
			}
		}
		if err := st.SaveRound(ctx, store.Round{At: at, Topics: []model.Topic{t}, Links: links}); err != nil {
			return err
		}
	}
	return nil
}

func seedHistory(ctx context.Context, st *store.Store, rng *rand.Rand, idx int, radar, title, summary string, kind model.Kind, daysAgo int, peak float64, nowMs int64) error {
	first := nowMs - int64(daysAgo)*24*hourMs - int64(40+rng.IntN(8))*hourMs
	f := fixture{radar: radar, mix: []model.Platform{model.X, model.Reddit, model.TikTok}, lines: []string{title}, reach: peak}
	var posts []model.Post
	for n := range 6 + rng.IntN(10) {
		posts = append(posts, samplePost(rng, f, 100+idx, n, first+int64(n)*hourMs, first+30*hourMs))
	}
	if err := st.UpsertPosts(ctx, posts); err != nil {
		return err
	}
	id := "hist" + strconv.Itoa(idx)
	var links []string
	for _, p := range posts {
		links = append(links, p.ID)
	}
	for s := range 10 {
		at := first + int64(s)*3*hourMs
		frac := float64(s) / 9
		heat := math.Round(peak*14*math.Sin(frac*math.Pi*0.95+0.15)*100) / 100
		t := model.Topic{ID: id, RadarID: radar, Title: title, Summary: summary, Kind: kind, Heat: heat,
			Posts: int64(len(posts)), Authors: int64(len(posts)), Platforms: map[model.Platform]int64{model.X: int64(len(posts))},
			FirstSeen: first, LastSeen: at}
		if err := st.SaveRound(ctx, store.Round{At: at, Topics: []model.Topic{t}, Links: map[string][]string{id: links}}); err != nil {
			return err
		}
	}
	return nil
}

func seedScans(ctx context.Context, st *store.Store, rng *rand.Rand, nowMs int64) error {
	for _, r := range DefaultRadars(nowMs) {
		for k := 16; k >= 0; k-- {
			at := nowMs - int64(k)*3*hourMs - 20*60*1000
			id, err := st.StartScan(ctx, r.ID, at)
			if err != nil {
				return err
			}
			posts := int64(180 + rng.IntN(140))
			sc := model.Scan{ID: id, RadarID: r.ID, StartedAt: at, FinishedAt: at + int64(90+rng.IntN(120))*1000,
				Calls: int64(len(r.Queries)), Posts: posts, Kept: min(posts, 140), Topics: int64(6 + rng.IntN(10)),
				CostMicro: int64(2500 + rng.IntN(2000)),
				Platforms: map[model.Platform]int64{model.X: posts * 6 / 10, model.Reddit: posts * 2 / 10, model.TikTok: posts / 10, model.YouTube: posts / 10}}
			calls := demoCalls(r, id, at, rng)
			sc.Calls, sc.CostMicro = int64(len(calls)), 0
			for _, c := range calls {
				sc.CostMicro += c.CostMicro
			}
			sc.LLMTokens = int64(52000 + rng.IntN(30000))
			sc.LLMCost = sc.LLMTokens / 40
			if err := st.FinishScan(ctx, sc); err != nil {
				return err
			}
			if err := st.AddCalls(ctx, calls); err != nil {
				return err
			}
		}
		if err := st.SetMeta(ctx, "due:"+r.ID, strconv.FormatInt(nowMs+2*hourMs+40*60*1000, 10)); err != nil {
			return err
		}
	}
	return nil
}

func demoCalls(r model.Radar, scanID, at int64, rng *rand.Rand) []model.Call {
	var out []model.Call
	for i, src := range collect.Plan(r, time.UnixMilli(at)) {
		c := model.Call{ScanID: scanID, RadarID: r.ID, At: at + int64(i)*700, Platform: src.Platform, Provider: src.Provider, Endpoint: src.Endpoint,
			Free: src.MaxCost == 0, OK: true, Posts: int64(12 + rng.IntN(14)), Ms: int64(1800 + rng.IntN(5200))}
		if !c.Free {
			c.CostMicro = collect.EstimateCostMicro([]collect.Source{src}) - int64(rng.IntN(120))
		}
		if c.Free && src.Fallback != nil && rng.IntN(9) == 0 {
			c.OK, c.Posts = false, 0
			fb := *src.Fallback
			out = append(out, c, model.Call{ScanID: scanID, RadarID: r.ID, At: c.At + c.Ms, Platform: fb.Platform, Provider: fb.Provider, Endpoint: fb.Endpoint,
				Fallback: true, OK: true, Posts: int64(10 + rng.IntN(10)), CostMicro: collect.EstimateCostMicro([]collect.Source{fb}), Ms: int64(2400 + rng.IntN(3000))})
			continue
		}
		out = append(out, c)
	}
	return out
}
