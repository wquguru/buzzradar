package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"github.com/wquguru/buzzradar/server/internal/model"
)

const radarColumns = "id, name, focus, color, icon, queries, exclude, enabled, interval_min, created_at"

func scanRadar(row interface{ Scan(...any) error }) (model.Radar, error) {
	var r model.Radar
	var queries, exclude string
	var enabled int
	if err := row.Scan(&r.ID, &r.Name, &r.Focus, &r.Color, &r.Icon, &queries, &exclude, &enabled, &r.IntervalMin, &r.CreatedAt); err != nil {
		return r, err
	}
	r.Enabled = enabled == 1
	r.Queries, r.Exclude = []model.Query{}, []string{}
	_ = json.Unmarshal([]byte(queries), &r.Queries)
	_ = json.Unmarshal([]byte(exclude), &r.Exclude)
	return r, nil
}

func (s *Store) Radars(ctx context.Context) ([]model.Radar, error) {
	rows, err := s.db.QueryContext(ctx, "SELECT "+radarColumns+" FROM radars ORDER BY position, created_at")
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []model.Radar{}
	for rows.Next() {
		r, err := scanRadar(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func (s *Store) Radar(ctx context.Context, id string) (model.Radar, error) {
	r, err := scanRadar(s.db.QueryRowContext(ctx, "SELECT "+radarColumns+" FROM radars WHERE id = ?", id))
	if errors.Is(err, sql.ErrNoRows) {
		return r, ErrNotFound
	}
	return r, err
}

func (s *Store) SaveRadar(ctx context.Context, r model.Radar) error {
	if r.Queries == nil {
		r.Queries = []model.Query{}
	}
	if r.Exclude == nil {
		r.Exclude = []string{}
	}
	enabled := 0
	if r.Enabled {
		enabled = 1
	}
	_, err := s.db.ExecContext(ctx, `INSERT INTO radars(id, name, focus, color, icon, queries, exclude, enabled, interval_min, position, created_at)
		VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COUNT(*) FROM radars), ?)
		ON CONFLICT(id) DO UPDATE SET name = excluded.name, focus = excluded.focus, color = excluded.color, icon = excluded.icon,
		queries = excluded.queries, exclude = excluded.exclude, enabled = excluded.enabled, interval_min = excluded.interval_min`,
		r.ID, r.Name, r.Focus, r.Color, r.Icon, encode(r.Queries), encode(r.Exclude), enabled, r.IntervalMin, r.CreatedAt)
	return err
}

func (s *Store) DeleteRadar(ctx context.Context, id string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	res, err := tx.ExecContext(ctx, "DELETE FROM radars WHERE id = ?", id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	for _, q := range []string{
		"DELETE FROM snaps WHERE topic_id IN (SELECT id FROM topics WHERE radar_id = ?)",
		"DELETE FROM topic_posts WHERE topic_id IN (SELECT id FROM topics WHERE radar_id = ?)",
		"DELETE FROM topics WHERE radar_id = ?",
		"DELETE FROM scans WHERE radar_id = ?",
	} {
		if _, err := tx.ExecContext(ctx, q, id); err != nil {
			return err
		}
	}
	return tx.Commit()
}
