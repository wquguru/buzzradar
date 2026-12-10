package store

import (
	"context"
	"database/sql"
	"errors"

	"github.com/wquguru/buzzradar/server/internal/model"
)

const scanColumns = "id, radar_id, started_at, finished_at, calls, failed, posts, kept, topics, cost_micro, platforms, error, llm_tokens, llm_cost_micro"

func scanScan(row interface{ Scan(...any) error }) (model.Scan, error) {
	var sc model.Scan
	var platforms string
	err := row.Scan(&sc.ID, &sc.RadarID, &sc.StartedAt, &sc.FinishedAt, &sc.Calls, &sc.Failed, &sc.Posts, &sc.Kept,
		&sc.Topics, &sc.CostMicro, &platforms, &sc.Error, &sc.LLMTokens, &sc.LLMCost)
	sc.Platforms = platformCounts(platforms)
	return sc, err
}

func (s *Store) StartScan(ctx context.Context, radarID string, at int64) (int64, error) {
	res, err := s.db.ExecContext(ctx, "INSERT INTO scans(radar_id, started_at) VALUES(?, ?)", radarID, at)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (s *Store) FinishScan(ctx context.Context, sc model.Scan) error {
	_, err := s.db.ExecContext(ctx, `UPDATE scans SET finished_at = ?, calls = ?, failed = ?, posts = ?, kept = ?, topics = ?,
		cost_micro = ?, platforms = ?, error = ?, llm_tokens = ?, llm_cost_micro = ? WHERE id = ?`,
		sc.FinishedAt, sc.Calls, sc.Failed, sc.Posts, sc.Kept, sc.Topics, sc.CostMicro, encode(sc.Platforms), sc.Error, sc.LLMTokens, sc.LLMCost, sc.ID)
	return err
}

func (s *Store) Scans(ctx context.Context, radarID string, limit int) ([]model.Scan, error) {
	q := "SELECT " + scanColumns + " FROM scans"
	var params []any
	if radarID != "" {
		q += " WHERE radar_id = ?"
		params = append(params, radarID)
	}
	q += " ORDER BY started_at DESC, id DESC LIMIT ?"
	params = append(params, limit)
	rows, err := s.db.QueryContext(ctx, q, params...)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []model.Scan{}
	for rows.Next() {
		sc, err := scanScan(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, sc)
	}
	return out, rows.Err()
}

func (s *Store) LastGoodScan(ctx context.Context, radarID string) (model.Scan, error) {
	q := "SELECT " + scanColumns + " FROM scans WHERE finished_at > 0 AND posts > 0"
	var params []any
	if radarID != "" {
		q += " AND radar_id = ?"
		params = append(params, radarID)
	}
	sc, err := scanScan(s.db.QueryRowContext(ctx, q+" ORDER BY finished_at DESC LIMIT 1", params...))
	if errors.Is(err, sql.ErrNoRows) {
		return sc, ErrNotFound
	}
	return sc, err
}

func (s *Store) SpendSince(ctx context.Context, sinceMs int64) (int64, error) {
	var total sql.NullInt64
	err := s.db.QueryRowContext(ctx, "SELECT SUM(cost_micro) FROM scans WHERE started_at >= ?", sinceMs).Scan(&total)
	return total.Int64, err
}
