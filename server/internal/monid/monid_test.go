package monid

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

func TestRunSyncAndCost(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		if r.Header.Get("Authorization") != "Bearer k" || body["provider"] != "sft" || body["tag"] != "buzzradar" {
			t.Errorf("bad request: %v %v", r.Header, body)
		}
		_, _ = w.Write([]byte(`{"runId":"r1","status":"COMPLETED","output":{"posts":[]},"providerResponse":{"httpStatus":200},"billing":{"reportedCost":{"value":340,"unit":"MICRO_DOLLAR"}}}`))
	}))
	defer srv.Close()
	c := &Client{Key: "k", Base: srv.URL}
	res, err := c.Run(context.Background(), "sft", "/e", map[string]any{"q": 1}, 0)
	if err != nil || res.CostMicro != 340 || string(res.Output) != `{"posts":[]}` {
		t.Fatalf("res = %+v, %v", res, err)
	}
}

func TestRunPollsAsync(t *testing.T) {
	var polls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			_, _ = w.Write([]byte(`{"runId":"r2","status":"RUNNING"}`))
			return
		}
		if r.URL.Path != "/v1/runs/r2" {
			t.Errorf("poll path = %s", r.URL.Path)
		}
		if polls.Add(1) < 2 {
			_, _ = w.Write([]byte(`{"runId":"r2","status":"RUNNING"}`))
			return
		}
		_, _ = w.Write([]byte(`{"runId":"r2","status":"COMPLETED","output":{"ok":true},"cost":{"value":0.0005}}`))
	}))
	defer srv.Close()
	c := &Client{Key: "k", Base: srv.URL, PollEvery: time.Millisecond, PollFor: time.Second}
	res, err := c.Run(context.Background(), "anyapi", "/twitter.search", nil, 0.001)
	if err != nil || res.CostMicro != 500 || polls.Load() != 2 {
		t.Fatalf("res = %+v, err = %v, polls = %d", res, err, polls.Load())
	}
}

func TestRunErrors(t *testing.T) {
	cases := map[string]string{
		"not found": `{"runId":"a","status":"COMPLETED","providerResponse":{"httpStatus":404}}`,
		"failed":    `{"runId":"a","status":"FAILED","providerResponse":{"httpStatus":429}}`,
		"html":      `<html>504</html>`,
	}
	for name, body := range cases {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			_, _ = w.Write([]byte(body))
		}))
		_, err := (&Client{Key: "k", Base: srv.URL}).Run(context.Background(), "p", "/e", nil, 0)
		srv.Close()
		if err == nil {
			t.Errorf("%s: expected error", name)
		}
		if name == "not found" && !errors.Is(err, ErrNotFound) {
			t.Errorf("404 should be ErrNotFound, got %v", err)
		}
	}
}

func TestRunTimesOutWhilePolling(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"runId":"slow","status":"RUNNING"}`))
	}))
	defer srv.Close()
	c := &Client{Key: "k", Base: srv.URL, PollEvery: time.Millisecond, PollFor: 10 * time.Millisecond}
	if _, err := c.Run(context.Background(), "p", "/e", nil, 0); err == nil {
		t.Fatal("expected a polling timeout")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := (&Client{Key: "k", Base: srv.URL, PollEvery: time.Second}).Run(ctx, "p", "/e", nil, 0); err == nil {
		t.Fatal("expected a cancelled context error")
	}
}
