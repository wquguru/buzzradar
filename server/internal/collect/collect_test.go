package collect

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/wquguru/buzzradar/server/internal/model"
)

var now = time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC)

func TestPlanBuildsEachPlatform(t *testing.T) {
	r := model.Radar{Queries: []model.Query{
		{Platform: model.X, Query: "AI min_faves:100"},
		{Platform: model.X, Query: "ai since:{since} -filter:replies"},
		{Platform: model.TikTok, Query: "ai video"},
		{Platform: model.Reddit, Query: "r/LocalLLaMA"},
		{Platform: model.YouTube, Query: "AI news"},
		{Platform: model.X, Query: "   "},
		{Platform: "mastodon", Query: "x"},
	}}
	plan := Plan(r, now)
	if len(plan) != 5 {
		t.Fatalf("plan has %d sources", len(plan))
	}
	q := plan[0].Body["query"].(string)
	if !strings.Contains(q, "since:2026-12-08") || !strings.Contains(q, "-filter:replies") || plan[0].MaxCost == 0 {
		t.Fatalf("x query = %q", q)
	}
	q2 := plan[1].Body["query"].(string)
	if strings.Count(q2, "since:") != 1 || strings.Count(q2, "filter:replies") != 1 || !strings.Contains(q2, "since:2026-12-08") {
		t.Fatalf("x query with placeholders = %q", q2)
	}
	if plan[2].MaxCost != 0 || plan[2].Fallback == nil || plan[2].Fallback.MaxCost == 0 {
		t.Fatal("tiktok should be free with a paid fallback")
	}
	if plan[3].Body["subreddit"] != "LocalLLaMA" || plan[3].Fallback == nil {
		t.Fatalf("reddit = %+v", plan[3].Body)
	}
	if plan[4].Provider != "anyapi" || plan[4].Body["uploadDate"] != "this_week" {
		t.Fatalf("youtube = %+v", plan[4])
	}
	if got := EstimateCostMicro(plan); got != 1300 {
		t.Fatalf("estimate = %d", got)
	}
}

func TestNormalizeX(t *testing.T) {
	raw := json.RawMessage(`{"data":{"items":[
	 {"id":"1","text":"Hello   world","authorUsername":"alice","authorName":"Alice","createdUtc":1796800000,"likeCount":10,"retweetCount":2,"quoteCount":1,"replyCount":3,"viewCount":100},
	 {"id":"2","isReply":true},
	 {"id":""}
	]}}`)
	posts, err := Normalize(Source{Platform: model.X, Provider: "anyapi"}, raw, 5)
	if err != nil || len(posts) != 1 {
		t.Fatalf("posts = %+v, %v", posts, err)
	}
	p := posts[0]
	if p.ID != "x:1" || p.URL != "https://x.com/alice/status/1" || p.Text != "Hello world" || p.Shares != 3 || p.Comments != 3 || p.PostedAt != 1796800000000 || p.FirstSeen != 5 {
		t.Fatalf("post = %+v", p)
	}
	if _, err := Normalize(Source{Platform: model.X}, json.RawMessage(`[`), 0); err == nil {
		t.Fatal("bad json should fail")
	}
}

func TestNormalizeFreeTier(t *testing.T) {
	raw := json.RawMessage(`{"posts":[
	 {"id":"a","url":"https://reddit.com/a","author":"bob","title":"Title","text":"Body","subreddit":"aivideo","likes":50,"comments":4,"postedAt":"2026-12-09T10:00:00Z"},
	 {"id":"b","url":"https://reddit.com/b","postedAt":"not a date"}
	],"videos":[
	 {"id":"v","url":"https://tiktok.com/v","author":{"handle":"cat","displayName":"Cat"},"text":"clip","likes":9000,"shares":10,"views":100000,"postedAt":"2026-12-09T09:00:00Z"}
	]}`)
	posts, err := Normalize(Source{Platform: model.Reddit, Provider: "sft"}, raw, 1)
	if err != nil || len(posts) != 2 {
		t.Fatalf("posts = %+v, %v", posts, err)
	}
	if posts[0].Text != "Title Body" || posts[0].Community != "aivideo" || posts[0].Likes != 50 {
		t.Fatalf("reddit = %+v", posts[0])
	}
	if posts[1].Author != "cat" || posts[1].AuthorName != "Cat" || posts[1].Views != 100000 {
		t.Fatalf("video = %+v", posts[1])
	}
}

func TestNormalizePaidRedditAndVideo(t *testing.T) {
	raw := json.RawMessage(`{"data":{"posts":[
	 {"id":"p1","author":"ann","createdUtc":1796800000,"numComments":7,"permalink":"/r/x/comments/p1/t/","score":300,"title":"T","selftext":"S","subreddit":"x"},
	 {"id":"p2","nsfw":true,"createdUtc":1},
	 {"id":"p3","createdUtc":1796800000,"title":"no permalink"}
	],"videos":[
	 {"id":"y1","url":"https://youtube.com/y1","channel":{"name":"Chan"},"title":"Video","createdUtc":1796800000,"likes":1,"views":5000},
	 {"id":"y2","url":"https://youtube.com/y2","author":"plain","caption":"cap","createdUtc":1796800000,"authorName":"Plain Name"},
	 {"id":"y3"}
	]}}`)
	posts, err := Normalize(Source{Platform: model.YouTube, Provider: "anyapi"}, raw, 1)
	if err != nil || len(posts) != 4 {
		t.Fatalf("posts = %+v, %v", posts, err)
	}
	if posts[0].URL != "https://www.reddit.com/r/x/comments/p1/t/" || posts[0].Text != "T S" || posts[0].Likes != 300 {
		t.Fatalf("reddit = %+v", posts[0])
	}
	if posts[1].URL != "https://www.reddit.com/comments/p3/" {
		t.Fatalf("fallback url = %s", posts[1].URL)
	}
	if posts[2].AuthorName != "Chan" || posts[2].ID != "youtube:y1" {
		t.Fatalf("youtube = %+v", posts[2])
	}
	if posts[3].Author != "plain" || posts[3].AuthorName != "Plain Name" || posts[3].Text != "cap" {
		t.Fatalf("caption video = %+v", posts[3])
	}
}

func TestCleanText(t *testing.T) {
	long := strings.Repeat("字", 700)
	if got := cleanText(long); len([]rune(got)) != 600 {
		t.Fatalf("cleanText kept %d runes", len([]rune(got)))
	}
	if a, n := authorOf(json.RawMessage(`42`)); a != "" || n != "" {
		t.Fatal("unknown author shape should be empty")
	}
}
