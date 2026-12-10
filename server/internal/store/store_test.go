package store

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"github.com/wquguru/buzzradar/server/internal/model"
)

func open(t *testing.T) *Store {
	t.Helper()
	st, err := Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	return st
}

func TestMigrateIsIdempotent(t *testing.T) {
	path := filepath.Join(t.TempDir(), "t.db")
	for range 2 {
		st, err := Open(path)
		if err != nil {
			t.Fatal(err)
		}
		if err := st.Ping(context.Background()); err != nil {
			t.Fatal(err)
		}
		_ = st.Close()
	}
}

func TestMeta(t *testing.T) {
	st, ctx := open(t), context.Background()
	if v, err := st.Meta(ctx, "missing"); err != nil || v != "" {
		t.Fatalf("missing meta = %q, %v", v, err)
	}
	if err := st.SetMeta(ctx, "k", "v1"); err != nil {
		t.Fatal(err)
	}
	if err := st.SetMeta(ctx, "k", "v2"); err != nil {
		t.Fatal(err)
	}
	if v, _ := st.Meta(ctx, "k"); v != "v2" {
		t.Fatalf("meta = %q", v)
	}
	for range 3 {
		if err := st.AddMetaInt(ctx, "n", 5); err != nil {
			t.Fatal(err)
		}
	}
	if st.MetaInt(ctx, "n") != 15 {
		t.Fatalf("counter = %d", st.MetaInt(ctx, "n"))
	}
}

func TestRadarCRUD(t *testing.T) {
	st, ctx := open(t), context.Background()
	r := model.Radar{ID: "a", Name: "A", Focus: "f", Color: "#000000", Enabled: true, IntervalMin: 60, CreatedAt: 1,
		Queries: []model.Query{{Platform: model.X, Query: "q"}}}
	if err := st.SaveRadar(ctx, r); err != nil {
		t.Fatal(err)
	}
	if err := st.SaveRadar(ctx, model.Radar{ID: "b", Name: "B", CreatedAt: 2}); err != nil {
		t.Fatal(err)
	}
	r.Name, r.Enabled = "A2", false
	if err := st.SaveRadar(ctx, r); err != nil {
		t.Fatal(err)
	}
	list, err := st.Radars(ctx)
	if err != nil || len(list) != 2 || list[0].ID != "a" || list[0].Name != "A2" || list[0].Enabled || len(list[0].Queries) != 1 {
		t.Fatalf("radars = %+v, %v", list, err)
	}
	if list[1].Queries == nil || list[1].Exclude == nil {
		t.Fatal("empty lists should decode as empty, not nil")
	}
	if err := st.SaveRound(ctx, Round{At: 10, Topics: []model.Topic{{ID: "t", RadarID: "a", Title: "T", FirstSeen: 10, LastSeen: 10}}}); err != nil {
		t.Fatal(err)
	}
	if err := st.DeleteRadar(ctx, "a"); err != nil {
		t.Fatal(err)
	}
	if _, err := st.Radar(ctx, "a"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("deleted radar: %v", err)
	}
	if _, err := st.Topic(ctx, "t"); !errors.Is(err, ErrNotFound) {
		t.Fatal("deleting a radar should delete its topics")
	}
	if err := st.DeleteRadar(ctx, "a"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("second delete: %v", err)
	}
}

func TestPostsUpsertKeepsMaxima(t *testing.T) {
	st, ctx := open(t), context.Background()
	p := model.Post{ID: "x:1", Platform: model.X, URL: "u", Text: "short", Likes: 100, Views: 9, PostedAt: 1, FirstSeen: 1, LastSeen: 1}
	if err := st.UpsertPosts(ctx, []model.Post{p}); err != nil {
		t.Fatal(err)
	}
	p.Likes, p.Views, p.Text, p.LastSeen = 50, 20, "a much longer text", 5
	if err := st.UpsertPosts(ctx, []model.Post{p}); err != nil {
		t.Fatal(err)
	}
	got, err := st.PostsByIDs(ctx, []string{"x:1", "missing"})
	if err != nil || len(got) != 1 {
		t.Fatalf("posts = %v, %v", got, err)
	}
	if g := got["x:1"]; g.Likes != 100 || g.Views != 20 || g.Text != "a much longer text" || g.LastSeen != 5 || g.FirstSeen != 1 {
		t.Fatalf("merged post = %+v", g)
	}
}

func TestRoundsTopicsSnapsAndPrune(t *testing.T) {
	st, ctx := open(t), context.Background()
	posts := []model.Post{
		{ID: "x:1", Platform: model.X, URL: "u1", PostedAt: 1, FirstSeen: 1, LastSeen: 1},
		{ID: "x:2", Platform: model.X, URL: "u2", PostedAt: 1, FirstSeen: 1, LastSeen: 1},
		{ID: "x:3", Platform: model.X, URL: "u3", PostedAt: 1, FirstSeen: 1, LastSeen: 1},
	}
	if err := st.UpsertPosts(ctx, posts); err != nil {
		t.Fatal(err)
	}
	a := model.Topic{ID: "a", RadarID: "r", Title: "A", Kind: model.KindLaunch, Heat: 10, Posts: 2, ZhPosts: 1, FirstSeen: 100, LastSeen: 100,
		Platforms: map[model.Platform]int64{model.X: 2}}
	b := model.Topic{ID: "b", RadarID: "q", Title: "B", Heat: 20, Posts: 1, FirstSeen: 100, LastSeen: 100}
	if err := st.SaveRound(ctx, Round{At: 100, Topics: []model.Topic{a, b}, Links: map[string][]string{"a": {"x:1", "x:2"}, "b": {"x:3"}}}); err != nil {
		t.Fatal(err)
	}
	a.Heat, a.LastSeen = 5, 200
	if err := st.SaveRound(ctx, Round{At: 200, Topics: []model.Topic{a}, Links: map[string][]string{"a": {"x:2"}}}); err != nil {
		t.Fatal(err)
	}
	got, err := st.Topic(ctx, "a")
	if err != nil || got.PeakHeat != 10 || got.PeakAt != 100 || got.Heat != 5 || got.Platforms[model.X] != 2 || got.ZhPosts != 1 {
		t.Fatalf("topic a = %+v, %v", got, err)
	}
	board, _ := st.Topics(ctx, TopicFilter{SinceMs: 0})
	if len(board) != 2 || board[0].ID != "b" {
		t.Fatalf("board should be by heat: %+v", board)
	}
	only, _ := st.Topics(ctx, TopicFilter{RadarID: "r", SinceMs: 0, Limit: 5})
	if len(only) != 1 || only[0].ID != "a" {
		t.Fatalf("radar filter: %+v", only)
	}
	strong, _ := st.Topics(ctx, TopicFilter{SinceMs: 0, MinPosts: 2, ByFirst: true})
	if len(strong) != 1 || strong[0].ID != "a" {
		t.Fatalf("min posts filter: %+v", strong)
	}
	links, _ := st.TopicPostIDs(ctx, []string{"a", "b"})
	if len(links["a"]) != 2 || len(links["b"]) != 1 {
		t.Fatalf("links = %v", links)
	}
	members, _ := st.TopicPosts(ctx, "a")
	if len(members) != 2 {
		t.Fatalf("members = %+v", members)
	}
	snaps, _ := st.Snaps(ctx, []string{"a"}, 0)
	if len(snaps["a"]) != 2 || snaps["a"][0].At != 100 || snaps["a"][1].Heat != 5 {
		t.Fatalf("snaps = %+v", snaps)
	}
	if err := st.Prune(ctx, 150); err != nil {
		t.Fatal(err)
	}
	if _, err := st.Topic(ctx, "b"); !errors.Is(err, ErrNotFound) {
		t.Fatal("stale topic should be pruned")
	}
	left, _ := st.PostsByIDs(ctx, []string{"x:1", "x:3"})
	if _, ok := left["x:3"]; ok {
		t.Fatal("orphaned stale post should be pruned")
	}
	if _, ok := left["x:1"]; !ok {
		t.Fatal("linked post must survive")
	}
	tot, _ := st.Totals(ctx)
	if tot.Topics != 1 || tot.Posts != 2 {
		t.Fatalf("totals = %+v", tot)
	}
}

func TestScans(t *testing.T) {
	st, ctx := open(t), context.Background()
	id, err := st.StartScan(ctx, "r", 1000)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := st.LastGoodScan(ctx, "r"); !errors.Is(err, ErrNotFound) {
		t.Fatal("unfinished scan is not good")
	}
	if err := st.FinishScan(ctx, model.Scan{ID: id, FinishedAt: 2000, Posts: 10, CostMicro: 500, Platforms: map[model.Platform]int64{model.X: 10}}); err != nil {
		t.Fatal(err)
	}
	id2, _ := st.StartScan(ctx, "q", 3000)
	_ = st.FinishScan(ctx, model.Scan{ID: id2, FinishedAt: 3100, Error: "boom", CostMicro: 100})
	good, err := st.LastGoodScan(ctx, "")
	if err != nil || good.ID != id || good.Platforms[model.X] != 10 {
		t.Fatalf("last good = %+v, %v", good, err)
	}
	list, _ := st.Scans(ctx, "", 10)
	if len(list) != 2 || list[0].ID != id2 || list[0].Error != "boom" {
		t.Fatalf("scans = %+v", list)
	}
	byRadar, _ := st.Scans(ctx, "r", 10)
	if len(byRadar) != 1 {
		t.Fatalf("filtered scans = %+v", byRadar)
	}
	if n, _ := st.SpendSince(ctx, 0); n != 600 {
		t.Fatalf("spend = %d", n)
	}
	if n, _ := st.SpendSince(ctx, 5000); n != 0 {
		t.Fatalf("spend after = %d", n)
	}
}

func TestChunks(t *testing.T) {
	ids := make([]string, 905)
	parts := chunks(ids)
	if len(parts) != 3 || len(parts[2]) != 105 || len(chunks(nil)) != 0 {
		t.Fatalf("chunks = %d", len(parts))
	}
	if placeholders(3) != "?,?,?" || placeholders(0) != "" {
		t.Fatal("placeholders")
	}
}
