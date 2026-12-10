package collect

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/wquguru/buzzradar/server/internal/model"
)

type Source struct {
	Platform model.Platform
	Provider string
	Endpoint string
	Body     map[string]any
	MaxCost  float64
	Fallback *Source
}

const (
	xMaxCost    = 0.001
	paidMaxCost = 0.001
)

func Plan(r model.Radar, now time.Time) []Source {
	since := now.UTC().Add(-24 * time.Hour).Format("2006-01-02")
	var out []Source
	for _, q := range r.Queries {
		text := strings.TrimSpace(q.Query)
		if text == "" {
			continue
		}
		switch q.Platform {
		case model.X:
			out = append(out, xSource(text, since))
		case model.TikTok:
			out = append(out, Source{Platform: model.TikTok, Provider: "sft", Endpoint: "/free/tiktok/search",
				Body: map[string]any{"query": text, "limit": 20, "postedWithin": "this-week", "sortBy": "most-liked"},
				Fallback: &Source{Platform: model.TikTok, Provider: "anyapi", Endpoint: "/tiktok.search_keyword", MaxCost: paidMaxCost,
					Body: map[string]any{"query": text, "sortBy": "relevance", "max_cost_usd": paidMaxCost}}})
		case model.Reddit:
			sub := strings.TrimPrefix(strings.TrimPrefix(text, "r/"), "/r/")
			out = append(out, Source{Platform: model.Reddit, Provider: "sft", Endpoint: "/free/reddit/subreddit-posts",
				Body: map[string]any{"subreddit": sub, "sort": "hot", "limit": 25},
				Fallback: &Source{Platform: model.Reddit, Provider: "anyapi", Endpoint: "/reddit.subreddit_posts", MaxCost: paidMaxCost,
					Body: map[string]any{"subreddit": sub, "sort": "hot", "limit": 25, "max_cost_usd": paidMaxCost}}})
		case model.YouTube:
			out = append(out, Source{Platform: model.YouTube, Provider: "anyapi", Endpoint: "/youtube.search", MaxCost: paidMaxCost,
				Body: map[string]any{"query": text, "uploadDate": "this_week", "sortBy": "popular", "max_cost_usd": paidMaxCost}})
		}
	}
	return out
}

func xSource(query, since string) Source {
	q := strings.ReplaceAll(query, "{since}", since)
	if !strings.Contains(q, "since:") {
		q += " since:" + since
	}
	if !strings.Contains(q, "filter:replies") {
		q += " -filter:replies"
	}
	return Source{Platform: model.X, Provider: "anyapi", Endpoint: "/twitter.search", MaxCost: xMaxCost,
		Body: map[string]any{"query": q, "queryType": "Top", "max_cost_usd": xMaxCost}}
}

func EstimateCostMicro(sources []Source) int64 {
	var total float64
	for _, s := range sources {
		switch {
		case s.MaxCost == 0:
		case s.Platform == model.X:
			total += 0.0005
		default:
			total += 0.0003
		}
	}
	return int64(total * 1e6)
}

type sftItem struct {
	ID        string          `json:"id"`
	URL       string          `json:"url"`
	Author    json.RawMessage `json:"author"`
	Title     string          `json:"title"`
	Text      string          `json:"text"`
	Subreddit string          `json:"subreddit"`
	Channel   *struct {
		Name string `json:"name"`
	} `json:"channel"`
	Likes    *int64 `json:"likes"`
	Comments *int64 `json:"comments"`
	Shares   *int64 `json:"shares"`
	Views    *int64 `json:"views"`
	PostedAt string `json:"postedAt"`
}

type sftOutput struct {
	Posts  []sftItem `json:"posts"`
	Videos []sftItem `json:"videos"`
}

type anyapiTweet struct {
	ID              string `json:"id"`
	URL             string `json:"url"`
	Text            string `json:"text"`
	AuthorUsername  string `json:"authorUsername"`
	AuthorName      string `json:"authorName"`
	AuthorFollowers int64  `json:"authorFollowers"`
	CreatedUtc      int64  `json:"createdUtc"`
	LikeCount       int64  `json:"likeCount"`
	RetweetCount    int64  `json:"retweetCount"`
	QuoteCount      int64  `json:"quoteCount"`
	ReplyCount      int64  `json:"replyCount"`
	ViewCount       int64  `json:"viewCount"`
	IsReply         bool   `json:"isReply"`
}

type anyapiOutput struct {
	Data struct {
		Items  []anyapiTweet `json:"items"`
		Posts  []anyapiPost  `json:"posts"`
		Videos []anyapiVideo `json:"videos"`
	} `json:"data"`
}

type anyapiPost struct {
	ID          string `json:"id"`
	Author      string `json:"author"`
	CreatedUtc  int64  `json:"createdUtc"`
	NumComments int64  `json:"numComments"`
	Permalink   string `json:"permalink"`
	Score       int64  `json:"score"`
	Selftext    string `json:"selftext"`
	Subreddit   string `json:"subreddit"`
	Title       string `json:"title"`
	NSFW        bool   `json:"nsfw"`
}

type anyapiVideo struct {
	ID              string          `json:"id"`
	URL             string          `json:"url"`
	Author          json.RawMessage `json:"author"`
	AuthorName      string          `json:"authorName"`
	AuthorFollowers int64           `json:"authorFollowers"`
	Channel         json.RawMessage `json:"channel"`
	Caption         string          `json:"caption"`
	Title           string          `json:"title"`
	CreatedUtc      int64           `json:"createdUtc"`
	Likes           int64           `json:"likes"`
	Comments        int64           `json:"comments"`
	Shares          int64           `json:"shares"`
	Views           int64           `json:"views"`
}

func val(p *int64) int64 {
	if p == nil {
		return 0
	}
	return *p
}
func Normalize(src Source, raw json.RawMessage, nowMs int64) ([]model.Post, error) {
	var out []model.Post
	if src.Provider == "anyapi" && src.Platform != model.X {
		return normalizeAnyapi(src, raw, nowMs)
	}
	if src.Platform == model.X {
		var o anyapiOutput
		if err := json.Unmarshal(raw, &o); err != nil {
			return nil, fmt.Errorf("x output: %w", err)
		}
		for _, t := range o.Data.Items {
			if t.ID == "" || t.IsReply {
				continue
			}
			url := t.URL
			if url == "" {
				url = "https://x.com/" + t.AuthorUsername + "/status/" + t.ID
			}
			out = append(out, model.Post{ID: "x:" + t.ID, Platform: model.X, URL: url, Author: t.AuthorUsername,
				AuthorName: t.AuthorName, Followers: t.AuthorFollowers, Text: cleanText(t.Text),
				PostedAt: t.CreatedUtc * 1000, Likes: t.LikeCount, Comments: t.ReplyCount,
				Shares: t.RetweetCount + t.QuoteCount, Views: t.ViewCount, FirstSeen: nowMs, LastSeen: nowMs})
		}
		return out, nil
	}
	var o sftOutput
	if err := json.Unmarshal(raw, &o); err != nil {
		return nil, fmt.Errorf("%s output: %w", src.Platform, err)
	}
	for _, it := range append(o.Posts, o.Videos...) {
		if it.ID == "" || it.URL == "" {
			continue
		}
		posted, err := time.Parse(time.RFC3339, it.PostedAt)
		if err != nil {
			continue
		}
		author, name := authorOf(it.Author)
		if it.Channel != nil && name == "" {
			name = it.Channel.Name
		}
		text := strings.TrimSpace(it.Title)
		if body := strings.TrimSpace(it.Text); body != "" {
			if text != "" {
				text += "\n"
			}
			text += body
		}
		out = append(out, model.Post{ID: string(src.Platform) + ":" + it.ID, Platform: src.Platform, URL: it.URL,
			Author: author, AuthorName: name, Community: it.Subreddit, Text: cleanText(text),
			PostedAt: posted.UnixMilli(), Likes: val(it.Likes), Comments: val(it.Comments), Shares: val(it.Shares),
			Views: val(it.Views), FirstSeen: nowMs, LastSeen: nowMs})
	}
	return out, nil
}

func normalizeAnyapi(src Source, raw json.RawMessage, nowMs int64) ([]model.Post, error) {
	var o anyapiOutput
	if err := json.Unmarshal(raw, &o); err != nil {
		return nil, fmt.Errorf("%s output: %w", src.Platform, err)
	}
	var out []model.Post
	for _, p := range o.Data.Posts {
		if p.ID == "" || p.NSFW || p.CreatedUtc == 0 {
			continue
		}
		url := "https://www.reddit.com/comments/" + p.ID + "/"
		if strings.HasPrefix(p.Permalink, "/") {
			url = "https://www.reddit.com" + p.Permalink
		}
		text := strings.TrimSpace(p.Title)
		if body := strings.TrimSpace(p.Selftext); body != "" {
			text += "\n" + body
		}
		out = append(out, model.Post{ID: "reddit:" + p.ID, Platform: model.Reddit, URL: url, Author: p.Author,
			Community: p.Subreddit, Text: cleanText(text), PostedAt: p.CreatedUtc * 1000, Likes: p.Score,
			Comments: p.NumComments, FirstSeen: nowMs, LastSeen: nowMs})
	}
	for _, v := range o.Data.Videos {
		if v.ID == "" || v.CreatedUtc == 0 {
			continue
		}
		author, name := authorOf(v.Author)
		if author == "" {
			author, name = authorOf(v.Channel)
		}
		if v.AuthorName != "" {
			name = v.AuthorName
		}
		text := strings.TrimSpace(v.Title)
		if text == "" {
			text = strings.TrimSpace(v.Caption)
		}
		out = append(out, model.Post{ID: string(src.Platform) + ":" + v.ID, Platform: src.Platform, URL: v.URL,
			Author: author, AuthorName: name, Followers: v.AuthorFollowers, Text: cleanText(text),
			PostedAt: v.CreatedUtc * 1000, Likes: v.Likes, Comments: v.Comments, Shares: v.Shares, Views: v.Views,
			FirstSeen: nowMs, LastSeen: nowMs})
	}
	return out, nil
}

func authorOf(raw json.RawMessage) (string, string) {
	if len(raw) == 0 {
		return "", ""
	}
	var a struct {
		Handle      string `json:"handle"`
		Username    string `json:"username"`
		DisplayName string `json:"displayName"`
		Name        string `json:"name"`
	}
	if json.Unmarshal(raw, &a) == nil {
		h, n := a.Handle, a.DisplayName
		if h == "" {
			h = a.Username
		}
		if n == "" {
			n = a.Name
		}
		if h != "" || n != "" {
			return h, n
		}
	}
	var s string
	if json.Unmarshal(raw, &s) == nil {
		return s, ""
	}
	return "", ""
}

func cleanText(s string) string {
	s = strings.Join(strings.Fields(s), " ")
	if r := []rune(s); len(r) > 600 {
		s = string(r[:600])
	}
	return s
}
