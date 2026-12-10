package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/wquguru/buzzradar/server/internal/demo"
	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/monid"
	"github.com/wquguru/buzzradar/server/internal/scan"
	"github.com/wquguru/buzzradar/server/internal/store"
)

var now = time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC)

type harness struct {
	t   *testing.T
	srv *Server
	h   http.Handler
}

func newHarness(t *testing.T, seed bool) *harness {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "a.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	if seed {
		if err := demo.Seed(context.Background(), st, now.UnixMilli()); err != nil {
			t.Fatal(err)
		}
	}
	srv := &Server{Store: st, AdminToken: "secret", BudgetMicro: 3_000_000, Now: func() time.Time { return now },
		Scanner: &scan.Scanner{Store: st, Now: func() time.Time { return now }}}
	return &harness{t: t, srv: srv, h: srv.Handler()}
}

func (h *harness) do(method, path, token, body string) *httptest.ResponseRecorder {
	h.t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.h.ServeHTTP(rec, req)
	return rec
}

func decode[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("decode %s: %v", rec.Body.String(), err)
	}
	return v
}

func TestHealthAndHeaders(t *testing.T) {
	h := newHarness(t, false)
	rec := h.do("GET", "/healthz", "", "")
	if rec.Code != 200 || rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("health = %d %v", rec.Code, rec.Header())
	}
}

func TestOverview(t *testing.T) {
	h := newHarness(t, true)
	o := decode[overviewOut](t, h.do("GET", "/api/overview", "", ""))
	if len(o.Radars) != 4 || o.Ready || !o.AdminOn || o.Totals.Topics == 0 || o.SpendMicro <= 0 || o.BudgetMicro != 3_000_000 {
		t.Fatalf("overview = %+v", o)
	}
	for _, r := range o.Radars {
		if r.LastScan == nil || r.Topics == 0 || r.NextAt == 0 || r.EstCost <= 0 {
			t.Fatalf("radar = %+v", r)
		}
	}
}

func TestBoard(t *testing.T) {
	h := newHarness(t, true)
	b := decode[boardOut](t, h.do("GET", "/api/board", "", ""))
	if len(b.Topics) != 16 || b.Topics[0].Score != 100 || b.UpdatedAt == 0 || b.Kinds["all"] != 16 || b.LastScan == nil {
		t.Fatalf("board = %d topics, kinds %v", len(b.Topics), b.Kinds)
	}
	seen := map[model.Momentum]bool{}
	for i, tp := range b.Topics {
		seen[tp.Momentum] = true
		if len(tp.Top) == 0 || len(tp.Top) > 3 || len(tp.Spark) < 2 || tp.RadarName == "" || tp.RadarColor == "" {
			t.Fatalf("topic %d = %+v", i, tp)
		}
		if i > 0 && tp.Heat > b.Topics[i-1].Heat {
			t.Fatal("board must be sorted by heat")
		}
	}
	for _, m := range []model.Momentum{model.MomentumNew, model.MomentumRising, model.MomentumSteady, model.MomentumCooling} {
		if !seen[m] {
			t.Errorf("demo board should show momentum %s", m)
		}
	}
	works := decode[boardOut](t, h.do("GET", "/api/board?kind=work", "", ""))
	for _, tp := range works.Topics {
		if tp.Kind != model.KindWork {
			t.Fatalf("kind filter leaked %s", tp.Kind)
		}
	}
	if works.Kinds["all"] != 16 || len(works.Topics) != works.Kinds["work"] {
		t.Fatalf("kind counts = %v, topics %d", works.Kinds, len(works.Topics))
	}
	one := decode[boardOut](t, h.do("GET", "/api/board?radar=ai-coding", "", ""))
	for _, tp := range one.Topics {
		if tp.RadarID != "ai-coding" {
			t.Fatal("radar filter leaked")
		}
	}
}

func TestTopicDetail(t *testing.T) {
	h := newHarness(t, true)
	d := decode[topicDetail](t, h.do("GET", "/api/topics/demo1", "", ""))
	if d.Topic.ID != "demo1" || len(d.Posts) != 31 || len(d.Snaps) < 3 || d.Topic.Score <= 0 || d.Topic.Score > 100 {
		t.Fatalf("detail = %+v posts=%d snaps=%d", d.Topic.Topic, len(d.Posts), len(d.Snaps))
	}
	for i := 1; i < len(d.Posts); i++ {
		if d.Posts[i].Score > d.Posts[i-1].Score {
			t.Fatal("posts must be ranked by score")
		}
	}
	if rec := h.do("GET", "/api/topics/nope", "", ""); rec.Code != 404 {
		t.Fatalf("missing topic = %d", rec.Code)
	}
}

func TestTimeline(t *testing.T) {
	h := newHarness(t, true)
	tl := decode[timelineOut](t, h.do("GET", "/api/timeline?days=7", "", ""))
	if len(tl.Days) != 7 || tl.Days[6].Date != "2026-12-09" {
		t.Fatalf("days = %+v", tl.Days)
	}
	total := 0
	for _, d := range tl.Days {
		total += d.Count
	}
	if total == 0 || total != len(tl.Bursts) {
		t.Fatalf("day counts %d vs bursts %d", total, len(tl.Bursts))
	}
	for i := 1; i < len(tl.Bursts); i++ {
		if tl.Bursts[i].FirstSeen > tl.Bursts[i-1].FirstSeen {
			t.Fatal("bursts must be newest first")
		}
	}
	if d := decode[timelineOut](t, h.do("GET", "/api/timeline?days=999", "", "")); len(d.Days) != 14 {
		t.Fatalf("bad days should default to 14, got %d", len(d.Days))
	}
}

func TestScansAndDigest(t *testing.T) {
	h := newHarness(t, true)
	sc := decode[map[string][]model.Scan](t, h.do("GET", "/api/scans?limit=5", "", ""))
	if len(sc["scans"]) != 5 {
		t.Fatalf("scans = %d", len(sc["scans"]))
	}
	rec := h.do("GET", "/api/digest.md", "", "")
	body := rec.Body.String()
	if !strings.HasPrefix(rec.Header().Get("Content-Type"), "text/markdown") || !strings.Contains(body, "## 1. ") || !strings.Contains(body, "可写角度") {
		t.Fatalf("digest:\n%s", body)
	}
	empty := newHarness(t, false)
	if !strings.Contains(empty.do("GET", "/api/digest.md", "", "").Body.String(), "还没有") {
		t.Fatal("empty digest should say so")
	}
}

func TestAdminGuard(t *testing.T) {
	h := newHarness(t, true)
	if rec := h.do("GET", "/api/auth", "", ""); rec.Code != 401 {
		t.Fatalf("no token = %d", rec.Code)
	}
	if rec := h.do("GET", "/api/auth", "wrong", ""); rec.Code != 401 {
		t.Fatalf("wrong token = %d", rec.Code)
	}
	if rec := h.do("GET", "/api/auth", "secret", ""); rec.Code != 204 {
		t.Fatalf("right token = %d", rec.Code)
	}
	h.srv.AdminToken = ""
	if rec := h.do("GET", "/api/auth", "", ""); rec.Code != 403 {
		t.Fatalf("admin off = %d", rec.Code)
	}
}

func TestRadarLifecycle(t *testing.T) {
	h := newHarness(t, true)
	body := `{"name":"Indie Hackers","focus":"独立开发者的产品发布","queries":[{"platform":"x","query":"\"just launched\" min_faves:200"},{"platform":"reddit","query":"SideProject"},{"platform":"x","query":"  "}]}`
	rec := h.do("POST", "/api/radars", "secret", body)
	if rec.Code != 201 {
		t.Fatalf("create = %d %s", rec.Code, rec.Body.String())
	}
	created := decode[model.Radar](t, rec)
	if created.ID != "indie-hackers" || len(created.Queries) != 2 || created.Color == "" || created.IntervalMin != 180 {
		t.Fatalf("created = %+v", created)
	}
	if rec := h.do("POST", "/api/radars", "secret", body); rec.Code != 409 {
		t.Fatalf("duplicate = %d", rec.Code)
	}
	bad := map[string]string{
		"no name":       `{"name":"","focus":"f","queries":[{"platform":"x","query":"q"}]}`,
		"no queries":    `{"name":"n","focus":"f","queries":[]}`,
		"bad platform":  `{"name":"n","focus":"f","queries":[{"platform":"myspace","query":"q"}]}`,
		"bad color":     `{"name":"n","focus":"f","color":"red","queries":[{"platform":"x","query":"q"}]}`,
		"bad icon":      `{"name":"n","focus":"f","icon":"<svg>","queries":[{"platform":"x","query":"q"}]}`,
		"bad interval":  `{"name":"n","focus":"f","intervalMin":5,"queries":[{"platform":"x","query":"q"}]}`,
		"unknown field": `{"name":"n","focus":"f","bogus":1,"queries":[{"platform":"x","query":"q"}]}`,
		"not json":      `{`,
	}
	for name, b := range bad {
		if rec := h.do("POST", "/api/radars", "secret", b); rec.Code != 400 {
			t.Errorf("%s = %d", name, rec.Code)
		}
	}
	upd := `{"name":"Indie","focus":"独立开发","color":"#112233","icon":"rocket","enabled":false,"intervalMin":60,"queries":[{"platform":"x","query":"q"}]}`
	rec = h.do("PUT", "/api/radars/indie-hackers", "secret", upd)
	got := decode[model.Radar](t, rec)
	if rec.Code != 200 || got.Name != "Indie" || got.Icon != "rocket" || got.Enabled || got.CreatedAt != created.CreatedAt {
		t.Fatalf("update = %d %+v", rec.Code, got)
	}
	if rec := h.do("PUT", "/api/radars/nope", "secret", upd); rec.Code != 404 {
		t.Fatalf("update missing = %d", rec.Code)
	}
	if rec := h.do("DELETE", "/api/radars/indie-hackers", "secret", ""); rec.Code != 204 {
		t.Fatalf("delete = %d", rec.Code)
	}
	if rec := h.do("DELETE", "/api/radars/indie-hackers", "secret", ""); rec.Code != 404 {
		t.Fatalf("delete again = %d", rec.Code)
	}
}

type stubMonid struct{}

func (stubMonid) Run(context.Context, string, string, map[string]any, float64) (monid.RunResult, error) {
	return monid.RunResult{}, monid.ErrNotFound
}

type stubLLM struct{}

func (stubLLM) Complete(context.Context, string, string) (string, error) { return `{"topics":[]}`, nil }

func TestStartScan(t *testing.T) {
	h := newHarness(t, true)
	if rec := h.do("POST", "/api/radars/ai-models/scan", "secret", ""); rec.Code != 503 {
		t.Fatalf("unconfigured scan = %d", rec.Code)
	}
	h.srv.Scanner.Monid, h.srv.Scanner.LLM = stubMonid{}, stubLLM{}
	var ran []func()
	h.srv.Background = func(f func()) { ran = append(ran, f) }
	if rec := h.do("POST", "/api/radars/nope/scan", "secret", ""); rec.Code != 404 {
		t.Fatalf("missing radar scan = %d", rec.Code)
	}
	rec := h.do("POST", "/api/radars/ai-models/scan", "secret", "")
	if rec.Code != 202 || len(ran) != 1 {
		t.Fatalf("scan = %d, background jobs %d", rec.Code, len(ran))
	}
	ran[0]()
	list := decode[map[string][]model.Scan](t, h.do("GET", "/api/scans?radar=ai-models&limit=1", "", ""))
	if len(list["scans"]) != 1 || list["scans"][0].Error == "" {
		t.Fatalf("background scan should be logged: %+v", list)
	}
}

func TestSlugify(t *testing.T) {
	cases := map[string]string{"Indie Hackers!": "indie-hackers", "  AI / 视频  ": "ai", "中文": ""}
	for in, want := range cases {
		if got := slugify(in); got != want {
			t.Errorf("slugify(%q) = %q, want %q", in, got, want)
		}
	}
	h := newHarness(t, false)
	rec := h.do("POST", "/api/radars", "secret", `{"name":"中文雷达","focus":"f","queries":[{"platform":"x","query":"q"}]}`)
	got := decode[model.Radar](t, rec)
	if !strings.HasPrefix(got.ID, "radar-") {
		t.Fatalf("non-latin names get a generated id, got %q", got.ID)
	}
	_, _ = io.Copy(io.Discard, rec.Body)
}

func TestCosts(t *testing.T) {
	h := newHarness(t, true)
	c := decode[costsOut](t, h.do("GET", "/api/costs", "", ""))
	if c.BudgetMicro != 3_000_000 || c.Month.Scans == 0 || c.Month.CostMicro <= 0 || c.Month.LLMCost <= 0 || c.Total.FirstCall == 0 {
		t.Fatalf("costs summary = %+v %+v", c.Month, c.Total)
	}
	if len(c.Plans) != 4 || len(c.Recent) != 40 || len(c.Days) == 0 || len(c.Radars) != 4 {
		t.Fatalf("plans=%d recent=%d days=%d radars=%d", len(c.Plans), len(c.Recent), len(c.Days), len(c.Radars))
	}
	var free, paid bool
	for _, e := range c.Endpoints {
		if e.Free {
			free = free || e.CostMicro == 0
		} else {
			paid = paid || e.CostMicro > 0
		}
	}
	if !free || !paid {
		t.Fatalf("endpoints = %+v", c.Endpoints)
	}
	for _, p := range c.Plans {
		if len(p.Sources) == 0 || p.EveryMin <= 0 || p.MonthMicro != p.RoundMicro*int64(month/time.Duration(p.EveryMin)/time.Minute) {
			t.Fatalf("plan = %+v", p)
		}
	}
	empty := decode[costsOut](t, newHarness(t, false).do("GET", "/api/costs", "", ""))
	if empty.Endpoints == nil || empty.Recent == nil || empty.Days == nil || empty.Radars == nil || len(empty.Plans) != 0 {
		t.Fatalf("empty costs should give empty lists: %+v", empty)
	}
}

func TestDigestLeadsWithChineseGapsBeyondTopList(t *testing.T) {
	var topics []topicOut
	for i := range 20 {
		topics = append(topics, topicOut{Topic: model.Topic{Title: "话题" + strconv.Itoa(100 + i)[1:], Angle: "角度"}, Momentum: model.MomentumSteady})
	}
	topics[18].ZhGap, topics[18].Momentum = true, model.MomentumRising
	body := renderDigest(topics, time.Unix(0, 0))
	if !strings.Contains(body, "## 抢发") || !strings.Contains(body, "- 话题18（升温") {
		t.Fatalf("gap beyond the top list should lead:\n%s", body)
	}
	if strings.Contains(body, "## 16. ") || !strings.Contains(body, "## 15. ") {
		t.Fatalf("main list should stop at 15:\n%s", body)
	}
}
