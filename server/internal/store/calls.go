package store

import (
	"context"
	"database/sql"
	"sort"

	"github.com/wquguru/buzzradar/server/internal/model"
)

func bit(b bool) int {
	if b {
		return 1
	}
	return 0
}

func (s *Store) AddCalls(ctx context.Context, calls []model.Call) error {
	if len(calls) == 0 {
		return nil
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	stmt, err := tx.PrepareContext(ctx, `INSERT INTO calls(scan_id, radar_id, at, platform, provider, endpoint, free, fallback, ok, posts, cost_micro, ms)
		VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
	if err != nil {
		return err
	}
	defer func() { _ = stmt.Close() }()
	for _, c := range calls {
		if _, err := stmt.ExecContext(ctx, c.ScanID, c.RadarID, c.At, c.Platform, c.Provider, c.Endpoint, bit(c.Free), bit(c.Fallback), bit(c.OK), c.Posts, c.CostMicro, c.Ms); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (s *Store) RecentCalls(ctx context.Context, limit int) ([]model.Call, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, scan_id, radar_id, at, platform, provider, endpoint, free, fallback, ok, posts, cost_micro, ms
		FROM calls ORDER BY at DESC, id DESC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []model.Call{}
	for rows.Next() {
		var c model.Call
		var free, fallback, ok int
		if err := rows.Scan(&c.ID, &c.ScanID, &c.RadarID, &c.At, &c.Platform, &c.Provider, &c.Endpoint, &free, &fallback, &ok, &c.Posts, &c.CostMicro, &c.Ms); err != nil {
			return nil, err
		}
		c.Free, c.Fallback, c.OK = free == 1, fallback == 1, ok == 1
		out = append(out, c)
	}
	return out, rows.Err()
}

type EndpointStat struct {
	Platform  model.Platform `json:"platform"`
	Provider  string         `json:"provider"`
	Endpoint  string         `json:"endpoint"`
	Free      bool           `json:"free"`
	Calls     int64          `json:"calls"`
	OK        int64          `json:"ok"`
	Fallbacks int64          `json:"fallbacks"`
	Posts     int64          `json:"posts"`
	CostMicro int64          `json:"costMicro"`
	AvgMs     int64          `json:"avgMs"`
}

func (s *Store) EndpointStats(ctx context.Context, sinceMs int64) ([]EndpointStat, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT platform, provider, endpoint, free, COUNT(*), SUM(ok), SUM(fallback), SUM(posts), SUM(cost_micro), CAST(AVG(ms) AS INTEGER)
		FROM calls WHERE at >= ? GROUP BY platform, provider, endpoint, free ORDER BY SUM(cost_micro) DESC, COUNT(*) DESC`, sinceMs)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []EndpointStat{}
	for rows.Next() {
		var e EndpointStat
		var free int
		if err := rows.Scan(&e.Platform, &e.Provider, &e.Endpoint, &free, &e.Calls, &e.OK, &e.Fallbacks, &e.Posts, &e.CostMicro, &e.AvgMs); err != nil {
			return nil, err
		}
		e.Free = free == 1
		out = append(out, e)
	}
	return out, rows.Err()
}

type DayCost struct {
	Day       int64 `json:"day"`
	FreeCalls int64 `json:"freeCalls"`
	PaidCalls int64 `json:"paidCalls"`
	CostMicro int64 `json:"costMicro"`
	LLMCost   int64 `json:"llmCostMicro"`
}

const dayMs = 24 * 3600 * 1000

func (s *Store) DailyCosts(ctx context.Context, sinceMs int64) ([]DayCost, error) {
	byDay := map[int64]*DayCost{}
	get := func(d int64) *DayCost {
		if byDay[d] == nil {
			byDay[d] = &DayCost{Day: d * dayMs}
		}
		return byDay[d]
	}
	rows, err := s.db.QueryContext(ctx, `SELECT at / ?, SUM(free), SUM(1 - free), SUM(cost_micro) FROM calls WHERE at >= ? GROUP BY at / ?`, dayMs, sinceMs, dayMs)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var d, free, paid, cost int64
		if err := rows.Scan(&d, &free, &paid, &cost); err != nil {
			_ = rows.Close()
			return nil, err
		}
		dc := get(d)
		dc.FreeCalls, dc.PaidCalls, dc.CostMicro = free, paid, cost
	}
	_ = rows.Close()
	rows, err = s.db.QueryContext(ctx, `SELECT started_at / ?, SUM(llm_cost_micro) FROM scans WHERE started_at >= ? GROUP BY started_at / ?`, dayMs, sinceMs, dayMs)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var d, cost int64
		if err := rows.Scan(&d, &cost); err != nil {
			return nil, err
		}
		get(d).LLMCost = cost
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	out := make([]DayCost, 0, len(byDay))
	for _, dc := range byDay {
		out = append(out, *dc)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Day < out[j].Day })
	return out, nil
}

type RadarCost struct {
	RadarID   string `json:"radarId"`
	Calls     int64  `json:"calls"`
	FreeCalls int64  `json:"freeCalls"`
	CostMicro int64  `json:"costMicro"`
	Posts     int64  `json:"posts"`
}

func (s *Store) RadarCosts(ctx context.Context, sinceMs int64) ([]RadarCost, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT radar_id, COUNT(*), SUM(free), SUM(cost_micro), SUM(posts) FROM calls WHERE at >= ? GROUP BY radar_id ORDER BY SUM(cost_micro) DESC`, sinceMs)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []RadarCost{}
	for rows.Next() {
		var r RadarCost
		if err := rows.Scan(&r.RadarID, &r.Calls, &r.FreeCalls, &r.CostMicro, &r.Posts); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

type ScanSpend struct {
	Scans     int64 `json:"scans"`
	Calls     int64 `json:"calls"`
	CostMicro int64 `json:"costMicro"`
	LLMTokens int64 `json:"llmTokens"`
	LLMCost   int64 `json:"llmCostMicro"`
	Topics    int64 `json:"topics"`
	Posts     int64 `json:"posts"`
	FirstCall int64 `json:"firstCallAt"`
}

func (s *Store) SpendSummary(ctx context.Context, sinceMs int64) (ScanSpend, error) {
	var out ScanSpend
	var calls, cost, tokens, llmCost, topics, posts sql.NullInt64
	err := s.db.QueryRowContext(ctx, `SELECT COUNT(*), SUM(calls), SUM(cost_micro), SUM(llm_tokens), SUM(llm_cost_micro), SUM(topics), SUM(posts)
		FROM scans WHERE started_at >= ? AND finished_at > 0`, sinceMs).Scan(&out.Scans, &calls, &cost, &tokens, &llmCost, &topics, &posts)
	if err != nil {
		return out, err
	}
	out.Calls, out.CostMicro, out.LLMTokens, out.LLMCost, out.Topics, out.Posts = calls.Int64, cost.Int64, tokens.Int64, llmCost.Int64, topics.Int64, posts.Int64
	var first sql.NullInt64
	if err := s.db.QueryRowContext(ctx, "SELECT MIN(at) FROM calls").Scan(&first); err != nil {
		return out, err
	}
	out.FirstCall = first.Int64
	return out, nil
}
