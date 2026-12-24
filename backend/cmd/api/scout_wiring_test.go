package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/ailimit"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubaccess"
)

// scoutUpstream stands in for Supabase Auth, GitHub and an AI provider, and
// records which credential reached which address.
type scoutUpstream struct {
	mu   sync.Mutex
	seen map[string]bool
}

func (u *scoutUpstream) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	body, _ := io.ReadAll(r.Body)
	u.mu.Lock()
	u.seen[r.Method+" "+r.URL.Path+" "+r.Header.Get("Authorization")] = true
	u.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	switch r.URL.Path {
	case "/auth/v1/user":
		if r.Header.Get("Authorization") != "Bearer session-a" {
			w.WriteHeader(401)
			return
		}
		io.WriteString(w, `{"id":"user-a"}`)
	case "/user":
		w.Header().Set("X-OAuth-Scopes", "")
		io.WriteString(w, `{"login":"public-reader"}`)
	case "/graphql":
		w.Header().Set("X-OAuth-Scopes", "")
		// Every question gets an empty answer of the right shape.
		var request struct{ Variables map[string]any }
		json.Unmarshal(body, &request)
		data := map[string]any{"nodes": []any{}}
		for name := range request.Variables {
			if index, ok := strings.CutPrefix(name, "v"); ok {
				data["a"+index] = map[string]any{"repositoryCount": 0, "nodes": []any{}}
			}
		}
		json.NewEncoder(w).Encode(map[string]any{"data": data})
	case "/ai":
		io.WriteString(w, `{"choices":[{"message":{"content":"{\"phrases\":[\"photo backup\"],\"topics\":[],\"names\":[]}"}}]}`)
	default:
		w.WriteHeader(404)
	}
}

func scoutServer(t *testing.T, token string) (http.Handler, *scoutUpstream) {
	t.Helper()
	upstream := &scoutUpstream{seen: map[string]bool{}}
	server := httptest.NewServer(upstream)
	t.Cleanup(server.Close)
	for name, value := range map[string]string{
		"NEXT_PUBLIC_SUPABASE_URL": server.URL, "NEXT_PUBLIC_SUPABASE_ANON_KEY": "public-key", "GITHUB_API_URL": server.URL,
		"GITHUB_PUBLIC_READ_TOKEN": token, "GITHUB_TOKEN": "models-token", "SEFGH_AI_URL": server.URL + "/ai", "SEFGH_AI_KEY": "ai-key",
		"SEFGH_AI_LADDER": "custom:test-model", "SEFGH_AI_PROVIDER": "", "SEFGH_AI_MODEL": "", "SEFGH_AI_REASONING_EFFORT": "",
		"GEMINI_API_KEY": "", "GROQ_API_KEY": "", "OPENROUTER_API_KEY": "", "OPENAI_API_KEY": "", "ANTHROPIC_API_KEY": "",
	} {
		t.Setenv(name, value)
	}
	return newHandler(slog.New(slog.NewTextHandler(io.Discard, nil))), upstream
}

func askScout(handler http.Handler, bearer string) *httptest.ResponseRecorder {
	req := httptest.NewRequest("POST", "/api/ai/scout", strings.NewReader(`{"messages":[{"role":"user","content":"photo backup"}]}`))
	if bearer != "" {
		req.Header.Set("Authorization", "Bearer "+bearer)
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	return w
}

// Each credential goes to the service it is for and to no other: the
// caller's session to Supabase, the public read token to GitHub, the AI key
// to the AI provider. GITHUB_TOKEN, which can hold private access, goes
// nowhere.
func TestScoutSendsEachCredentialToItsOwnService(t *testing.T) {
	handler, upstream := scoutServer(t, "public-token")
	w := askScout(handler, "session-a")
	if w.Code != 200 || !strings.Contains(w.Header().Get("Content-Type"), "x-ndjson") || !strings.Contains(w.Body.String(), `"type":"done"`) {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	var calls []string
	for call := range upstream.seen {
		calls = append(calls, call)
	}
	slices.Sort(calls)
	want := []string{"GET /auth/v1/user Bearer session-a", "GET /user Bearer public-token", "POST /ai Bearer ai-key", "POST /graphql Bearer public-token"}
	if !slices.Equal(calls, want) {
		t.Fatalf("got  %q\nwant %q", calls, want)
	}
}

// The search page's route is open to visitors, so it must not spend the AI
// allowance: it asks GitHub, with the public read token, and nobody else.
func TestScoutSearchAsksNoModel(t *testing.T) {
	handler, upstream := scoutServer(t, "public-token")
	search := func(method string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, httptest.NewRequest(method, "/api/search/scout?q=self-hosted+photo+backup", nil))
		return w
	}
	if w := search("GET"); w.Code != 200 || !strings.Contains(w.Body.String(), `"type":"done"`) {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	for call := range upstream.seen {
		if !strings.HasSuffix(call, " Bearer public-token") {
			t.Errorf("asked %q", call)
		}
	}
	if w := search("POST"); w.Code != 405 {
		t.Errorf("POST answered %d", w.Code)
	}
	handler, _ = scoutServer(t, "")
	if w := search("GET"); w.Code != 503 {
		t.Errorf("without a token: %d", w.Code)
	}
}

func TestScoutWithoutATokenOrASession(t *testing.T) {
	handler, upstream := scoutServer(t, "")
	if w := askScout(handler, "session-a"); w.Code != 503 || !strings.Contains(w.Body.String(), "Scout search is not set up") {
		t.Fatalf("without a token: %d %s", w.Code, w.Body)
	}
	handler, upstream = scoutServer(t, "public-token")
	if w := askScout(handler, ""); w.Code != 401 || len(upstream.seen) != 0 {
		t.Fatalf("without a session: %d %s, calls %v", w.Code, w.Body, upstream.seen)
	}
}

// Everything a Scout answer waits for has to fit into the time the server
// may write for: the sign-in check, then the request's own budget.
func TestScoutFitsInsideTheWriteTimeout(t *testing.T) {
	if budget := githubaccess.DefaultTimeout + ailimit.RequestBudget; budget >= writeTimeout {
		t.Fatalf("%v is not under the write timeout of %v", budget, writeTimeout)
	}
	if scoutPlanPatience >= ailimit.RequestBudget/2 || scoutPlanWait >= scoutPlanPatience || scoutSearchTimeout > ailimit.RequestBudget/2 {
		t.Fatal("one stage could use up the whole answer's time")
	}
}
