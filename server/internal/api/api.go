package api

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/scan"
	"github.com/wquguru/buzzradar/server/internal/score"
	"github.com/wquguru/buzzradar/server/internal/store"
)

type Server struct {
	Store       *store.Store
	Scanner     *scan.Scanner
	AdminToken  string
	Demo        bool
	BudgetMicro int64
	LLMModel    string
	Now         func() time.Time
	Log         *slog.Logger
	Background  func(func())
}

func (s *Server) now() time.Time {
	if s.Now != nil {
		return s.Now().UTC()
	}
	return time.Now().UTC()
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", s.health)
	mux.HandleFunc("GET /api/overview", s.overview)
	mux.HandleFunc("GET /api/board", s.board)
	mux.HandleFunc("GET /api/topics/{id}", s.topic)
	mux.HandleFunc("GET /api/timeline", s.timeline)
	mux.HandleFunc("GET /api/scans", s.scans)
	mux.HandleFunc("GET /api/costs", s.costs)
	mux.HandleFunc("GET /api/digest.md", s.digest)
	mux.HandleFunc("GET /api/auth", s.admin(s.authCheck))
	mux.HandleFunc("POST /api/radars", s.admin(s.createRadar))
	mux.HandleFunc("PUT /api/radars/{id}", s.admin(s.updateRadar))
	mux.HandleFunc("DELETE /api/radars/{id}", s.admin(s.deleteRadar))
	mux.HandleFunc("POST /api/radars/{id}/scan", s.admin(s.startScan))
	return withHeaders(mux)
}

func withHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r)
	})
}

func (s *Server) admin(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.AdminToken == "" {
			writeError(w, http.StatusForbidden, "admin_disabled", "set BUZZRADAR_ADMIN_TOKEN to enable changes")
			return
		}
		got := strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
		if subtle.ConstantTimeCompare([]byte(got), []byte(s.AdminToken)) != 1 {
			writeError(w, http.StatusUnauthorized, "unauthorized", "wrong admin token")
			return
		}
		next(w, r)
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]string{"error": code, "message": msg})
}

func (s *Server) internal(w http.ResponseWriter, err error) {
	if s.Log != nil {
		s.Log.Error("api", "err", err)
	}
	writeError(w, http.StatusInternalServerError, "internal", "something went wrong")
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	if err := s.Store.Ping(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "db", "database unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) authCheck(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNoContent)
}

type radarOut struct {
	model.Radar
	NextAt   int64       `json:"nextAt"`
	LastScan *model.Scan `json:"lastScan"`
	Busy     bool        `json:"busy"`
	Topics   int         `json:"topics"`
	EstCost  int64       `json:"estCostMicro"`
}

type overviewOut struct {
	Now         int64        `json:"now"`
	Ready       bool         `json:"ready"`
	Demo        bool         `json:"demo"`
	AdminOn     bool         `json:"adminEnabled"`
	Radars      []radarOut   `json:"radars"`
	Totals      store.Totals `json:"totals"`
	SpendMicro  int64        `json:"spendMonthMicro"`
	BudgetMicro int64        `json:"budgetMicro"`
}

func (s *Server) overview(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	radars, err := s.Store.Radars(ctx)
	if err != nil {
		s.internal(w, err)
		return
	}
	nowMs := s.now().UnixMilli()
	active, err := s.Store.Topics(ctx, store.TopicFilter{SinceMs: nowMs - scan.ActiveWindow.Milliseconds()})
	if err != nil {
		s.internal(w, err)
		return
	}
	perRadar := map[string]int{}
	for _, t := range active {
		perRadar[t.RadarID]++
	}
	busy := map[string]bool{}
	ready := false
	var spend int64
	if s.Scanner != nil {
		for _, id := range s.Scanner.Busy() {
			busy[id] = true
		}
		ready = s.Scanner.Ready()
		spend = s.Scanner.SpentThisMonth(ctx)
	}
	out := overviewOut{Now: nowMs, Ready: ready, Demo: s.Demo, AdminOn: s.AdminToken != "", Radars: []radarOut{},
		SpendMicro: spend, BudgetMicro: s.BudgetMicro}
	for _, rd := range radars {
		ro := radarOut{Radar: rd, Busy: busy[rd.ID], Topics: perRadar[rd.ID], NextAt: s.Store.MetaInt(ctx, "due:"+rd.ID)}
		if sc, err := s.Store.LastGoodScan(ctx, rd.ID); err == nil {
			ro.LastScan = &sc
		}
		ro.EstCost = estimate(rd, s.now())
		out.Radars = append(out.Radars, ro)
	}
	if out.Totals, err = s.Store.Totals(ctx); err != nil {
		s.internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

type postOut struct {
	model.Post
	Score float64 `json:"score"`
}

type topicOut struct {
	model.Topic
	Score      int            `json:"score"`
	Momentum   model.Momentum `json:"momentum"`
	ZhGap      bool           `json:"zhGap"`
	Spark      []float64      `json:"spark"`
	Top        []postOut      `json:"top"`
	RadarName  string         `json:"radarName"`
	RadarColor string         `json:"radarColor"`
	RadarIcon  string         `json:"radarIcon"`
}

type boardOut struct {
	UpdatedAt int64              `json:"updatedAt"`
	Topics    []topicOut         `json:"topics"`
	Kinds     map[string]int     `json:"kinds"`
	Platforms map[string]int64   `json:"platforms"`
	LastScan  *model.Scan        `json:"lastScan"`
	Radars    map[string]radarMi `json:"radars"`
}

type radarMi struct {
	Name  string `json:"name"`
	Color string `json:"color"`
	Icon  string `json:"icon"`
}

func (s *Server) radarIndex(ctx context.Context) (map[string]radarMi, error) {
	radars, err := s.Store.Radars(ctx)
	if err != nil {
		return nil, err
	}
	out := map[string]radarMi{}
	for _, r := range radars {
		out[r.ID] = radarMi{Name: r.Name, Color: r.Color, Icon: r.Icon}
	}
	return out, nil
}

const sparkWindow = 48 * time.Hour

func (s *Server) decorate(ctx context.Context, topics []model.Topic, topN int, radars map[string]radarMi) ([]topicOut, error) {
	nowMs := s.now().UnixMilli()
	ids := make([]string, len(topics))
	top := 0.0
	for i, t := range topics {
		ids[i] = t.ID
		top = max(top, t.Heat)
	}
	snaps, err := s.Store.Snaps(ctx, ids, nowMs-sparkWindow.Milliseconds())
	if err != nil {
		return nil, err
	}
	var links map[string][]string
	posts := map[string]model.Post{}
	if topN > 0 {
		if links, err = s.Store.TopicPostIDs(ctx, ids); err != nil {
			return nil, err
		}
		var all []string
		for _, l := range links {
			all = append(all, l...)
		}
		if posts, err = s.Store.PostsByIDs(ctx, all); err != nil {
			return nil, err
		}
	}
	out := make([]topicOut, 0, len(topics))
	for _, t := range topics {
		o := topicOut{Topic: t, Score: score.Relative(t.Heat, top), Spark: []float64{}, Top: []postOut{},
			Momentum: score.MomentumOf(t.FirstSeen, snaps[t.ID], t.Heat, nowMs)}
		o.ZhGap = score.ChineseGap(t, o.Momentum)
		for _, sn := range snaps[t.ID] {
			o.Spark = append(o.Spark, sn.Heat)
		}
		if rd, ok := radars[t.RadarID]; ok {
			o.RadarName, o.RadarColor, o.RadarIcon = rd.Name, rd.Color, rd.Icon
		}
		var members []model.Post
		for _, pid := range links[t.ID] {
			if p, ok := posts[pid]; ok {
				members = append(members, p)
			}
		}
		o.Top = rankPosts(members, nowMs, topN)
		out = append(out, o)
	}
	return out, nil
}

func rankPosts(posts []model.Post, nowMs int64, n int) []postOut {
	out := make([]postOut, 0, len(posts))
	for _, p := range posts {
		out = append(out, postOut{Post: p, Score: score.PostScore(p, nowMs)})
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Score > out[j].Score })
	if n > 0 && len(out) > n {
		out = out[:n]
	}
	return out
}

func (s *Server) board(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	radarID := r.URL.Query().Get("radar")
	kind := model.Kind(r.URL.Query().Get("kind"))
	nowMs := s.now().UnixMilli()
	all, err := s.Store.Topics(ctx, store.TopicFilter{RadarID: radarID, SinceMs: nowMs - scan.ActiveWindow.Milliseconds(), Limit: 200})
	if err != nil {
		s.internal(w, err)
		return
	}
	out := boardOut{Topics: []topicOut{}, Kinds: map[string]int{"all": len(all)}, Platforms: map[string]int64{}}
	var picked []model.Topic
	for _, t := range all {
		out.Kinds[string(t.Kind)]++
		for p, n := range t.Platforms {
			out.Platforms[string(p)] += n
		}
		if kind == "" || t.Kind == kind {
			picked = append(picked, t)
		}
	}
	if out.Radars, err = s.radarIndex(ctx); err != nil {
		s.internal(w, err)
		return
	}
	if out.Topics, err = s.decorate(ctx, picked, 3, out.Radars); err != nil {
		s.internal(w, err)
		return
	}
	if sc, err := s.Store.LastGoodScan(ctx, radarID); err == nil {
		out.LastScan = &sc
		out.UpdatedAt = sc.FinishedAt
	}
	writeJSON(w, http.StatusOK, out)
}

type topicDetail struct {
	Topic topicOut     `json:"topic"`
	Posts []postOut    `json:"posts"`
	Snaps []model.Snap `json:"snaps"`
}

func (s *Server) topic(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	t, err := s.Store.Topic(ctx, r.PathValue("id"))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "no such topic")
		return
	}
	if err != nil {
		s.internal(w, err)
		return
	}
	radars, err := s.radarIndex(ctx)
	if err != nil {
		s.internal(w, err)
		return
	}
	nowMs := s.now().UnixMilli()
	peers, err := s.Store.Topics(ctx, store.TopicFilter{SinceMs: nowMs - scan.ActiveWindow.Milliseconds(), Limit: 1})
	if err != nil {
		s.internal(w, err)
		return
	}
	decorated, err := s.decorate(ctx, []model.Topic{t}, 3, radars)
	if err != nil {
		s.internal(w, err)
		return
	}
	d := decorated[0]
	if len(peers) > 0 {
		d.Score = score.Relative(t.Heat, max(peers[0].Heat, t.Heat))
	}
	posts, err := s.Store.TopicPosts(ctx, t.ID)
	if err != nil {
		s.internal(w, err)
		return
	}
	snaps, err := s.Store.Snaps(ctx, []string{t.ID}, 0)
	if err != nil {
		s.internal(w, err)
		return
	}
	all := snaps[t.ID]
	if all == nil {
		all = []model.Snap{}
	}
	writeJSON(w, http.StatusOK, topicDetail{Topic: d, Posts: rankPosts(posts, nowMs, 80), Snaps: all})
}

type dayOut struct {
	Date  string  `json:"date"`
	Count int     `json:"count"`
	Peak  float64 `json:"peak"`
}

type timelineOut struct {
	Days   []dayOut   `json:"days"`
	Bursts []topicOut `json:"bursts"`
}

func (s *Server) timeline(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	days, err := strconv.Atoi(r.URL.Query().Get("days"))
	if err != nil || days <= 0 || days > 30 {
		days = 14
	}
	now := s.now()
	start := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC).AddDate(0, 0, -(days - 1))
	topics, err := s.Store.Topics(ctx, store.TopicFilter{RadarID: r.URL.Query().Get("radar"), SinceMs: start.UnixMilli(), ByFirst: true, MinPosts: 2, Limit: 300})
	if err != nil {
		s.internal(w, err)
		return
	}
	idx := map[string]int{}
	out := timelineOut{Days: []dayOut{}}
	for i := range days {
		d := start.AddDate(0, 0, i).Format("2006-01-02")
		idx[d] = i
		out.Days = append(out.Days, dayOut{Date: d})
	}
	for _, t := range topics {
		d := time.UnixMilli(t.FirstSeen).UTC().Format("2006-01-02")
		if i, ok := idx[d]; ok {
			out.Days[i].Count++
			out.Days[i].Peak = max(out.Days[i].Peak, t.PeakHeat)
		}
	}
	radars, err := s.radarIndex(ctx)
	if err != nil {
		s.internal(w, err)
		return
	}
	if out.Bursts, err = s.decorate(ctx, topics, 1, radars); err != nil {
		s.internal(w, err)
		return
	}
	top := 0.0
	for _, t := range topics {
		top = max(top, t.PeakHeat)
	}
	for i := range out.Bursts {
		out.Bursts[i].Score = score.Relative(out.Bursts[i].PeakHeat, top)
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) scans(w http.ResponseWriter, r *http.Request) {
	limit, err := strconv.Atoi(r.URL.Query().Get("limit"))
	if err != nil || limit <= 0 || limit > 200 {
		limit = 40
	}
	list, err := s.Store.Scans(r.Context(), r.URL.Query().Get("radar"), limit)
	if err != nil {
		s.internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"scans": list})
}

var slugRe = regexp.MustCompile(`[^a-z0-9]+`)

var colorRe = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

var iconRe = regexp.MustCompile(`^[a-z][a-z0-9-]{0,23}$`)

func slugify(s string) string {
	return strings.Trim(slugRe.ReplaceAllString(strings.ToLower(s), "-"), "-")
}

func validateRadar(rd *model.Radar) string {
	rd.Name = strings.TrimSpace(rd.Name)
	rd.Focus = strings.TrimSpace(rd.Focus)
	if rd.Name == "" || len([]rune(rd.Name)) > 40 {
		return "name is required (≤ 40 characters)"
	}
	if rd.Focus == "" || len([]rune(rd.Focus)) > 400 {
		return "focus is required (≤ 400 characters)"
	}
	if rd.Color == "" {
		rd.Color = "#2F7BFF"
	}
	if !colorRe.MatchString(rd.Color) {
		return "color must look like #12abef"
	}
	if rd.Icon != "" && !iconRe.MatchString(rd.Icon) {
		return "icon must be a short lowercase name"
	}
	var qs []model.Query
	for _, q := range rd.Queries {
		q.Query = strings.TrimSpace(q.Query)
		if q.Query == "" {
			continue
		}
		if !model.ValidPlatform(q.Platform) {
			return "unknown platform " + string(q.Platform)
		}
		qs = append(qs, q)
	}
	if len(qs) == 0 || len(qs) > 40 {
		return "add between 1 and 40 queries"
	}
	rd.Queries = qs
	if rd.IntervalMin == 0 {
		rd.IntervalMin = 180
	}
	if rd.IntervalMin < 30 || rd.IntervalMin > 1440 {
		return "intervalMin must be between 30 and 1440"
	}
	return ""
}

func (s *Server) decodeRadar(w http.ResponseWriter, r *http.Request) (model.Radar, bool) {
	var rd model.Radar
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&rd); err != nil {
		writeError(w, http.StatusBadRequest, "bad_json", err.Error())
		return rd, false
	}
	if msg := validateRadar(&rd); msg != "" {
		writeError(w, http.StatusBadRequest, "invalid", msg)
		return rd, false
	}
	return rd, true
}

func (s *Server) createRadar(w http.ResponseWriter, r *http.Request) {
	rd, ok := s.decodeRadar(w, r)
	if !ok {
		return
	}
	rd.ID = slugify(rd.ID)
	if rd.ID == "" {
		rd.ID = slugify(rd.Name)
	}
	if rd.ID == "" {
		rd.ID = "radar-" + strconv.FormatInt(s.now().UnixMilli(), 36)
	}
	if _, err := s.Store.Radar(r.Context(), rd.ID); err == nil {
		writeError(w, http.StatusConflict, "exists", "a radar with this id exists")
		return
	}
	rd.CreatedAt = s.now().UnixMilli()
	if err := s.Store.SaveRadar(r.Context(), rd); err != nil {
		s.internal(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, rd)
}

func (s *Server) updateRadar(w http.ResponseWriter, r *http.Request) {
	cur, err := s.Store.Radar(r.Context(), r.PathValue("id"))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "no such radar")
		return
	}
	if err != nil {
		s.internal(w, err)
		return
	}
	rd, ok := s.decodeRadar(w, r)
	if !ok {
		return
	}
	rd.ID, rd.CreatedAt = cur.ID, cur.CreatedAt
	if err := s.Store.SaveRadar(r.Context(), rd); err != nil {
		s.internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, rd)
}

func (s *Server) deleteRadar(w http.ResponseWriter, r *http.Request) {
	err := s.Store.DeleteRadar(r.Context(), r.PathValue("id"))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "no such radar")
		return
	}
	if err != nil {
		s.internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) startScan(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if s.Scanner == nil || !s.Scanner.Ready() {
		writeError(w, http.StatusServiceUnavailable, "not_configured", "set MONID_API_KEY and an LLM key to scan")
		return
	}
	if _, err := s.Store.Radar(r.Context(), id); errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "no such radar")
		return
	}
	for _, b := range s.Scanner.Busy() {
		if b == id {
			writeError(w, http.StatusConflict, "busy", "this radar is already scanning")
			return
		}
	}
	run := s.Background
	if run == nil {
		run = func(f func()) { go f() }
	}
	run(func() {
		if _, err := s.Scanner.Scan(context.WithoutCancel(r.Context()), id); err != nil && s.Log != nil {
			s.Log.Warn("api: scan", "radar", id, "err", err)
		}
	})
	writeJSON(w, http.StatusAccepted, map[string]any{"started": true, "radar": id})
}
