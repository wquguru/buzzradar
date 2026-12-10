package store

import (
	"context"
	"database/sql"
	"errors"
	"strings"

	"github.com/wquguru/buzzradar/server/internal/model"
)

const postColumns = "id, platform, url, author, author_name, followers, community, text, posted_at, likes, comments, shares, views, first_seen, last_seen"

const topicColumns = "id, radar_id, title, summary, angle, kind, heat, peak_heat, peak_at, posts, authors, platforms, zh_posts, first_seen, last_seen, updated_at"

func scanPost(row interface{ Scan(...any) error }) (model.Post, error) {
	var p model.Post
	err := row.Scan(&p.ID, &p.Platform, &p.URL, &p.Author, &p.AuthorName, &p.Followers, &p.Community, &p.Text,
		&p.PostedAt, &p.Likes, &p.Comments, &p.Shares, &p.Views, &p.FirstSeen, &p.LastSeen)
	return p, err
}

func scanTopic(row interface{ Scan(...any) error }) (model.Topic, error) {
	var t model.Topic
	var platforms string
	err := row.Scan(&t.ID, &t.RadarID, &t.Title, &t.Summary, &t.Angle, &t.Kind, &t.Heat, &t.PeakHeat, &t.PeakAt,
		&t.Posts, &t.Authors, &platforms, &t.ZhPosts, &t.FirstSeen, &t.LastSeen, &t.UpdatedAt)
	t.Platforms = platformCounts(platforms)
	return t, err
}

func (s *Store) UpsertPosts(ctx context.Context, posts []model.Post) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	stmt, err := tx.PrepareContext(ctx, `INSERT INTO posts(`+postColumns+`) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
		ON CONFLICT(id) DO UPDATE SET likes = MAX(likes, excluded.likes), comments = MAX(comments, excluded.comments),
		shares = MAX(shares, excluded.shares), views = MAX(views, excluded.views), last_seen = excluded.last_seen,
		text = CASE WHEN length(excluded.text) > length(text) THEN excluded.text ELSE text END`)
	if err != nil {
		return err
	}
	defer func() { _ = stmt.Close() }()
	for _, p := range posts {
		if _, err := stmt.ExecContext(ctx, p.ID, p.Platform, p.URL, p.Author, p.AuthorName, p.Followers, p.Community, p.Text,
			p.PostedAt, p.Likes, p.Comments, p.Shares, p.Views, p.FirstSeen, p.LastSeen); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (s *Store) PostsByIDs(ctx context.Context, ids []string) (map[string]model.Post, error) {
	out := map[string]model.Post{}
	for _, part := range chunks(ids) {
		rows, err := s.db.QueryContext(ctx, "SELECT "+postColumns+" FROM posts WHERE id IN ("+placeholders(len(part))+")", args(part)...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			p, err := scanPost(rows)
			if err != nil {
				_ = rows.Close()
				return nil, err
			}
			out[p.ID] = p
		}
		_ = rows.Close()
	}
	return out, nil
}

func (s *Store) TopicPostIDs(ctx context.Context, topicIDs []string) (map[string][]string, error) {
	out := map[string][]string{}
	for _, part := range chunks(topicIDs) {
		rows, err := s.db.QueryContext(ctx, "SELECT topic_id, post_id FROM topic_posts WHERE topic_id IN ("+placeholders(len(part))+")", args(part)...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var tid, pid string
			if err := rows.Scan(&tid, &pid); err != nil {
				_ = rows.Close()
				return nil, err
			}
			out[tid] = append(out[tid], pid)
		}
		_ = rows.Close()
	}
	return out, nil
}

func (s *Store) TopicPosts(ctx context.Context, topicID string) ([]model.Post, error) {
	rows, err := s.db.QueryContext(ctx, "SELECT "+prefixed("p", postColumns)+" FROM posts p JOIN topic_posts tp ON tp.post_id = p.id WHERE tp.topic_id = ?", topicID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []model.Post{}
	for rows.Next() {
		p, err := scanPost(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func prefixed(alias, columns string) string {
	parts := strings.Split(columns, ", ")
	for i, c := range parts {
		parts[i] = alias + "." + c
	}
	return strings.Join(parts, ", ")
}

type TopicFilter struct {
	RadarID  string
	SinceMs  int64
	Limit    int
	ByFirst  bool
	MinPosts int64
}

func (s *Store) Topics(ctx context.Context, f TopicFilter) ([]model.Topic, error) {
	q := "SELECT " + topicColumns + " FROM topics WHERE last_seen >= ? AND posts >= ?"
	params := []any{f.SinceMs, f.MinPosts}
	if f.ByFirst {
		q = "SELECT " + topicColumns + " FROM topics WHERE first_seen >= ? AND posts >= ?"
	}
	if f.RadarID != "" {
		q += " AND radar_id = ?"
		params = append(params, f.RadarID)
	}
	if f.ByFirst {
		q += " ORDER BY first_seen DESC"
	} else {
		q += " ORDER BY heat DESC"
	}
	if f.Limit > 0 {
		q += " LIMIT ?"
		params = append(params, f.Limit)
	}
	rows, err := s.db.QueryContext(ctx, q, params...)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []model.Topic{}
	for rows.Next() {
		t, err := scanTopic(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

func (s *Store) Topic(ctx context.Context, id string) (model.Topic, error) {
	t, err := scanTopic(s.db.QueryRowContext(ctx, "SELECT "+topicColumns+" FROM topics WHERE id = ?", id))
	if errors.Is(err, sql.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

func (s *Store) Snaps(ctx context.Context, topicIDs []string, sinceMs int64) (map[string][]model.Snap, error) {
	out := map[string][]model.Snap{}
	for _, part := range chunks(topicIDs) {
		rows, err := s.db.QueryContext(ctx, "SELECT topic_id, at, heat, posts FROM snaps WHERE at >= ? AND topic_id IN ("+placeholders(len(part))+") ORDER BY at",
			append([]any{sinceMs}, args(part)...)...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var sn model.Snap
			if err := rows.Scan(&sn.TopicID, &sn.At, &sn.Heat, &sn.Posts); err != nil {
				_ = rows.Close()
				return nil, err
			}
			out[sn.TopicID] = append(out[sn.TopicID], sn)
		}
		_ = rows.Close()
	}
	return out, nil
}

type Round struct {
	At     int64
	Topics []model.Topic
	Links  map[string][]string
}

func (s *Store) SaveRound(ctx context.Context, r Round) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, t := range r.Topics {
		if _, err := tx.ExecContext(ctx, `INSERT INTO topics(`+topicColumns+`) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
			ON CONFLICT(id) DO UPDATE SET title = excluded.title, summary = excluded.summary, angle = excluded.angle,
			kind = excluded.kind, heat = excluded.heat, posts = excluded.posts, authors = excluded.authors,
			platforms = excluded.platforms, zh_posts = excluded.zh_posts, last_seen = excluded.last_seen, updated_at = excluded.updated_at,
			peak_at = CASE WHEN excluded.heat > peak_heat THEN excluded.updated_at ELSE peak_at END,
			peak_heat = MAX(peak_heat, excluded.heat)`,
			t.ID, t.RadarID, t.Title, t.Summary, t.Angle, t.Kind, t.Heat, t.Heat, r.At, t.Posts, t.Authors, encode(t.Platforms), t.ZhPosts,
			t.FirstSeen, t.LastSeen, r.At); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, "INSERT OR REPLACE INTO snaps(topic_id, at, heat, posts) VALUES(?, ?, ?, ?)", t.ID, r.At, t.Heat, t.Posts); err != nil {
			return err
		}
		for _, pid := range r.Links[t.ID] {
			if _, err := tx.ExecContext(ctx, "INSERT OR IGNORE INTO topic_posts(topic_id, post_id) VALUES(?, ?)", t.ID, pid); err != nil {
				return err
			}
		}
	}
	return tx.Commit()
}

func (s *Store) Prune(ctx context.Context, beforeMs int64) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, q := range []string{
		"DELETE FROM snaps WHERE topic_id IN (SELECT id FROM topics WHERE last_seen < ?)",
		"DELETE FROM topic_posts WHERE topic_id IN (SELECT id FROM topics WHERE last_seen < ?)",
		"DELETE FROM topics WHERE last_seen < ?",
		"DELETE FROM posts WHERE last_seen < ? AND id NOT IN (SELECT post_id FROM topic_posts)",
		"DELETE FROM calls WHERE at < ?",
	} {
		if _, err := tx.ExecContext(ctx, q, beforeMs); err != nil {
			return err
		}
	}
	return tx.Commit()
}

type Totals struct {
	Topics int64 `json:"topics"`
	Posts  int64 `json:"posts"`
	Scans  int64 `json:"scans"`
}

func (s *Store) Totals(ctx context.Context) (Totals, error) {
	var t Totals
	err := s.db.QueryRowContext(ctx, "SELECT (SELECT COUNT(*) FROM topics), (SELECT COUNT(*) FROM posts), (SELECT COUNT(*) FROM scans WHERE finished_at > 0)").
		Scan(&t.Topics, &t.Posts, &t.Scans)
	return t, err
}
