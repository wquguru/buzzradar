package api

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/wquguru/buzzradar/server/internal/collect"
	"github.com/wquguru/buzzradar/server/internal/group"
	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/scan"
	"github.com/wquguru/buzzradar/server/internal/store"
)

var momentumLabel = map[model.Momentum]string{
	model.MomentumNew:     "新起",
	model.MomentumRising:  "升温",
	model.MomentumSteady:  "平稳",
	model.MomentumCooling: "降温",
}

var kindLabel = map[model.Kind]string{
	model.KindLaunch:     "发布",
	model.KindWork:       "作品",
	model.KindDiscussion: "讨论",
	model.KindIndustry:   "行业",
	model.KindOther:      "其他",
}

func estimate(r model.Radar, now time.Time) int64 {
	return collect.EstimateCostMicro(collect.Plan(r, now))
}

func (s *Server) digest(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	nowMs := s.now().UnixMilli()
	topics, err := s.Store.Topics(ctx, store.TopicFilter{RadarID: r.URL.Query().Get("radar"), SinceMs: nowMs - scan.ActiveWindow.Milliseconds(), Limit: digestScanLimit})
	if err != nil {
		s.internal(w, err)
		return
	}
	radars, err := s.radarIndex(ctx)
	if err != nil {
		s.internal(w, err)
		return
	}
	out, err := s.decorate(ctx, topics, 2, radars)
	if err != nil {
		s.internal(w, err)
		return
	}
	w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
	_, _ = w.Write([]byte(renderDigest(out, s.now())))
}

const (
	digestScanLimit = 80
	digestTopics    = 15
	digestGaps      = 8
)

func renderDigest(topics []topicOut, now time.Time) string {
	var b strings.Builder
	fmt.Fprintf(&b, "# 爆点雷达 · %s UTC\n\n", now.Format("2006-01-02 15:04"))
	if len(topics) == 0 {
		b.WriteString("还没有正在热的话题。\n")
		return b.String()
	}
	var gaps []string
	for _, t := range topics {
		if t.ZhGap && len(gaps) < digestGaps {
			gaps = append(gaps, fmt.Sprintf("- %s（%s · 热度 %d · %d 帖 · 中文帖 0）：%s", t.Title, momentumLabel[t.Momentum], t.Score, t.Posts, t.Angle))
		}
	}
	topics = topics[:min(len(topics), digestTopics)]
	if len(gaps) > 0 {
		b.WriteString("## 抢发：外网在升温，中文圈还没人写\n\n")
		b.WriteString(strings.Join(gaps, "\n"))
		b.WriteString("\n\n")
	}
	for i, t := range topics {
		fmt.Fprintf(&b, "## %d. %s\n\n", i+1, t.Title)
		fmt.Fprintf(&b, "- 热度 %d · %s · %s · %d 帖 / %d 位作者 · %s · %s\n", t.Score, momentumLabel[t.Momentum], kindLabel[t.Kind], t.Posts, t.Authors, platformsLine(t.Platforms), zhLine(t))
		if t.RadarName != "" {
			fmt.Fprintf(&b, "- 雷达：%s\n", t.RadarName)
		}
		fmt.Fprintf(&b, "- 在聊：%s\n", t.Summary)
		if t.Angle != "" {
			fmt.Fprintf(&b, "- 可写角度：%s\n", t.Angle)
		}
		for _, p := range t.Top {
			fmt.Fprintf(&b, "- 证据：[%s @%s · %s](%s) %s\n", p.Platform, p.Author, group.Metrics(p.Post), p.URL, group.Truncate(p.Text, 90))
		}
		b.WriteString("\n")
	}
	return b.String()
}

func platformsLine(m map[model.Platform]int64) string {
	var parts []string
	for _, p := range model.Platforms {
		if n := m[p]; n > 0 {
			parts = append(parts, fmt.Sprintf("%s %d", p, n))
		}
	}
	return strings.Join(parts, " / ")
}

func zhLine(t topicOut) string {
	if t.ZhGap {
		return "中文空白"
	}
	return fmt.Sprintf("中文帖 %d", t.ZhPosts)
}
