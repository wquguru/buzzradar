package scan

import (
	"context"
	"errors"
	"log/slog"
	"sort"
	"strconv"
	"sync"
	"time"

	"github.com/wquguru/buzzradar/server/internal/collect"
	"github.com/wquguru/buzzradar/server/internal/group"
	"github.com/wquguru/buzzradar/server/internal/llm"
	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/monid"
	"github.com/wquguru/buzzradar/server/internal/score"
	"github.com/wquguru/buzzradar/server/internal/store"
)

const (
	ActiveWindow   = 36 * time.Hour
	maxForModel    = 140
	maxCurrent     = 30
	concurrency    = 4
	callTimeout    = 2 * time.Minute
	retention      = 30 * 24 * time.Hour
	retryAfter     = 30 * time.Minute
	defaultEvery   = 180
	minEveryMinute = 30
)

var (
	ErrBusy             = errors.New("scan: radar is already scanning")
	ErrNotConfigured    = errors.New("scan: monid key or llm not configured")
	errNothingCollected = errors.New("scan: no posts collected")
)

type Runner interface {
	Run(ctx context.Context, provider, endpoint string, body map[string]any, maxCost float64) (monid.RunResult, error)
}

type Scanner struct {
	Store       *store.Store
	Monid       Runner
	LLM         llm.Completer
	Now         func() time.Time
	Log         *slog.Logger
	BudgetMicro int64

	mu   sync.Mutex
	busy map[string]bool
}

func (s *Scanner) Ready() bool { return s.Monid != nil && s.LLM != nil }

func (s *Scanner) now() time.Time {
	if s.Now != nil {
		return s.Now().UTC()
	}
	return time.Now().UTC()
}

func (s *Scanner) log() *slog.Logger {
	if s.Log != nil {
		return s.Log
	}
	return slog.Default()
}

func (s *Scanner) Busy() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []string{}
	for id, b := range s.busy {
		if b {
			out = append(out, id)
		}
	}
	sort.Strings(out)
	return out
}

func (s *Scanner) claim(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.busy == nil {
		s.busy = map[string]bool{}
	}
	if s.busy[id] {
		return false
	}
	s.busy[id] = true
	return true
}

func (s *Scanner) release(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.busy, id)
}

func Every(r model.Radar) time.Duration {
	m := r.IntervalMin
	if m <= 0 {
		m = defaultEvery
	}
	return time.Duration(max(m, minEveryMinute)) * time.Minute
}

func dueKey(id string) string { return "due:" + id }

func (s *Scanner) NextAt(ctx context.Context, r model.Radar) int64 {
	return s.Store.MetaInt(ctx, dueKey(r.ID))
}

func (s *Scanner) Tick(ctx context.Context) int {
	if !s.Ready() {
		return 0
	}
	radars, err := s.Store.Radars(ctx)
	if err != nil {
		s.log().Warn("scan: list radars", "err", err)
		return 0
	}
	ran := 0
	for _, r := range radars {
		if !r.Enabled || s.now().UnixMilli() < s.NextAt(ctx, r) {
			continue
		}
		if _, err := s.Scan(ctx, r.ID); err == nil {
			ran++
		}
	}
	return ran
}

func (s *Scanner) Loop(ctx context.Context, every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		s.Tick(ctx)
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

func (s *Scanner) Scan(ctx context.Context, radarID string) (model.Scan, error) {
	if !s.Ready() {
		return model.Scan{}, ErrNotConfigured
	}
	r, err := s.Store.Radar(ctx, radarID)
	if err != nil {
		return model.Scan{}, err
	}
	if !s.claim(r.ID) {
		return model.Scan{}, ErrBusy
	}
	defer s.release(r.ID)
	now := s.now()
	id, err := s.Store.StartScan(ctx, r.ID, now.UnixMilli())
	if err != nil {
		return model.Scan{}, err
	}
	sc, err := s.round(ctx, r, now)
	sc.ID, sc.RadarID, sc.StartedAt, sc.FinishedAt = id, r.ID, now.UnixMilli(), s.now().UnixMilli()
	next := now.Add(Every(r))
	if err != nil {
		sc.Error = err.Error()
		if errors.Is(err, errNothingCollected) {
			next = now.Add(retryAfter)
		}
		s.log().Warn("scan: round failed", "radar", r.ID, "err", err)
	}
	for i := range sc.Ledger {
		sc.Ledger[i].ScanID = id
	}
	if cerr := s.Store.AddCalls(ctx, sc.Ledger); cerr != nil {
		s.log().Warn("scan: ledger", "radar", r.ID, "err", cerr)
	}
	if ferr := s.Store.FinishScan(ctx, sc); ferr != nil {
		return sc, ferr
	}
	_ = s.Store.SetMeta(ctx, dueKey(r.ID), strconv.FormatInt(next.UnixMilli(), 10))
	s.log().Info("scan: round", "radar", r.ID, "calls", sc.Calls, "failed", sc.Failed, "posts", sc.Posts, "kept", sc.Kept,
		"topics", sc.Topics, "cost_usd", float64(sc.CostMicro)/1e6)
	return sc, err
}

func monthStart(now time.Time) int64 {
	return time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC).UnixMilli()
}

func (s *Scanner) SpentThisMonth(ctx context.Context) int64 {
	n, _ := s.Store.SpendSince(ctx, monthStart(s.now()))
	return n
}

func (s *Scanner) round(ctx context.Context, r model.Radar, now time.Time) (model.Scan, error) {
	nowMs := now.UnixMilli()
	sources := collect.Plan(r, now)
	allowPaid := s.BudgetMicro <= 0 || s.SpentThisMonth(ctx) < s.BudgetMicro
	if !allowPaid {
		free := sources[:0]
		for _, src := range sources {
			if src.MaxCost == 0 {
				free = append(free, src)
			}
		}
		sources = free
	}
	posts, sc := s.collect(ctx, r.ID, sources, nowMs, allowPaid)
	if len(posts) == 0 {
		return sc, errNothingCollected
	}
	if err := s.Store.UpsertPosts(ctx, posts); err != nil {
		return sc, err
	}
	cand := make([]model.Post, 0, len(posts))
	for _, p := range posts {
		if score.Keep(p, r.Exclude, nowMs) {
			cand = append(cand, p)
		}
	}
	sort.SliceStable(cand, func(i, j int) bool { return score.PostScore(cand[i], nowMs) > score.PostScore(cand[j], nowMs) })
	if len(cand) > maxForModel {
		cand = cand[:maxForModel]
	}
	sc.Kept = int64(len(cand))

	current, err := s.Store.Topics(ctx, store.TopicFilter{RadarID: r.ID, SinceMs: nowMs - ActiveWindow.Milliseconds(), Limit: maxCurrent})
	if err != nil {
		return sc, err
	}
	ids := make([]string, len(current))
	for i, t := range current {
		ids[i] = t.ID
	}
	links, err := s.Store.TopicPostIDs(ctx, ids)
	if err != nil {
		return sc, err
	}
	assigned := map[string]string{}
	for tid, pids := range links {
		for _, pid := range pids {
			assigned[pid] = tid
		}
	}
	var groups []group.Group
	if len(cand) > 0 {
		m := &meter{inner: s.LLM}
		groups, err = group.Posts(ctx, m, r.Focus, cand, current, assigned, nowMs)
		if errors.Is(err, group.ErrRejected) {
			groups, err = group.Posts(ctx, m, r.Focus, cand, current, assigned, nowMs)
		}
		sc.LLMTokens, sc.LLMCost = m.total()
		if err != nil {
			return sc, err
		}
	}
	round, touched := merge(r.ID, current, groups, cand, nowMs)
	stored, err := s.Store.PostsByIDs(ctx, round.allPostIDs(links))
	if err != nil {
		return sc, err
	}
	var save store.Round
	save.At, save.Links = nowMs, round.newLinks
	for _, t := range round.topics {
		members := round.members(t.ID, links, stored)
		st := score.TopicStats(members, nowMs)
		t.Heat, t.Posts, t.Authors, t.Platforms, t.ZhPosts, t.UpdatedAt = st.Heat, st.Posts, st.Authors, st.Platforms, st.ZhPosts, nowMs
		if t.Posts > 0 {
			save.Topics = append(save.Topics, t)
		}
	}
	sc.Topics = int64(touched)
	if err := s.Store.SaveRound(ctx, save); err != nil {
		return sc, err
	}
	if err := s.Store.Prune(ctx, nowMs-retention.Milliseconds()); err != nil {
		s.log().Warn("scan: prune", "err", err)
	}
	return sc, nil
}

type merged struct {
	topics   []model.Topic
	newLinks map[string][]string
}

func merge(radarID string, current []model.Topic, groups []group.Group, cand []model.Post, nowMs int64) (merged, int) {
	byID := map[string]model.Topic{}
	order := []string{}
	for _, t := range current {
		byID[t.ID] = t
		order = append(order, t.ID)
	}
	m := merged{newLinks: map[string][]string{}}
	touched := 0
	for gi, g := range groups {
		id := g.Ref
		t, ok := byID[id]
		if !ok {
			id = "t" + strconv.FormatInt(nowMs, 36) + strconv.Itoa(gi)
			t = model.Topic{ID: id, RadarID: radarID, FirstSeen: nowMs}
			order = append(order, id)
		}
		t.Title, t.Summary, t.Kind, t.LastSeen = g.Title, g.Summary, g.Kind, nowMs
		if g.Angle != "" {
			t.Angle = g.Angle
		}
		byID[id] = t
		touched++
		for _, k := range g.Posts {
			m.newLinks[id] = append(m.newLinks[id], cand[k].ID)
		}
	}
	for _, id := range order {
		m.topics = append(m.topics, byID[id])
	}
	return m, touched
}

func (m merged) allPostIDs(links map[string][]string) []string {
	var out []string
	for _, t := range m.topics {
		out = append(out, links[t.ID]...)
		out = append(out, m.newLinks[t.ID]...)
	}
	return out
}

func (m merged) members(id string, links map[string][]string, stored map[string]model.Post) []model.Post {
	var out []model.Post
	seen := map[string]bool{}
	for _, pid := range append(append([]string{}, links[id]...), m.newLinks[id]...) {
		if p, ok := stored[pid]; ok && !seen[pid] {
			seen[pid] = true
			out = append(out, p)
		}
	}
	return out
}

type meter struct {
	inner llm.Completer
	mu    sync.Mutex
	used  llm.Usage
}

func (m *meter) Complete(ctx context.Context, system, user string) (string, error) {
	mc, ok := m.inner.(llm.Metered)
	if !ok {
		return m.inner.Complete(ctx, system, user)
	}
	text, u, err := mc.CompleteUsage(ctx, system, user)
	m.mu.Lock()
	m.used.Tokens += u.Tokens
	m.used.CostMicro += u.CostMicro
	m.mu.Unlock()
	return text, err
}

func (m *meter) total() (int64, int64) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.used.Tokens, m.used.CostMicro
}

func (s *Scanner) call(ctx context.Context, radarID string, src collect.Source, fallback bool) (monid.RunResult, model.Call, error) {
	start := s.now()
	res, err := s.Monid.Run(ctx, src.Provider, src.Endpoint, src.Body, src.MaxCost)
	c := model.Call{RadarID: radarID, At: start.UnixMilli(), Platform: src.Platform, Provider: src.Provider, Endpoint: src.Endpoint,
		Free: src.MaxCost == 0, Fallback: fallback, OK: err == nil, CostMicro: res.CostMicro, Ms: s.now().Sub(start).Milliseconds()}
	return res, c, err
}

func (s *Scanner) collect(ctx context.Context, radarID string, sources []collect.Source, nowMs int64, allowPaid bool) ([]model.Post, model.Scan) {
	sc := model.Scan{Platforms: map[model.Platform]int64{}}
	var mu sync.Mutex
	seen := map[string]int{}
	var out []model.Post
	sem := make(chan struct{}, concurrency)
	var wg sync.WaitGroup
	for _, src := range sources {
		wg.Add(1)
		sem <- struct{}{}
		go func(src collect.Source) {
			defer wg.Done()
			defer func() { <-sem }()
			cctx, cancel := context.WithTimeout(ctx, callTimeout)
			defer cancel()
			res, first, err := s.call(cctx, radarID, src, false)
			ledger := []model.Call{first}
			if err != nil && !errors.Is(err, monid.ErrNotFound) && src.Fallback != nil && allowPaid {
				src = *src.Fallback
				var second model.Call
				res, second, err = s.call(cctx, radarID, src, true)
				ledger = append(ledger, second)
			}
			var posts []model.Post
			if err == nil {
				posts, err = collect.Normalize(src, res.Output, nowMs)
			}
			last := &ledger[len(ledger)-1]
			last.OK, last.Posts = err == nil, int64(len(posts))
			mu.Lock()
			defer mu.Unlock()
			for _, c := range ledger {
				sc.Calls++
				sc.CostMicro += c.CostMicro
			}
			sc.Ledger = append(sc.Ledger, ledger...)
			if err != nil && !errors.Is(err, monid.ErrNotFound) {
				sc.Failed++
				s.log().Warn("scan: source", "platform", src.Platform, "endpoint", src.Endpoint, "err", err)
				return
			}
			for _, p := range posts {
				if i, ok := seen[p.ID]; ok {
					out[i].Likes, out[i].Comments = max(out[i].Likes, p.Likes), max(out[i].Comments, p.Comments)
					out[i].Shares, out[i].Views = max(out[i].Shares, p.Shares), max(out[i].Views, p.Views)
					continue
				}
				seen[p.ID] = len(out)
				out = append(out, p)
				sc.Platforms[p.Platform]++
			}
		}(src)
	}
	wg.Wait()
	sc.Posts = int64(len(out))
	return out, sc
}
