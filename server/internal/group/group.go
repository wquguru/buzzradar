package group

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/wquguru/buzzradar/server/internal/llm"
	"github.com/wquguru/buzzradar/server/internal/model"
)

var ErrRejected = errors.New("group: answer rejected")

const systemPrompt = `你是「爆点雷达」的编辑，替一位中文内容创作者盯社交平台。他关心的领域：%s

输入是过去几天 X、TikTok、Reddit、YouTube 上互动较高的帖子（已编号），以及正在跟踪的话题（编号 T1、T2……）。
把讲同一件事的帖子归成一个话题。

规则：
1. 话题 = 一件具体的事：某个产品或模型发布、某个玩法或工具、某部作品、某笔融资收购、某场讨论。
   标题必须带专名（产品名、作品名、公司名或人名）。不要把几件不相干的事合成笼统话题，凑不成的就不要。
   泛泛的教程、带货、抽奖、引流帖直接丢掉；和关注领域无关的帖子也丢掉。
2. 能归到已有话题的沿用编号（"ref": "T3"），标题可按新进展改写；新的事写 "ref": "new"。
3. 至少 2 条帖子才成话题；只有 1 条时，只有官方发布或互动特别高才保留。
4. summary 只记录大家在聊什么、各方怎么说，不写因果，不判真假；传闻写明「传闻」或「未证实」。
5. angle 给这位创作者一个能马上动笔的中文角度（15–40 字）：具体到写什么、给谁看，例如「实测对比 X 和 Y 的出图速度，给设计师看」。
6. 政治、时事争议、色情擦边、币圈喊单一律不要。外文用中文写，专名保留原文。

kind 只能取：launch（发布与更新）、work（作品与案例）、discussion（讨论与争议）、industry（融资、公司与人事）、other。

只输出 JSON：{"topics":[{"ref":"new","title":"...","summary":"...","angle":"...","kind":"launch","posts":[1,4,9]}]}
- title 8–30 字，不带书名号和句号；summary 40–140 字；posts 按重要程度排列。
- 通常 8–20 个话题，最多 24 个，按热度从高到低。`

type Group struct {
	Ref     string
	Title   string
	Summary string
	Angle   string
	Kind    model.Kind
	Posts   []int
}

func Posts(ctx context.Context, c llm.Completer, focus string, posts []model.Post, current []model.Topic, assigned map[string]string, nowMs int64) ([]Group, error) {
	refs := map[string]string{}
	back := map[string]string{}
	var b strings.Builder
	if len(current) > 0 {
		b.WriteString("正在跟踪的话题：\n")
		for i, t := range current {
			ref := "T" + strconv.Itoa(i+1)
			refs[ref], back[t.ID] = t.ID, ref
			fmt.Fprintf(&b, "%s：%s\n", ref, t.Title)
		}
		b.WriteString("\n")
	}
	b.WriteString("帖子：\n")
	for i, p := range posts {
		note := ""
		if ref, ok := back[assigned[p.ID]]; ok {
			note = "［已归入 " + ref + "］"
		}
		age := time.Duration(nowMs-p.PostedAt) * time.Millisecond
		fmt.Fprintf(&b, "%d. [%s @%s · %s · %s]%s %s\n", i+1, p.Platform, p.Author, Metrics(p), AgeText(age), note, Truncate(p.Text, 280))
	}
	ans, err := c.Complete(ctx, fmt.Sprintf(systemPrompt, strings.TrimSpace(focus)), b.String())
	if err != nil {
		return nil, err
	}
	return Parse(ans, len(posts), refs)
}

type answer struct {
	Topics []struct {
		Ref     string `json:"ref"`
		Title   string `json:"title"`
		Summary string `json:"summary"`
		Angle   string `json:"angle"`
		Kind    string `json:"kind"`
		Posts   []int  `json:"posts"`
	} `json:"topics"`
}

func Parse(ans string, n int, refs map[string]string) ([]Group, error) {
	s := strings.TrimSpace(ans)
	i, j := strings.Index(s, "{"), strings.LastIndex(s, "}")
	if i < 0 || j <= i {
		return nil, fmt.Errorf("%w: no JSON object", ErrRejected)
	}
	var a answer
	if err := json.Unmarshal([]byte(s[i:j+1]), &a); err != nil {
		return nil, fmt.Errorf("%w: %w", ErrRejected, err)
	}
	var out []Group
	used := map[int]bool{}
	seenRef := map[string]bool{}
	for _, t := range a.Topics {
		g := Group{
			Title:   strings.TrimRight(strings.TrimSpace(t.Title), "。."),
			Summary: Truncate(strings.TrimSpace(t.Summary), 220),
			Angle:   Truncate(strings.TrimSpace(t.Angle), 80),
			Kind:    model.Kind(t.Kind),
		}
		if id, ok := refs[strings.TrimSpace(t.Ref)]; ok && !seenRef[id] {
			g.Ref, seenRef[id] = id, true
		}
		if !model.ValidKind(g.Kind) {
			g.Kind = model.KindOther
		}
		if l := utf8.RuneCountInString(g.Title); l < 4 || l > 40 || utf8.RuneCountInString(g.Summary) < 10 {
			continue
		}
		for _, k := range t.Posts {
			if k >= 1 && k <= n && !used[k] {
				used[k] = true
				g.Posts = append(g.Posts, k-1)
			}
		}
		if len(g.Posts) > 0 {
			out = append(out, g)
		}
	}
	if len(a.Topics) > 0 && len(out) == 0 {
		return nil, fmt.Errorf("%w: no usable topic", ErrRejected)
	}
	return out, nil
}

func Metrics(p model.Post) string {
	parts := []string{"赞 " + Compact(p.Likes)}
	if p.Shares > 0 {
		parts = append(parts, "转 "+Compact(p.Shares))
	}
	if p.Comments > 0 {
		parts = append(parts, "评 "+Compact(p.Comments))
	}
	if p.Views > 0 {
		parts = append(parts, "看 "+Compact(p.Views))
	}
	if p.Community != "" {
		parts = append(parts, "r/"+p.Community)
	}
	return strings.Join(parts, " ")
}

func Compact(n int64) string {
	switch {
	case n >= 1_000_000:
		return strconv.FormatFloat(float64(n)/1e6, 'f', 1, 64) + "M"
	case n >= 10_000:
		return strconv.FormatFloat(float64(n)/1e3, 'f', 0, 64) + "k"
	}
	return strconv.FormatInt(n, 10)
}

func AgeText(d time.Duration) string {
	switch {
	case d < time.Hour:
		return "刚刚"
	case d < 48*time.Hour:
		return strconv.Itoa(int(d.Hours())) + " 小时前"
	}
	return strconv.Itoa(int(d.Hours()/24)) + " 天前"
}

func Truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n]) + "…"
}
