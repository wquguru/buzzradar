package main

import (
	"bytes"
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/wquguru/buzzradar/server/internal/config"
)

func cfg(t *testing.T) config.Config {
	t.Helper()
	c := config.FromEnv(func(string) string { return "" })
	c.DBPath = filepath.Join(t.TempDir(), "nested", "c.db")
	return c
}

func TestVersionAndHelp(t *testing.T) {
	var out bytes.Buffer
	if err := run(context.Background(), []string{"version"}, cfg(t), &out); err != nil || strings.TrimSpace(out.String()) != version {
		t.Fatalf("version = %q, %v", out.String(), err)
	}
	out.Reset()
	if err := run(context.Background(), []string{"help"}, cfg(t), &out); err != nil || !strings.Contains(out.String(), "buzzradar scan") {
		t.Fatalf("help = %q, %v", out.String(), err)
	}
}

func TestDemoThenDigest(t *testing.T) {
	c := cfg(t)
	var out bytes.Buffer
	if err := run(context.Background(), []string{"demo"}, c, &out); err != nil {
		t.Fatal(err)
	}
	out.Reset()
	if err := run(context.Background(), []string{"digest"}, c, &out); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(out.String(), "# 爆点雷达") || !strings.Contains(out.String(), "## 1. ") {
		t.Fatalf("digest = %s", out.String())
	}
}

func TestScanNeedsKeysAndArgs(t *testing.T) {
	c := cfg(t)
	if err := run(context.Background(), []string{"scan"}, c, &bytes.Buffer{}); err == nil {
		t.Fatal("scan without a radar id should fail")
	}
	if err := run(context.Background(), []string{"scan", "ai-models"}, c, &bytes.Buffer{}); err == nil || !strings.Contains(err.Error(), "not configured") {
		t.Fatalf("scan without keys: %v", err)
	}
	if err := run(context.Background(), []string{"bogus"}, c, &bytes.Buffer{}); err == nil {
		t.Fatal("unknown command should fail")
	}
}

func TestServeStopsCleanlyWhenCancelledDuringSeed(t *testing.T) {
	c := cfg(t)
	c.Addr = "127.0.0.1:0"
	c.Demo = true
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := run(ctx, nil, c, &bytes.Buffer{}); err != nil {
		t.Fatalf("serve: %v", err)
	}
}

func TestServeStopsWithContext(t *testing.T) {
	c := cfg(t)
	c.Addr = "127.0.0.1:0"
	c.Demo = true
	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(3 * time.Second)
		cancel()
	}()
	if err := run(ctx, nil, c, &bytes.Buffer{}); err != nil {
		t.Fatalf("serve: %v", err)
	}
}
