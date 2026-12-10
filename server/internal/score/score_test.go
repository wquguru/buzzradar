package score

import (
	"testing"

	"github.com/wquguru/buzzradar/server/internal/model"
)

const hour = int64(3600 * 1000)

func TestEngagementByPlatform(t *testing.T) {
	cases := []struct {
		post model.Post
		want int64
	}{
		{model.Post{Platform: model.X, Likes: 100, Shares: 10, Comments: 5}, 130},
		{model.Post{Platform: model.TikTok, Likes: 100, Shares: 10, Comments: 5}, 140},
		{model.Post{Platform: model.Reddit, Likes: 100, Comments: 5}, 110},
		{model.Post{Platform: model.YouTube, Views: 5000}, 100},
	}
	for _, c := range cases {
		if got := Engagement(c.post); got != c.want {
			t.Errorf("%s engagement = %d, want %d", c.post.Platform, got, c.want)
		}
	}
}

func TestPostScoreDecays(t *testing.T) {
	now := 100 * hour
	fresh := model.Post{Platform: model.X, Likes: 1000, PostedAt: now}
	old := fresh
	old.PostedAt = now - 36*hour
	if PostScore(fresh, now) <= PostScore(old, now) {
		t.Fatal("older post should score lower")
	}
	if PostScore(model.Post{Platform: model.X}, now) != 0 {
		t.Fatal("zero engagement should score zero")
	}
}

func TestTopicStatsRewardsSpread(t *testing.T) {
	now := 100 * hour
	one := []model.Post{
		{Platform: model.X, Author: "a", Likes: 1000, PostedAt: now},
		{Platform: model.X, Author: "a", Likes: 1000, PostedAt: now},
	}
	two := []model.Post{
		{Platform: model.X, Author: "a", Likes: 1000, PostedAt: now},
		{Platform: model.Reddit, Author: "b", Likes: 316, PostedAt: now},
	}
	a, b := TopicStats(one, now), TopicStats(two, now)
	if b.Heat <= a.Heat {
		t.Fatalf("cross-platform heat %v should beat single-author %v", b.Heat, a.Heat)
	}
	if b.Authors != 2 || b.Platforms[model.Reddit] != 1 || b.Posts != 2 {
		t.Fatalf("stats = %+v", b)
	}
	stale := TopicStats([]model.Post{{Platform: model.X, Likes: 10, PostedAt: now - 80*hour}}, now)
	if stale.Posts != 0 || stale.Heat != 0 {
		t.Fatalf("stale posts must not count: %+v", stale)
	}
}

func TestTopicStatsCapsTopPosts(t *testing.T) {
	now := 10 * hour
	var posts []model.Post
	for range 20 {
		posts = append(posts, model.Post{Platform: model.X, Author: "same", Likes: 1000, PostedAt: now})
	}
	eight := TopicStats(posts[:8], now)
	twenty := TopicStats(posts, now)
	if eight.Heat != twenty.Heat {
		t.Fatalf("heat should use only the strongest 8 posts: %v vs %v", eight.Heat, twenty.Heat)
	}
}

func TestMomentum(t *testing.T) {
	now := 100 * hour
	if m := MomentumOf(now-2*hour, nil, 10, now); m != model.MomentumNew {
		t.Fatalf("got %s, want new", m)
	}
	snaps := []model.Snap{{At: now - 8*hour, Heat: 10}, {At: now - 6*hour, Heat: 10}, {At: now - 1*hour, Heat: 30}}
	cases := map[float64]model.Momentum{12: model.MomentumRising, 10: model.MomentumSteady, 7: model.MomentumCooling}
	for heat, want := range cases {
		if m := MomentumOf(now-20*hour, snaps, heat, now); m != want {
			t.Errorf("heat %v: got %s, want %s", heat, m, want)
		}
	}
	if m := MomentumOf(now-20*hour, []model.Snap{{At: now - hour, Heat: 1}}, 10, now); m != model.MomentumSteady {
		t.Fatalf("without an old snapshot momentum is steady, got %s", m)
	}
}

func TestKeep(t *testing.T) {
	now := 100 * hour
	ok := model.Post{Platform: model.X, Likes: 500, PostedAt: now - hour, Text: "New model drops"}
	if !Keep(ok, nil, now) {
		t.Fatal("fresh engaged post should be kept")
	}
	cases := map[string]model.Post{
		"stale":     {Platform: model.X, Likes: 500, PostedAt: now - 80*hour, Text: "x"},
		"future":    {Platform: model.X, Likes: 500, PostedAt: now + 5*hour, Text: "x"},
		"weak":      {Platform: model.X, Likes: 10, PostedAt: now, Text: "x"},
		"empty":     {Platform: model.X, Likes: 500, PostedAt: now, Text: "  "},
		"politics":  {Platform: model.X, Likes: 500, PostedAt: now, Text: "Election night"},
		"custom":    {Platform: model.X, Likes: 500, PostedAt: now, Text: "Sponsored thread"},
		"tiktokLow": {Platform: model.TikTok, Likes: 900, PostedAt: now, Text: "x"},
	}
	for name, p := range cases {
		if Keep(p, []string{"sponsored"}, now) {
			t.Errorf("%s should be dropped", name)
		}
	}
}

func TestRelative(t *testing.T) {
	if Relative(5, 10) != 50 || Relative(20, 10) != 100 || Relative(1, 0) != 0 {
		t.Fatal("relative heat out of range")
	}
}

func TestChinese(t *testing.T) {
	cases := map[string]bool{
		"OpenAI just shipped a new model": false,
		"OpenAI 刚发布了新模型，大家怎么看":            true,
		"Claude 太强": false,
		"新しいモデルが発表されました。日本語の投稿です":             false,
		"Sora 2 上线了 https://example.com 快去试试": true,
	}
	for text, want := range cases {
		if got := Chinese(text); got != want {
			t.Errorf("Chinese(%q) = %v, want %v", text, got, want)
		}
	}
}

func TestTopicStatsCountsChinesePosts(t *testing.T) {
	now := 100 * hour
	st := TopicStats([]model.Post{
		{Platform: model.X, Author: "a", Likes: 1000, PostedAt: now, Text: "这个新模型真的很强"},
		{Platform: model.Reddit, Author: "b", Likes: 300, PostedAt: now, Text: "this model is wild"},
		{Platform: model.X, Author: "c", Likes: 900, PostedAt: now - 80*hour, Text: "过期的中文帖子不算"},
	}, now)
	if st.ZhPosts != 1 {
		t.Fatalf("zh posts = %d, want 1", st.ZhPosts)
	}
}

func TestChineseGap(t *testing.T) {
	hot := model.Topic{Posts: 4, Authors: 3}
	if !ChineseGap(hot, model.MomentumRising) || !ChineseGap(hot, model.MomentumNew) {
		t.Fatal("rising topic with no Chinese posts is a gap")
	}
	if ChineseGap(hot, model.MomentumCooling) || ChineseGap(hot, model.MomentumSteady) {
		t.Fatal("only new or rising topics are worth racing")
	}
	covered := hot
	covered.ZhPosts = 1
	if ChineseGap(covered, model.MomentumRising) {
		t.Fatal("a Chinese post closes the gap")
	}
	if ChineseGap(model.Topic{Posts: 1, Authors: 1}, model.MomentumNew) {
		t.Fatal("a single post is not a topic yet")
	}
}
