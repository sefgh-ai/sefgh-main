package aiprovider

import (
	"fmt"
	"strings"
)

// Ladder lists the models a caller may try one after another (SCOUT-001).
//
// SEFGH_AI_LADDER names them in order, each as provider:model, separated by
// commas: "gemini:gemini-3.5-flash-lite, openrouter:some/model:free". The
// provider's usual key variable must be set. Without it, the ladder is the
// provider FromEnv chooses, then every other preset that has a key and a
// default model.
//
// GitHub Models is never on the ladder: GitHub retired it on 2026-07-30
// (R-220), and a rung that cannot answer only costs the reader time.
func Ladder(getenv func(string) string) ([]Provider, error) {
	byName := map[string]preset{}
	for _, p := range presets {
		byName[p.name] = p
	}
	var rungs []Provider
	add := func(p Provider) {
		for _, rung := range rungs {
			if rung.Endpoint == p.Endpoint && rung.Model == p.Model {
				return
			}
		}
		if p.Name != "github" && p.Key != "" && p.Endpoint != "" && p.Model != "" {
			rungs = append(rungs, p)
		}
	}

	if list := strings.TrimSpace(getenv("SEFGH_AI_LADDER")); list != "" {
		for _, entry := range strings.Split(list, ",") {
			name, model, ok := strings.Cut(strings.TrimSpace(entry), ":")
			if !ok || model == "" {
				return nil, fmt.Errorf("SEFGH_AI_LADDER entry %q is not provider:model", strings.TrimSpace(entry))
			}
			var p Provider
			switch known, found := byName[strings.ToLower(name)]; {
			case found:
				p = known.provider(getenv)
			case strings.EqualFold(name, "custom"):
				p = Provider{Name: "custom", Endpoint: getenv("SEFGH_AI_URL"), Key: getenv("SEFGH_AI_KEY")}
			default:
				return nil, fmt.Errorf("SEFGH_AI_LADDER names an unknown provider %q", name)
			}
			if p.Key == "" {
				return nil, fmt.Errorf("SEFGH_AI_LADDER uses %s, which has no key", p.Name)
			}
			p.Model = model
			effort, err := ReasoningEffort(getenv("SEFGH_AI_REASONING_EFFORT"), p.Reasoning)
			if err != nil {
				return nil, err
			}
			p.Reasoning = effort
			add(p)
		}
		return rungs, nil
	}

	first, err := FromEnv(getenv)
	if err != nil {
		return nil, err
	}
	add(first)
	for _, p := range presets {
		add(p.provider(getenv))
	}
	return rungs, nil
}
