package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/wquguru/buzzradar/server/internal/api"
	"github.com/wquguru/buzzradar/server/internal/config"
	"github.com/wquguru/buzzradar/server/internal/demo"
	"github.com/wquguru/buzzradar/server/internal/llm"
	"github.com/wquguru/buzzradar/server/internal/monid"
	"github.com/wquguru/buzzradar/server/internal/scan"
	"github.com/wquguru/buzzradar/server/internal/store"
)

var version = "dev"

const usage = `buzzradar — 爆点雷达

usage:
  buzzradar              start the API server and the scan scheduler
  buzzradar scan <id>    scan one radar now and print the result
  buzzradar digest       print the current board as Markdown
  buzzradar demo         load the demo data set into an empty database
  buzzradar version
`

func main() {
	os.Exit(exitCode())
}

func exitCode() int {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, os.Args[1:], config.FromEnv(nil), os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, "buzzradar:", err)
		return 1
	}
	return 0
}

func run(ctx context.Context, argv []string, cfg config.Config, out io.Writer) error {
	cmd := "serve"
	if len(argv) > 0 {
		cmd = argv[0]
	}
	switch cmd {
	case "version", "--version":
		_, err := fmt.Fprintln(out, version)
		return err
	case "help", "-h", "--help":
		_, err := fmt.Fprint(out, usage)
		return err
	}
	if err := os.MkdirAll(filepath.Dir(cfg.DBPath), 0o755); err != nil {
		return err
	}
	st, err := store.Open(cfg.DBPath)
	if err != nil {
		return err
	}
	defer func() { _ = st.Close() }()
	log := slog.New(slog.NewTextHandler(os.Stderr, nil))
	sc := newScanner(cfg, st, log)
	nowMs := time.Now().UnixMilli()
	switch cmd {
	case "serve":
		return serve(ctx, cfg, st, sc, log)
	case "demo":
		if err := demo.Seed(ctx, st, nowMs); err != nil {
			return err
		}
		_, err := fmt.Fprintln(out, "demo data loaded")
		return err
	case "scan":
		if len(argv) < 2 {
			return errors.New("usage: buzzradar scan <radar-id>")
		}
		if cfg.SeedRadars {
			if err := demo.SeedRadars(ctx, st, nowMs); err != nil {
				return err
			}
		}
		res, err := sc.Scan(ctx, argv[1])
		if err != nil {
			return err
		}
		_, err = fmt.Fprintf(out, "radar %s: %d calls (%d failed), %d posts, %d kept, %d topics, $%.4f\n",
			res.RadarID, res.Calls, res.Failed, res.Posts, res.Kept, res.Topics, float64(res.CostMicro)/1e6)
		return err
	case "digest":
		return digest(ctx, st, out)
	}
	return fmt.Errorf("unknown command %q\n\n%s", cmd, usage)
}

func newScanner(cfg config.Config, st *store.Store, log *slog.Logger) *scan.Scanner {
	sc := &scan.Scanner{Store: st, Log: log, BudgetMicro: cfg.BudgetMicro}
	if cfg.MonidKey != "" {
		sc.Monid = &monid.Client{Key: cfg.MonidKey, Base: cfg.MonidBase}
	}
	if cfg.LLMKey != "" {
		sc.LLM = &llm.Client{BaseURL: cfg.LLMBaseURL, Key: cfg.LLMKey, Model: cfg.LLMModel}
	}
	return sc
}

func newServer(cfg config.Config, st *store.Store, sc *scan.Scanner, log *slog.Logger) *api.Server {
	return &api.Server{Store: st, Scanner: sc, AdminToken: cfg.AdminToken, Demo: cfg.Demo, BudgetMicro: cfg.BudgetMicro, LLMModel: cfg.LLMModel, Log: log}
}

func serve(ctx context.Context, cfg config.Config, st *store.Store, sc *scan.Scanner, log *slog.Logger) error {
	if err := seed(ctx, cfg, st); err != nil {
		if ctx.Err() != nil {
			return nil
		}
		return err
	}
	if sc.Ready() && !cfg.Demo {
		go sc.Loop(ctx, time.Minute)
	}
	srv := &http.Server{Addr: cfg.Addr, Handler: newServer(cfg, st, sc, log).Handler(), ReadHeaderTimeout: 10 * time.Second}
	errc := make(chan error, 1)
	go func() { errc <- srv.ListenAndServe() }()
	log.Info("buzzradar: listening", "addr", cfg.Addr, "scanning", sc.Ready() && !cfg.Demo, "demo", cfg.Demo, "admin", cfg.AdminToken != "")
	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return srv.Shutdown(shutdown)
}

func seed(ctx context.Context, cfg config.Config, st *store.Store) error {
	nowMs := time.Now().UnixMilli()
	switch {
	case cfg.Demo:
		return demo.Seed(ctx, st, nowMs)
	case cfg.SeedRadars:
		return demo.SeedRadars(ctx, st, nowMs)
	}
	return nil
}

func digest(ctx context.Context, st *store.Store, out io.Writer) error {
	h := newServer(config.Config{}, st, nil, nil).Handler()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "/api/digest.md", nil)
	if err != nil {
		return err
	}
	rec := &recorder{w: out, header: http.Header{}}
	h.ServeHTTP(rec, req)
	if rec.status >= 300 {
		return fmt.Errorf("digest: status %d", rec.status)
	}
	return nil
}

type recorder struct {
	w      io.Writer
	header http.Header
	status int
}

func (r *recorder) Header() http.Header         { return r.header }
func (r *recorder) Write(b []byte) (int, error) { return r.w.Write(b) }
func (r *recorder) WriteHeader(status int)      { r.status = status }
