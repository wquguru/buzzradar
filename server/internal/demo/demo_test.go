package demo

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/wquguru/buzzradar/server/internal/model"
	"github.com/wquguru/buzzradar/server/internal/score"
	"github.com/wquguru/buzzradar/server/internal/store"
)

func TestDefaultRadarsAreValid(t *testing.T) {
	seen := map[string]bool{}
	for _, r := range DefaultRadars(1) {
		if seen[r.ID] || r.Name == "" || r.Focus == "" || len(r.Queries) == 0 || !r.Enabled {
			t.Fatalf("radar = %+v", r)
		}
		seen[r.ID] = true
		for _, q := range r.Queries {
			if !model.ValidPlatform(q.Platform) || q.Query == "" {
				t.Fatalf("query = %+v", q)
			}
		}
	}
}

func TestSeedIsCompleteAndIdempotent(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "d.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = st.Close() }()
	ctx := context.Background()
	now := time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC).UnixMilli()
	if err := Seed(ctx, st, now); err != nil {
		t.Fatal(err)
	}
	first, _ := st.Totals(ctx)
	if err := Seed(ctx, st, now); err != nil {
		t.Fatal(err)
	}
	second, _ := st.Totals(ctx)
	if first != second || first.Topics != int64(len(fixtures)+len(history)) || first.Scans == 0 {
		t.Fatalf("totals = %+v then %+v", first, second)
	}
	active, _ := st.Topics(ctx, store.TopicFilter{SinceMs: now - 36*3600*1000})
	if len(active) != len(fixtures) {
		t.Fatalf("active topics = %d, want %d", len(active), len(fixtures))
	}
	ids := make([]string, len(active))
	for i, a := range active {
		ids[i] = a.ID
	}
	snaps, _ := st.Snaps(ctx, ids, 0)
	counts := map[model.Momentum]int{}
	for _, a := range active {
		counts[score.MomentumOf(a.FirstSeen, snaps[a.ID], a.Heat, now)]++
	}
	for _, m := range []model.Momentum{model.MomentumNew, model.MomentumRising, model.MomentumSteady, model.MomentumCooling} {
		if counts[m] == 0 {
			t.Errorf("demo should include a %s topic: %v", m, counts)
		}
	}
	if err := SeedRadars(ctx, st, now); err != nil {
		t.Fatal(err)
	}
	radars, _ := st.Radars(ctx)
	if len(radars) != 4 {
		t.Fatalf("radars = %d", len(radars))
	}
}
