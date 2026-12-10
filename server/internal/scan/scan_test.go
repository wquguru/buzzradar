package scan

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/monid"
	"github.com/wquguru/buzzradar/server/internal/store"
)

type fakeMonid struct {
	mu    sync.Mutex
	calls []string
	fail  map[string]error
	now   time.Time
}

func (f *fakeMonid) Run(_ context.Context, provider, endpoint string, body map[string]any, _ float64) (monid.RunResult, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls = append(f.calls, provider+endpoint)
	if err := f.fail[provider+endpoint]; err != nil {
		return monid.RunResult{}, err
	}
	ts := f.now.Add(-2 * time.Hour)
	switch endpoint {
	case "/twitter.search":
		items := []map[string]any{}
		for i := range 3 {
			items = append(items, map[string]any{"id": fmt.Sprint(i), "text": fmt.Sprintf("Lumen-4 launch post %d", i), "authorUsername": fmt.Sprint("u", i),
				"createdUtc": ts.Unix(), "likeCount": 2000 - i*100, "retweetCount": 50})
		}
		out, _ := json.Marshal(map[string]any{"data": map[string]any{"items": items}})
		return monid.RunResult{Status: "COMPLETED", Output: out, CostMicro: 500}, nil
	case "/free/reddit/subreddit-posts", "/reddit.subreddit_posts":
		out, _ := json.Marshal(map[string]any{"posts": []map[string]any{{"id": "r1", "url": "https://reddit.com/r1", "author": "ann",
			"title": "Lumen-4 local benchmarks", "likes": 400, "comments": 50, "subreddit": body["subreddit"], "postedAt": ts.Format(time.RFC3339)}}})
		if provider == "anyapi" {
			return monid.RunResult{Status: "COMPLETED", Output: json.RawMessage(`{"data":{"posts":[]}}`), CostMicro: 340}, nil
		}
		return monid.RunResult{Status: "COMPLETED", Output: out}, nil
	}
	return monid.RunResult{}, monid.ErrNotFound
}

type fakeLLM struct {
	mu      sync.Mutex
	prompts []string
	answers []string
}

func (f *fakeLLM) Complete(_ context.Context, _, user string) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.prompts = append(f.prompts, user)
	if len(f.answers) == 0 {
		return "", errors.New("no answer")
	}
	a := f.answers[0]
	f.answers = f.answers[1:]
	return a, nil
}

func setup(t *testing.T) (*Scanner, *fakeMonid, *fakeLLM, *time.Time) {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "s.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	now := time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC)
	r := model.Radar{ID: "r", Name: "R", Focus: "AI", Enabled: true, IntervalMin: 60, Queries: []model.Query{
		{Platform: model.X, Query: "lumen"}, {Platform: model.Reddit, Query: "LocalLLaMA"},
	}}
	if err := st.SaveRadar(context.Background(), r); err != nil {
		t.Fatal(err)
	}
	m := &fakeMonid{now: now, fail: map[string]error{}}
	l := &fakeLLM{}
	s := &Scanner{Store: st, Monid: m, LLM: l, Now: func() time.Time { return now }}
	return s, m, l, &now
}

const firstAnswer = `{"topics":[{"ref":"new","title":"Lumen-4 开源发布","summary":"大家在比较本地跑分和显存。","angle":"本地实测","kind":"launch","posts":[1,2,3,4]}]}`

func TestScanRoundAndContinuity(t *testing.T) {
	s, m, l, now := setup(t)
	ctx := context.Background()
	l.answers = []string{"garbage", firstAnswer}
	res, err := s.Scan(ctx, "r")
	if err != nil {
		t.Fatal(err)
	}
	if res.Calls != 2 || res.Posts != 4 || res.Kept != 4 || res.Topics != 1 || res.CostMicro != 500 || res.FinishedAt == 0 {
		t.Fatalf("scan = %+v", res)
	}
	if len(l.prompts) != 2 {
		t.Fatalf("rejected answer should be retried once, got %d prompts", len(l.prompts))
	}
	topics, _ := s.Store.Topics(ctx, store.TopicFilter{SinceMs: 0})
	if len(topics) != 1 || topics[0].Posts != 4 || topics[0].Platforms[model.Reddit] != 1 || topics[0].Angle != "本地实测" {
		t.Fatalf("topics = %+v", topics)
	}
	id := topics[0].ID
	if s.NextAt(ctx, model.Radar{ID: "r"}) != now.Add(time.Hour).UnixMilli() {
		t.Fatal("next scan should be one interval away")
	}
	if s.Tick(ctx) != 0 {
		t.Fatal("tick should not rescan before the radar is due")
	}

	*now = now.Add(61 * time.Minute)
	m.now = *now
	l.answers = []string{`{"topics":[{"ref":"T1","title":"Lumen-4 开源发布后续","summary":"更多人贴出量化版结果。","kind":"launch","posts":[1]}]}`}
	if s.Tick(ctx) != 1 {
		t.Fatal("tick should scan the due radar")
	}
	if !strings.Contains(l.prompts[2], "T1：Lumen-4 开源发布") || !strings.Contains(l.prompts[2], "［已归入 T1］") {
		t.Fatalf("second prompt should carry the tracked topic:\n%s", l.prompts[2])
	}
	again, _ := s.Store.Topic(ctx, id)
	if again.Title != "Lumen-4 开源发布后续" || again.Angle != "本地实测" || again.Posts != 4 {
		t.Fatalf("continued topic = %+v", again)
	}
	snaps, _ := s.Store.Snaps(ctx, []string{id}, 0)
	if len(snaps[id]) != 2 {
		t.Fatalf("snaps = %+v", snaps)
	}
}

func TestScanFallsBackAndRespectsBudget(t *testing.T) {
	s, m, l, _ := setup(t)
	ctx := context.Background()
	m.fail["sft/free/reddit/subreddit-posts"] = errors.New("429")
	l.answers = []string{firstAnswer}
	res, err := s.Scan(ctx, "r")
	if err != nil {
		t.Fatal(err)
	}
	if res.Calls != 3 || res.CostMicro != 840 || res.Failed != 0 {
		t.Fatalf("fallback scan = %+v", res)
	}
	ledger, err := s.Store.RecentCalls(ctx, 10)
	if err != nil || len(ledger) != 3 {
		t.Fatalf("ledger = %+v %v", ledger, err)
	}
	var free, fallback, paid int
	var cost int64
	for _, c := range ledger {
		if c.ScanID != res.ID || c.RadarID != "r" {
			t.Fatalf("call not tied to scan: %+v", c)
		}
		cost += c.CostMicro
		switch {
		case c.Fallback:
			fallback++
			if c.Free || !c.OK || c.CostMicro == 0 || c.Endpoint != "/reddit.subreddit_posts" {
				t.Fatalf("fallback call = %+v", c)
			}
		case c.Free:
			free++
			if c.OK || c.CostMicro != 0 {
				t.Fatalf("failed free call = %+v", c)
			}
		default:
			paid++
		}
	}
	if free != 1 || fallback != 1 || paid != 1 || cost != res.CostMicro {
		t.Fatalf("free=%d fallback=%d paid=%d cost=%d", free, fallback, paid, cost)
	}
	s.BudgetMicro = 100
	m.calls = nil
	delete(m.fail, "sft/free/reddit/subreddit-posts")
	l.answers = []string{`{"topics":[]}`}
	if _, err := s.Scan(ctx, "r"); err != nil {
		t.Fatal(err)
	}
	for _, c := range m.calls {
		if strings.HasPrefix(c, "anyapi") {
			t.Fatalf("over budget, paid call %s should be skipped", c)
		}
	}
	if s.SpentThisMonth(ctx) != 840 {
		t.Fatalf("spent = %d", s.SpentThisMonth(ctx))
	}
}

func TestScanNothingCollectedRetriesSoon(t *testing.T) {
	s, m, _, now := setup(t)
	ctx := context.Background()
	m.fail["anyapi/twitter.search"] = errors.New("504")
	m.fail["sft/free/reddit/subreddit-posts"] = errors.New("504")
	m.fail["anyapi/reddit.subreddit_posts"] = errors.New("504")
	res, err := s.Scan(ctx, "r")
	if !errors.Is(err, errNothingCollected) || res.Failed != 2 || res.Error == "" {
		t.Fatalf("res = %+v, err = %v", res, err)
	}
	if s.NextAt(ctx, model.Radar{ID: "r"}) != now.Add(retryAfter).UnixMilli() {
		t.Fatal("an empty round should retry soon")
	}
	list, _ := s.Store.Scans(ctx, "r", 5)
	if len(list) != 1 || list[0].Error == "" {
		t.Fatalf("failed scan should be logged: %+v", list)
	}
}

func TestScanGuards(t *testing.T) {
	s, _, _, _ := setup(t)
	ctx := context.Background()
	if _, err := s.Scan(ctx, "missing"); !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("missing radar: %v", err)
	}
	s.claim("r")
	if _, err := s.Scan(ctx, "r"); !errors.Is(err, ErrBusy) {
		t.Fatalf("busy radar: %v", err)
	}
	if b := s.Busy(); len(b) != 1 || b[0] != "r" {
		t.Fatalf("busy = %v", b)
	}
	s.release("r")
	unready := &Scanner{Store: s.Store}
	if _, err := unready.Scan(ctx, "r"); !errors.Is(err, ErrNotConfigured) || unready.Tick(ctx) != 0 {
		t.Fatal("an unconfigured scanner must not scan")
	}
}

func TestEvery(t *testing.T) {
	if Every(model.Radar{}) != 3*time.Hour || Every(model.Radar{IntervalMin: 5}) != 30*time.Minute || Every(model.Radar{IntervalMin: 90}) != 90*time.Minute {
		t.Fatal("interval bounds")
	}
}

func TestLoopStopsWithContext(t *testing.T) {
	s, _, _, _ := setup(t)
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		s.Loop(ctx, time.Millisecond)
		close(done)
	}()
	time.Sleep(5 * time.Millisecond)
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("loop did not stop")
	}
}
