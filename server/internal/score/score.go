package score

import (
	"math"
	"sort"
	"strings"
	"unicode"

	"github.com/wquguru/buzzradar/server/internal/model"
)

const (
	MaxPostAgeMs  = 72 * 3600 * 1000
	decayHours    = 36.0
	topPostsCount = 8
	newWindowMs   = 6 * 3600 * 1000
	compareAgeMs  = 5 * 3600 * 1000
	risingRatio   = 1.15
	coolingRatio  = 0.8
)

var platformOffset = map[model.Platform]float64{model.X: 0, model.TikTok: -1, model.Reddit: 0.5, model.YouTube: -0.5}

var minEngagement = map[model.Platform]int64{model.X: 150, model.TikTok: 2000, model.Reddit: 80, model.YouTube: 500}

var defaultExclude = []string{
	"trump", "biden", "election", "democrat", "republican", "maga", "congress", "senate",
	"gaza", "israel", "hamas", "ukraine", "putin", "tariff", "immigration",
	"特朗普", "拜登", "选举", "关税",
	"airdrop", "memecoin", "presale", "giveaway", "follow back", "onlyfans",
}

func Engagement(p model.Post) int64 {
	switch p.Platform {
	case model.X:
		return p.Likes + 2*p.Shares + 2*p.Comments
	case model.TikTok:
		return p.Likes + 3*p.Shares + 2*p.Comments
	default:
		if e := p.Likes + 2*p.Comments; e > 0 {
			return e
		}
		return p.Views / 50
	}
}

func PostScore(p model.Post, nowMs int64) float64 {
	e := Engagement(p)
	if e <= 0 {
		return 0
	}
	base := math.Log10(1+float64(e)) + platformOffset[p.Platform]
	if base <= 0 {
		return 0
	}
	age := math.Max(0, float64(nowMs-p.PostedAt)/3.6e6)
	return base * math.Exp(-age/decayHours)
}

type Stats struct {
	Heat      float64
	Posts     int64
	Authors   int64
	Platforms map[model.Platform]int64
	ZhPosts   int64
}

func TopicStats(posts []model.Post, nowMs int64) Stats {
	st := Stats{Platforms: map[model.Platform]int64{}}
	authors := map[string]bool{}
	scores := make([]float64, 0, len(posts))
	for _, p := range posts {
		if nowMs-p.PostedAt > MaxPostAgeMs {
			continue
		}
		st.Posts++
		st.Platforms[p.Platform]++
		if Chinese(p.Text) {
			st.ZhPosts++
		}
		authors[string(p.Platform)+":"+strings.ToLower(p.Author)] = true
		scores = append(scores, PostScore(p, nowMs))
	}
	sort.Sort(sort.Reverse(sort.Float64Slice(scores)))
	if len(scores) > topPostsCount {
		scores = scores[:topPostsCount]
	}
	for _, s := range scores {
		st.Heat += s
	}
	st.Authors = int64(len(authors))
	spread := 1 + 0.25*float64(max(len(st.Platforms)-1, 0)) + 0.08*float64(min(max(len(authors)-1, 0), 6))
	st.Heat = math.Round(st.Heat*spread*100) / 100
	return st
}

func MomentumOf(firstSeen int64, snaps []model.Snap, heat float64, nowMs int64) model.Momentum {
	if nowMs-firstSeen < newWindowMs {
		return model.MomentumNew
	}
	var ref *model.Snap
	for i := len(snaps) - 1; i >= 0; i-- {
		if nowMs-snaps[i].At >= compareAgeMs {
			ref = &snaps[i]
			break
		}
	}
	if ref == nil || ref.Heat <= 0 {
		return model.MomentumSteady
	}
	switch r := heat / ref.Heat; {
	case r >= risingRatio:
		return model.MomentumRising
	case r <= coolingRatio:
		return model.MomentumCooling
	}
	return model.MomentumSteady
}

func Keep(p model.Post, exclude []string, nowMs int64) bool {
	if nowMs-p.PostedAt > MaxPostAgeMs || p.PostedAt > nowMs+3600*1000 {
		return false
	}
	if Engagement(p) < minEngagement[p.Platform] {
		return false
	}
	if strings.TrimSpace(p.Text) == "" {
		return false
	}
	low := strings.ToLower(p.Text + " " + p.Author + " " + p.AuthorName)
	for _, list := range [][]string{defaultExclude, exclude} {
		for _, t := range list {
			if t = strings.ToLower(strings.TrimSpace(t)); t != "" && strings.Contains(low, t) {
				return false
			}
		}
	}
	return true
}

func Relative(heat, top float64) int {
	if top <= 0 {
		return 0
	}
	return int(math.Round(math.Min(1, heat/top) * 100))
}

const minHanRunes = 4

func Chinese(text string) bool {
	han, kana := 0, 0
	for _, r := range text {
		switch {
		case unicode.Is(unicode.Hiragana, r), unicode.Is(unicode.Katakana, r):
			kana++
		case unicode.Is(unicode.Han, r):
			han++
		}
	}
	return han >= minHanRunes && kana*4 < han
}

const (
	gapMinPosts   = 3
	gapMinAuthors = 2
)

func ChineseGap(t model.Topic, m model.Momentum) bool {
	if m != model.MomentumNew && m != model.MomentumRising {
		return false
	}
	return t.ZhPosts == 0 && t.Posts >= gapMinPosts && t.Authors >= gapMinAuthors
}
