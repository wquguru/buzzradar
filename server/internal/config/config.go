package config

import (
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Addr        string
	DBPath      string
	AdminToken  string
	MonidKey    string
	MonidBase   string
	LLMBaseURL  string
	LLMKey      string
	LLMModel    string
	BudgetMicro int64
	Demo        bool
	SeedRadars  bool
}

const (
	DefaultLLMBase  = "https://openrouter.ai/api/v1"
	DefaultLLMModel = "qwen/qwen3.7-flash"
)

func FromEnv(get func(string) string) Config {
	if get == nil {
		get = os.Getenv
	}
	pick := func(fallback string, keys ...string) string {
		for _, k := range keys {
			if v := strings.TrimSpace(get(k)); v != "" {
				return v
			}
		}
		return fallback
	}
	budget, err := strconv.ParseFloat(pick("3", "BUZZRADAR_BUDGET_USD"), 64)
	if err != nil || budget < 0 {
		budget = 3
	}
	return Config{
		Addr:        pick(":8080", "BUZZRADAR_ADDR"),
		DBPath:      pick("data/buzzradar.db", "BUZZRADAR_DB"),
		AdminToken:  pick("", "BUZZRADAR_ADMIN_TOKEN"),
		MonidKey:    pick("", "BUZZRADAR_MONID_API_KEY", "MONID_API_KEY"),
		MonidBase:   pick("", "BUZZRADAR_MONID_BASE"),
		LLMBaseURL:  pick(DefaultLLMBase, "BUZZRADAR_LLM_BASE_URL"),
		LLMKey:      pick("", "BUZZRADAR_LLM_API_KEY", "OPENROUTER_API_KEY"),
		LLMModel:    pick(DefaultLLMModel, "BUZZRADAR_LLM_MODEL"),
		BudgetMicro: int64(budget * 1e6),
		Demo:        truthy(get("BUZZRADAR_DEMO")),
		SeedRadars:  !falsy(get("BUZZRADAR_SEED_RADARS")),
	}
}

func truthy(v string) bool {
	switch strings.ToLower(strings.TrimSpace(v)) {
	case "1", "true", "yes", "on":
		return true
	}
	return false
}

func falsy(v string) bool {
	switch strings.ToLower(strings.TrimSpace(v)) {
	case "0", "false", "no", "off":
		return true
	}
	return false
}
