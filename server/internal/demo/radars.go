package demo

import (
	"context"

	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/store"
)

func x(q string) model.Query       { return model.Query{Platform: model.X, Query: q} }
func tiktok(q string) model.Query  { return model.Query{Platform: model.TikTok, Query: q} }
func reddit(q string) model.Query  { return model.Query{Platform: model.Reddit, Query: q} }
func youtube(q string) model.Query { return model.Query{Platform: model.YouTube, Query: q} }

func DefaultRadars(nowMs int64) []model.Radar {
	return []model.Radar{
		{
			ID: "ai-models", Name: "模型与产品", Color: "#2F7BFF", Icon: "neuron", Enabled: true, IntervalMin: 180, CreatedAt: nowMs,
			Focus: "大模型与 AI 产品：新模型发布、基准成绩、开源权重、AI 产品功能更新、各家实验室动态。",
			Queries: []model.Query{
				x(`(AI OR LLM OR GPT OR Claude OR Gemini OR OpenAI OR Anthropic OR DeepSeek) min_faves:800 lang:en`),
				x(`("new model" OR "open weights" OR benchmark OR "model release") min_faves:300`),
				x(`(OpenAI OR ChatGPT OR Anthropic OR Claude OR Gemini OR DeepMind) min_faves:500`),
				x(`(xAI OR Grok OR Llama OR Qwen OR Kimi OR Mistral OR DeepSeek) (AI OR model) min_faves:300`),
				x(`(AI OR 大模型 OR Claude OR GPT OR Gemini OR 智能体 OR DeepSeek OR 豆包 OR 通义) min_faves:150 lang:zh`),
				reddit("singularity"), reddit("LocalLLaMA"), reddit("OpenAI"),
				youtube("AI news"),
			},
			Exclude: []string{},
		},
		{
			ID: "ai-creation", Name: "AI 创作", Color: "#FF2D87", Icon: "sparkles", Enabled: true, IntervalMin: 180, CreatedAt: nowMs,
			Focus: "AI 创作：AI 视频、图像、音乐、动画工具与玩法，以及用 AI 做出来的出圈作品和创作者。",
			Queries: []model.Query{
				x(`("AI video" OR "AI film" OR "AI music" OR "AI art" OR "AI animation" OR "image model" OR "video model") min_faves:400`),
				x(`(Midjourney OR Runway OR Kling OR Veo OR Sora OR Suno OR "Nano Banana" OR Seedance) min_faves:300`),
				x(`(AI视频 OR AI绘画 OR AI音乐 OR AI短剧 OR 文生视频) min_faves:100 lang:zh`),
				tiktok("ai video"), tiktok("ai art"),
				reddit("aivideo"), reddit("StableDiffusion"),
				youtube("AI video generator"),
			},
			Exclude: []string{},
		},
		{
			ID: "ai-coding", Name: "AI 编程与 Agent", Color: "#8B5CFF", Icon: "terminal", Enabled: true, IntervalMin: 180, CreatedAt: nowMs,
			Focus: "AI 编程与智能体：Claude Code、Codex、Cursor 等编程工具，Agent 框架与 MCP，独立开发者用 AI 做出的产品。",
			Queries: []model.Query{
				x(`("Claude Code" OR Codex OR Cursor OR "vibe coding" OR "AI agent" OR MCP) min_faves:500`),
				x(`("I built" OR "open sourced" OR "just shipped") (AI OR Claude OR GPT OR Gemini OR agent) min_faves:300`),
				x(`("Claude Code" OR Cursor OR 智能体 OR 独立开发 OR vibe coding) min_faves:100 lang:zh`),
				reddit("ClaudeAI"), reddit("ChatGPTCoding"),
				youtube("Claude Code"),
			},
			Exclude: []string{},
		},
		{
			ID: "fde", Name: "FDE 前线部署", Color: "#14A37F", Icon: "briefcase", Enabled: true, IntervalMin: 180, CreatedAt: nowMs,
			Focus: "FDE（Forward Deployed Engineer，前线部署工程师）：OpenAI、Anthropic、Palantir 和 AI 创业公司的 FDE 岗位与招聘、FDE 的工作方式和驻场案例、企业 AI 落地交付，以及工程师转 FDE 的讨论与薪资。只收和 FDE、前线部署、企业 AI 落地直接相关的内容，泛泛的求职、裁员、面试焦虑不收。",
			Queries: []model.Query{
				x(`("forward deployed engineer" OR "forward deployed engineers" OR "forward-deployed engineer" OR "forward deployed engineering") min_faves:30`),
				x(`("forward deployed" OR FDE OR FDEs) (AI OR OpenAI OR Anthropic OR Palantir OR hiring OR startup OR enterprise) min_faves:150 lang:en`),
				x(`(FDE OR 前线部署工程师 OR 前置部署工程师 OR "forward deployed") min_faves:20 lang:zh`),
				tiktok("forward deployed engineer"),
				youtube("forward deployed engineer"),
			},
			Exclude: []string{"FDE exam", "Food and Drug"},
		},
	}
}

func SeedRadars(ctx context.Context, st *store.Store, nowMs int64) error {
	existing, err := st.Radars(ctx)
	if err != nil || len(existing) > 0 {
		return err
	}
	for _, r := range DefaultRadars(nowMs) {
		if err := st.SaveRadar(ctx, r); err != nil {
			return err
		}
	}
	return nil
}
