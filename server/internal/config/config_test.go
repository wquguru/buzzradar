package config

import "testing"

func env(m map[string]string) func(string) string {
	return func(k string) string { return m[k] }
}

func TestDefaults(t *testing.T) {
	c := FromEnv(env(nil))
	if c.Addr != ":8080" || c.DBPath != "data/buzzradar.db" || c.LLMBaseURL != DefaultLLMBase || c.LLMModel != DefaultLLMModel {
		t.Fatalf("defaults = %+v", c)
	}
	if c.BudgetMicro != 3_000_000 || c.Demo || !c.SeedRadars {
		t.Fatalf("defaults = %+v", c)
	}
}

func TestOverridesAndFallbacks(t *testing.T) {
	c := FromEnv(env(map[string]string{
		"MONID_API_KEY":         "fallback",
		"BUZZRADAR_LLM_API_KEY": "llm",
		"OPENROUTER_API_KEY":    "ignored",
		"BUZZRADAR_BUDGET_USD":  "1.5",
		"BUZZRADAR_DEMO":        "Yes",
		"BUZZRADAR_SEED_RADARS": "off",
	}))
	if c.MonidKey != "fallback" || c.LLMKey != "llm" || c.BudgetMicro != 1_500_000 || !c.Demo || c.SeedRadars {
		t.Fatalf("config = %+v", c)
	}
	if FromEnv(env(map[string]string{"BUZZRADAR_BUDGET_USD": "-2"})).BudgetMicro != 3_000_000 {
		t.Fatal("negative budget should fall back to the default")
	}
	if FromEnv(env(map[string]string{"BUZZRADAR_MONID_API_KEY": "a", "MONID_API_KEY": "b"})).MonidKey != "a" {
		t.Fatal("the project key wins over the shared one")
	}
}
