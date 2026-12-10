package monid

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const DefaultBase = "https://api.monid.ai"

type Client struct {
	Key       string
	Base      string
	HTTP      *http.Client
	PollEvery time.Duration
	PollFor   time.Duration
}
type RunResult struct {
	Status     string
	HTTPStatus int
	Output     json.RawMessage
	CostMicro  int64
}

var ErrNotFound = errors.New("monid: no match")

type runEnvelope struct {
	RunID            string          `json:"runId"`
	Status           string          `json:"status"`
	Output           json.RawMessage `json:"output"`
	ProviderResponse struct {
		HTTPStatus int `json:"httpStatus"`
	} `json:"providerResponse"`
	Cost *struct {
		Value float64 `json:"value"`
	} `json:"cost"`
	Billing *struct {
		ReportedCost *struct {
			Value float64 `json:"value"`
			Unit  string  `json:"unit"`
		} `json:"reportedCost"`
	} `json:"billing"`
	ErrorCode string `json:"errorCode"`
	Message   string `json:"message"`
}

func (e runEnvelope) costMicro() int64 {
	if e.Cost != nil {
		return int64(e.Cost.Value*1e6 + 0.5)
	}
	if e.Billing != nil && e.Billing.ReportedCost != nil {
		if strings.EqualFold(e.Billing.ReportedCost.Unit, "MICRO_DOLLAR") {
			return int64(e.Billing.ReportedCost.Value + 0.5)
		}
		return int64(e.Billing.ReportedCost.Value*1e6 + 0.5)
	}
	return 0
}

func (e runEnvelope) done() bool {
	switch e.Status {
	case "", "RUNNING", "PENDING", "QUEUED", "STARTED":
		return false
	}
	return true
}
func (m *Client) Run(ctx context.Context, provider, endpoint string, body map[string]any, maxCost float64) (RunResult, error) {
	req := map[string]any{"provider": provider, "endpoint": endpoint, "input": map[string]any{"body": body},
		"maxCost": maxCost, "tag": "buzzradar"}
	var env runEnvelope
	if err := m.do(ctx, http.MethodPost, "/v1/run", req, &env); err != nil {
		return RunResult{}, err
	}
	every, limit := m.PollEvery, m.PollFor
	if every <= 0 {
		every = 2 * time.Second
	}
	if limit <= 0 {
		limit = 90 * time.Second
	}
	deadline := time.Now().Add(limit)
	for !env.done() && env.RunID != "" {
		if time.Now().After(deadline) {
			return RunResult{}, fmt.Errorf("monid %s%s: run %s still %s after %s", provider, endpoint, env.RunID, env.Status, limit)
		}
		select {
		case <-ctx.Done():
			return RunResult{}, ctx.Err()
		case <-time.After(every):
		}
		if err := m.do(ctx, http.MethodGet, "/v1/runs/"+env.RunID, nil, &env); err != nil {
			return RunResult{}, err
		}
	}
	res := RunResult{Status: env.Status, HTTPStatus: env.ProviderResponse.HTTPStatus, Output: env.Output,
		CostMicro: env.costMicro()}
	if res.HTTPStatus == http.StatusNotFound {
		return res, ErrNotFound
	}
	if env.Status != "COMPLETED" || (res.HTTPStatus != 0 && res.HTTPStatus >= 300) {
		return res, fmt.Errorf("monid %s%s: status %s, provider %d", provider, endpoint, env.Status, res.HTTPStatus)
	}
	return res, nil
}

func (m *Client) do(ctx context.Context, method, path string, in any, out *runEnvelope) error {
	var body io.Reader
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(b)
	}
	base := strings.TrimRight(m.Base, "/")
	if base == "" {
		base = DefaultBase
	}
	req, err := http.NewRequestWithContext(ctx, method, base+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+m.Key)
	req.Header.Set("Accept", "application/json")
	if in != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	hc := m.HTTP
	if hc == nil {
		hc = &http.Client{Timeout: 120 * time.Second}
	}
	resp, err := hc.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return err
	}
	if err := json.Unmarshal(raw, out); err != nil || (out.Status == "" && out.RunID == "") {
		return fmt.Errorf("monid %s %s: http %d", method, path, resp.StatusCode)
	}
	return nil
}
