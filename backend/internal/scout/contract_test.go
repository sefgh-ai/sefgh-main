package scout

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/ailimit"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubaccess"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/llm"
)

const contractPath = "../../../contracts/scout/cases.json"

type contractRepo struct {
	Name, Description, Language, License, Readme, Release string
	Stars, Forks                                          int
	Topics                                                []string
	Created, Pushed, Released                             time.Time
	Archived                                              bool
}

type contractCase struct {
	ID       string          `json:"id"`
	Reason   string          `json:"reason"`
	Messages json.RawMessage `json:"messages"`
	// Search is the query string of GET /api/search/scout. A case has this
	// or Messages, which go to POST /api/ai/scout.
	Search *string `json:"search"`
	// PointsLeft is GitHub's count for the hour; absent means plenty.
	PointsLeft *int `json:"points_left"`
	// Session is "a" when absent, null for none, "outage" for a Supabase
	// that cannot be asked.
	Session    json.RawMessage `json:"session"`
	Configured *bool           `json:"configured"`
	Used       int             `json:"used"`
	// Model is the pieces of the model's reply, "fails", or absent for a
	// server without models.
	Model  json.RawMessage `json:"model"`
	GitHub string          `json:"github"`
	Expect *contractExpect `json:"expect"`
}

type contractExpect struct {
	Status      int               `json:"status"`
	ContentType string            `json:"content_type"`
	Cache       *string           `json:"cache_control"`
	RetryAfter  *string           `json:"retry_after"`
	Body        json.RawMessage   `json:"body,omitempty"`
	Events      []json.RawMessage `json:"events,omitempty"`
}

// TestContract runs every case of contracts/scout. To record the expected
// streams again after a deliberate change, set SCOUT_RECORD=1, then read the
// difference: the file is the promise made to the chat page.
func TestContract(t *testing.T) {
	raw, err := os.ReadFile(contractPath)
	if err != nil {
		t.Fatal(err)
	}
	var file struct {
		Version      int             `json:"contract_version"`
		Now          time.Time       `json:"now"`
		Repositories []contractRepo  `json:"repositories"`
		Cases        []*contractCase `json:"cases"`
	}
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatal(err)
	}
	if file.Version != 1 || len(file.Cases) == 0 {
		t.Fatalf("contract version %d with %d cases", file.Version, len(file.Cases))
	}
	record := os.Getenv("SCOUT_RECORD") != ""
	for _, c := range file.Cases {
		t.Run(c.ID, func(t *testing.T) {
			got := serveCase(t, c, file.Repositories, file.Now)
			if record {
				c.Expect = got
				return
			}
			if c.Expect == nil {
				t.Fatal("no expected answer is recorded")
			}
			want, have := asJSON(t, c.Expect), asJSON(t, got)
			if !reflect.DeepEqual(want, have) {
				pretty, _ := json.MarshalIndent(got, "", "  ")
				t.Fatalf("%s\ngot %s", c.Reason, pretty)
			}
		})
	}
	if record && !t.Failed() {
		writeRecording(t, raw, file.Cases)
	}
}

func asJSON(t *testing.T, v any) any {
	t.Helper()
	raw, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	var out any
	if err := json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func serveCase(t *testing.T, c *contractCase, repositories []contractRepo, now time.Time) *contractExpect {
	t.Helper()
	github := &fakeGitHub{}
	for _, r := range repositories {
		github.repos = append(github.repos, Repo{ID: "id:" + r.Name, Name: r.Name, Description: r.Description, Stars: r.Stars, Forks: r.Forks, Language: r.Language,
			License: r.License, Topics: r.Topics, Created: r.Created, Pushed: r.Pushed, Archived: r.Archived, Readme: r.Readme, Release: r.Release, ReleasedAt: r.Released})
	}
	if c.GitHub == "busy" {
		github.fail = func(string) error { return ErrBusy }
	}
	session := `"a"`
	if len(c.Session) > 0 {
		session = string(c.Session)
	}
	auth := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Header.Get("Authorization") {
		case "Bearer session-a":
			io.WriteString(w, `{"id":"user-a"}`)
		case "Bearer session-outage":
			w.WriteHeader(500)
		default:
			w.WriteHeader(401)
		}
	}))
	defer auth.Close()

	clock := func() time.Time { return now }
	quiet := slog.New(slog.NewTextHandler(io.Discard, nil))
	limiter := ailimit.New(ailimit.Requests, ailimit.Window)
	handler := &Handler{SignIn: githubaccess.Verifier{SupabaseURL: auth.URL, SupabaseKey: "public"}.SignedInUser, Limiter: limiter, Now: clock, Logger: quiet}
	finder := &Finder{Limiter: limiter, Now: clock, Logger: quiet, Points: func() (int, time.Time) {
		if c.PointsLeft == nil {
			return 5000, now.Add(time.Hour)
		}
		return *c.PointsLeft, now.Add(20 * time.Minute)
	}}
	for range c.Used {
		limiter.Take("user-a", now)
		limiter.Take("203.0.113.7", now)
	}
	if c.Configured == nil || *c.Configured {
		handler.Answerer = &Answerer{Engine: &Engine{Index: &Cache{Index: github, For: time.Minute, Most: 1000, Now: clock}, Now: clock}}
		finder.Answerer = &Answerer{Engine: handler.Answerer.Engine}
	}
	if len(c.Model) > 0 {
		var pieces []string
		json.Unmarshal(c.Model, &pieces)
		provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if pieces == nil {
				w.WriteHeader(503)
				return
			}
			w.Header().Set("Content-Type", "text/event-stream")
			for _, piece := range pieces {
				raw, _ := json.Marshal(map[string]any{"choices": []any{map[string]any{"delta": map[string]any{"content": piece}}}})
				io.WriteString(w, "data: "+string(raw)+"\n\n")
			}
			io.WriteString(w, "data: [DONE]\n\n")
		}))
		defer provider.Close()
		handler.Answerer.Models = &llm.Ladder{Now: clock, Models: []llm.Model{{Endpoint: provider.URL, Key: "k", Name: "test-model"}}}
	}

	req := httptest.NewRequest("POST", "/api/ai/scout", bytes.NewReader([]byte(`{"messages":`+string(c.Messages)+`}`)))
	if session != "null" {
		req.Header.Set("Authorization", "Bearer session-"+strings.Trim(session, `"`))
	}
	w := httptest.NewRecorder()
	if c.Search != nil {
		visitor := httptest.NewRequest("GET", "/api/search/scout?"+*c.Search, nil)
		visitor.Header.Set("X-Forwarded-For", "203.0.113.7")
		finder.ServeHTTP(w, visitor)
	} else {
		handler.ServeHTTP(w, req)
	}

	header := func(name string) *string {
		if v := w.Header().Get(name); v != "" {
			return &v
		}
		return nil
	}
	got := &contractExpect{Status: w.Code, ContentType: w.Header().Get("Content-Type"), Cache: header("Cache-Control"), RetryAfter: header("Retry-After")}
	if w.Code != 200 {
		got.Body = json.RawMessage(bytes.TrimSpace(w.Body.Bytes()))
		return got
	}
	for _, line := range strings.Split(strings.TrimSpace(w.Body.String()), "\n") {
		if !json.Valid([]byte(line)) {
			t.Fatalf("a line is not JSON: %q", line)
		}
		got.Events = append(got.Events, json.RawMessage(line))
	}
	return got
}

// writeRecording puts the expected answers into the file, leaving the rest of
// it as written.
func writeRecording(t *testing.T, raw []byte, cases []*contractCase) {
	t.Helper()
	var whole struct {
		Version  int             `json:"contract_version"`
		Route    string          `json:"route"`
		From     string          `json:"recorded_from"`
		Boundary string          `json:"boundary"`
		Now      string          `json:"now"`
		Repos    json.RawMessage `json:"repositories"`
		Cases    []*recordedCase `json:"cases"`
	}
	if err := json.Unmarshal(raw, &whole); err != nil {
		t.Fatal(err)
	}
	for i, c := range cases {
		whole.Cases[i].Expect = c.Expect
	}
	var out bytes.Buffer
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(whole); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(contractPath, out.Bytes(), 0o644); err != nil {
		t.Fatal(err)
	}
	t.Log("recorded; read the difference before keeping it")
}

type recordedCase struct {
	ID          string          `json:"id"`
	Disposition string          `json:"disposition"`
	Reason      string          `json:"reason"`
	Messages    json.RawMessage `json:"messages,omitempty"`
	Search      *string         `json:"search,omitempty"`
	PointsLeft  *int            `json:"points_left,omitempty"`
	Session     json.RawMessage `json:"session,omitempty"`
	Configured  *bool           `json:"configured,omitempty"`
	Used        int             `json:"used,omitempty"`
	Model       json.RawMessage `json:"model,omitempty"`
	GitHub      string          `json:"github,omitempty"`
	Expect      *contractExpect `json:"expect"`
}
