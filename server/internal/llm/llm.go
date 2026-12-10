package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

type Completer interface {
	Complete(ctx context.Context, system, user string) (string, error)
}

type Usage struct {
	Tokens    int64
	CostMicro int64
}

type Metered interface {
	CompleteUsage(ctx context.Context, system, user string) (string, Usage, error)
}

type Client struct {
	BaseURL string
	Key     string
	Model   string
	HTTP    *http.Client
}

var ErrEmpty = errors.New("llm: empty answer")

type chatRequest struct {
	Model       string        `json:"model"`
	Messages    []chatMessage `json:"messages"`
	Temperature float64       `json:"temperature"`
	Usage       *usageOption  `json:"usage,omitempty"`
}

type usageOption struct {
	Include bool `json:"include"`
}

type chatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type chatResponse struct {
	Choices []struct {
		Message chatMessage `json:"message"`
	} `json:"choices"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
	Usage *struct {
		TotalTokens int64   `json:"total_tokens"`
		Cost        float64 `json:"cost"`
	} `json:"usage"`
}

func (c *Client) Complete(ctx context.Context, system, user string) (string, error) {
	text, _, err := c.CompleteUsage(ctx, system, user)
	return text, err
}

func (c *Client) CompleteUsage(ctx context.Context, system, user string) (string, Usage, error) {
	var u Usage
	cr := chatRequest{Model: c.Model, Temperature: 0.2, Messages: []chatMessage{
		{Role: "system", Content: system}, {Role: "user", Content: user},
	}}
	if strings.Contains(c.BaseURL, "openrouter") {
		cr.Usage = &usageOption{Include: true}
	}
	body, err := json.Marshal(cr)
	if err != nil {
		return "", u, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, strings.TrimRight(c.BaseURL, "/")+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return "", u, err
	}
	req.Header.Set("Authorization", "Bearer "+c.Key)
	req.Header.Set("Content-Type", "application/json")
	hc := c.HTTP
	if hc == nil {
		hc = &http.Client{Timeout: 8 * time.Minute}
	}
	resp, err := hc.Do(req)
	if err != nil {
		return "", u, err
	}
	defer func() { _ = resp.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return "", u, err
	}
	var out chatResponse
	if err := json.Unmarshal(raw, &out); err != nil {
		return "", u, fmt.Errorf("llm: http %d: %w", resp.StatusCode, err)
	}
	if out.Usage != nil {
		u = Usage{Tokens: out.Usage.TotalTokens, CostMicro: int64(math.Round(out.Usage.Cost * 1e6))}
	}
	if out.Error != nil {
		return "", u, fmt.Errorf("llm: %s", out.Error.Message)
	}
	if resp.StatusCode >= 300 {
		return "", u, fmt.Errorf("llm: http %d", resp.StatusCode)
	}
	if len(out.Choices) == 0 || strings.TrimSpace(out.Choices[0].Message.Content) == "" {
		return "", u, ErrEmpty
	}
	return out.Choices[0].Message.Content, u, nil
}
