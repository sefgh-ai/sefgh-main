package aiprovider

import (
	"strings"
	"testing"
)

func TestLadder(t *testing.T) {
	tests := []struct {
		name string
		env  map[string]string
		want string // provider:model for each rung
		fail string
	}{
		{"nothing set", nil, "", ""},
		{"only the retired GitHub Models", map[string]string{"GITHUB_TOKEN": "g"}, "", ""},
		{"one key", map[string]string{"GEMINI_API_KEY": "k"}, "gemini:gemini-2.5-flash", ""},
		{"the chosen provider comes first, others with a key follow", map[string]string{"SEFGH_AI_PROVIDER": "groq", "GROQ_API_KEY": "k", "GEMINI_API_KEY": "k"}, "groq:llama-3.3-70b-versatile gemini:gemini-2.5-flash", ""},
		{"a key without a model is not a rung", map[string]string{"GEMINI_API_KEY": "k", "OPENROUTER_API_KEY": "k"}, "gemini:gemini-2.5-flash", ""},
		{"a list keeps its order, and colons in a model's name", map[string]string{"OPENROUTER_API_KEY": "k", "GEMINI_API_KEY": "k", "SEFGH_AI_LADDER": "openrouter:a/b:free, gemini:g-lite,openrouter:a/b:free"}, "openrouter:a/b:free gemini:g-lite", ""},
		{"a custom service", map[string]string{"SEFGH_AI_URL": "https://ai.test/v1", "SEFGH_AI_KEY": "k", "SEFGH_AI_LADDER": "custom:mine"}, "custom:mine", ""},
		{"no model", map[string]string{"GEMINI_API_KEY": "k", "SEFGH_AI_LADDER": "gemini"}, "", "is not provider:model"},
		{"unknown provider", map[string]string{"SEFGH_AI_LADDER": "acme:x"}, "", "unknown provider"},
		{"no key", map[string]string{"SEFGH_AI_LADDER": "groq:x"}, "", "has no key"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			rungs, err := Ladder(func(name string) string { return test.env[name] })
			if (err != nil) != (test.fail != "") || err != nil && !strings.Contains(err.Error(), test.fail) {
				t.Fatalf("error %v, want %q", err, test.fail)
			}
			var got []string
			for _, rung := range rungs {
				got = append(got, rung.Name+":"+rung.Model)
			}
			if strings.Join(got, " ") != test.want {
				t.Fatalf("got %v, want %s", got, test.want)
			}
		})
	}
}
