package api

import (
	"net/http"
	"time"

	"github.com/wquguru/buzzradar/server/internal/collect"
	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/scan"
	"github.com/wquguru/buzzradar/server/internal/store"
)

type planSource struct {
	Platform model.Platform `json:"platform"`
	Provider string         `json:"provider"`
	Endpoint string         `json:"endpoint"`
	Free     bool           `json:"free"`
	EstMicro int64          `json:"estMicro"`
	Fallback string         `json:"fallback"`
	Query    string         `json:"query"`
}

type planOut struct {
	RadarID    string       `json:"radarId"`
	Name       string       `json:"name"`
	Color      string       `json:"color"`
	Icon       string       `json:"icon"`
	EveryMin   int64        `json:"everyMin"`
	RoundMicro int64        `json:"roundMicro"`
	MonthMicro int64        `json:"monthMicro"`
	Sources    []planSource `json:"sources"`
}

type costsOut struct {
	Now         int64                `json:"now"`
	Demo        bool                 `json:"demo"`
	MonthStart  int64                `json:"monthStart"`
	BudgetMicro int64                `json:"budgetMicro"`
	LLMModel    string               `json:"llmModel"`
	Month       store.ScanSpend      `json:"month"`
	Total       store.ScanSpend      `json:"total"`
	Endpoints   []store.EndpointStat `json:"endpoints"`
	Days        []store.DayCost      `json:"days"`
	Radars      []store.RadarCost    `json:"radars"`
	Recent      []model.Call         `json:"recent"`
	Plans       []planOut            `json:"plans"`
}

const month = 30 * 24 * time.Hour

func plan(r model.Radar, now time.Time) planOut {
	srcs := collect.Plan(r, now)
	every := scan.Every(r)
	round := collect.EstimateCostMicro(srcs)
	p := planOut{RadarID: r.ID, Name: r.Name, Color: r.Color, Icon: r.Icon, EveryMin: int64(every / time.Minute), RoundMicro: round,
		MonthMicro: round * int64(month/every), Sources: []planSource{}}
	queries := make([]string, 0, len(r.Queries))
	for _, q := range r.Queries {
		if q.Query != "" {
			queries = append(queries, q.Query)
		}
	}
	for i, s := range srcs {
		ps := planSource{Platform: s.Platform, Provider: s.Provider, Endpoint: s.Endpoint, Free: s.MaxCost == 0,
			EstMicro: collect.EstimateCostMicro([]collect.Source{s})}
		if s.Fallback != nil {
			ps.Fallback = s.Fallback.Endpoint
		}
		if i < len(queries) {
			ps.Query = queries[i]
		}
		p.Sources = append(p.Sources, ps)
	}
	return p
}

func (s *Server) costs(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	now := s.now()
	nowMs := now.UnixMilli()
	start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC).UnixMilli()
	out := costsOut{Now: nowMs, Demo: s.Demo, MonthStart: start, BudgetMicro: s.BudgetMicro, LLMModel: s.LLMModel, Plans: []planOut{}}
	var err error
	if out.Month, err = s.Store.SpendSummary(ctx, start); err != nil {
		s.internal(w, err)
		return
	}
	if out.Total, err = s.Store.SpendSummary(ctx, 0); err != nil {
		s.internal(w, err)
		return
	}
	if out.Endpoints, err = s.Store.EndpointStats(ctx, nowMs-month.Milliseconds()); err != nil {
		s.internal(w, err)
		return
	}
	if out.Days, err = s.Store.DailyCosts(ctx, nowMs-14*24*time.Hour.Milliseconds()); err != nil {
		s.internal(w, err)
		return
	}
	if out.Radars, err = s.Store.RadarCosts(ctx, start); err != nil {
		s.internal(w, err)
		return
	}
	if out.Recent, err = s.Store.RecentCalls(ctx, 40); err != nil {
		s.internal(w, err)
		return
	}
	radars, err := s.Store.Radars(ctx)
	if err != nil {
		s.internal(w, err)
		return
	}
	for _, rd := range radars {
		if rd.Enabled {
			out.Plans = append(out.Plans, plan(rd, now))
		}
	}
	writeJSON(w, http.StatusOK, out)
}
