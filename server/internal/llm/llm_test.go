package llm

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func serve(t *testing.T, status int, body string) *Client {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" || r.Header.Get("Authorization") != "Bearer k" {
			t.Errorf("unexpected request %s %s", r.URL.Path, r.Header.Get("Authorization"))
		}
		var req chatRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Model != "m" || len(req.Messages) != 2 {
			t.Errorf("bad request body: %+v %v", req, err)
		}
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}))
	t.Cleanup(srv.Close)
	return &Client{BaseURL: srv.URL + "/v1/", Key: "k", Model: "m"}
}

func TestCompleteReturnsContent(t *testing.T) {
	c := serve(t, 200, `{"choices":[{"message":{"role":"assistant","content":"hello"}}]}`)
	got, err := c.Complete(context.Background(), "s", "u")
	if err != nil || got != "hello" {
		t.Fatalf("got %q, %v", got, err)
	}
}

func TestCompleteErrors(t *testing.T) {
	cases := map[string]struct {
		status int
		body   string
	}{
		"provider error": {200, `{"error":{"message":"quota"}}`},
		"http error":     {502, `{}`},
		"not json":       {200, `<html>`},
	}
	for name, c := range cases {
		if _, err := serve(t, c.status, c.body).Complete(context.Background(), "s", "u"); err == nil {
			t.Errorf("%s: expected an error", name)
		}
	}
	_, err := serve(t, 200, `{"choices":[]}`).Complete(context.Background(), "s", "u")
	if !errors.Is(err, ErrEmpty) {
		t.Fatalf("empty choices: %v", err)
	}
}

func TestCompleteUsageReadsTokensAndCost(t *testing.T) {
	c := serve(t, 200, `{"choices":[{"message":{"role":"assistant","content":"ok"}}],"usage":{"total_tokens":1234,"cost":0.000321}}`)
	got, u, err := c.CompleteUsage(context.Background(), "s", "u")
	if err != nil || got != "ok" || u.Tokens != 1234 || u.CostMicro != 321 {
		t.Fatalf("got %q %+v %v", got, u, err)
	}
	bare := serve(t, 200, `{"choices":[{"message":{"role":"assistant","content":"ok"}}]}`)
	if _, u, err := bare.CompleteUsage(context.Background(), "s", "u"); err != nil || u != (Usage{}) {
		t.Fatalf("no usage block: %+v %v", u, err)
	}
}
