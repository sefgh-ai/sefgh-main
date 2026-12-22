package starred

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"strings"
	"sync"
	"testing"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubaccess"
)

// countFixture is one case of contracts/repo-starred-count.
type countFixture struct {
	ID          string          `json:"id"`
	User        json.RawMessage `json:"user"`
	ClientFails bool            `json:"client_fails"`
	Database    struct {
		Status       int     `json:"status"`
		ContentRange *string `json:"content_range"`
	} `json:"database"`
	Expect struct {
		Status      int             `json:"status"`
		Body        json.RawMessage `json:"body"`
		ContentType string          `json:"content_type"`
		Cache       *string         `json:"cache_control"`
		Query       [][]any         `json:"query"`
		GitHub      []any           `json:"github"`
	} `json:"expect"`
}

func loadCountContract(t *testing.T) []countFixture {
	t.Helper()
	raw, err := os.ReadFile("../../../contracts/repo-starred-count/cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var contract struct {
		Version int            `json:"contract_version"`
		Cases   []countFixture `json:"cases"`
	}
	if err = json.Unmarshal(raw, &contract); err != nil {
		t.Fatal(err)
	}
	if contract.Version != 1 || len(contract.Cases) == 0 {
		t.Fatalf("contract version %d with %d cases", contract.Version, len(contract.Cases))
	}
	return contract.Cases
}

// countStandIn answers Supabase Auth and the Data API's count. Anything else,
// GitHub above all, fails the test: the count must never leave Supabase.
type countStandIn struct {
	t     *testing.T
	f     countFixture
	mu    sync.Mutex
	query [][]any
	other []string
}

func (s *countStandIn) RoundTrip(r *http.Request) (*http.Response, error) {
	answer := func(status int, body string, header http.Header) (*http.Response, error) {
		if header == nil {
			header = http.Header{}
		}
		header.Set("Content-Type", "application/json")
		return &http.Response{StatusCode: status, Header: header, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if !strings.HasPrefix(r.URL.String(), fixtureSupabaseURL+"/") || r.Header.Get("apikey") != fixtureSupabaseKey {
		s.other = append(s.other, r.Method+" "+r.URL.String())
		return answer(500, `{}`, nil)
	}
	switch r.URL.Path {
	case "/auth/v1/user":
		if r.Header.Get("Authorization") != "Bearer "+acceptedSession {
			return answer(401, `{"msg":"invalid JWT"}`, nil)
		}
		return answer(200, string(s.f.User), nil)
	case "/rest/v1/repo_collections":
		if got := r.Header.Get("Authorization"); got != "Bearer "+acceptedSession {
			s.t.Errorf("the database was asked with %q, not the user's token", got)
		}
		values := r.URL.Query()
		s.query = [][]any{{r.Method, "repo_collections"}, {"select", values.Get("select")}}
		if op, value, found := strings.Cut(values.Get("user_id"), "."); found {
			s.query = append(s.query, []any{op, "user_id", value})
		}
		s.query = append(s.query, []any{"prefer", r.Header.Get("Prefer")})
		if len(values) != 2 {
			s.t.Errorf("unexpected parameters %v", values)
		}
		header := http.Header{}
		if s.f.Database.ContentRange != nil {
			header.Set("Content-Range", *s.f.Database.ContentRange)
		}
		status := s.f.Database.Status
		if status == 0 {
			status = 200
		}
		return answer(status, ``, header)
	}
	s.other = append(s.other, r.Method+" "+r.URL.String())
	return answer(404, `{}`, nil)
}

func serveCount(t *testing.T, f countFixture) (*httptest.ResponseRecorder, *countStandIn) {
	t.Helper()
	stand := &countStandIn{t: t, f: f}
	client := &http.Client{Transport: stand}
	verifier := githubaccess.Verifier{SupabaseURL: fixtureSupabaseURL, SupabaseKey: fixtureSupabaseKey, Client: client}
	h := &CountHandler{
		User: verifier.User, Database: client,
		SupabaseURL: fixtureSupabaseURL, SupabaseKey: fixtureSupabaseKey, Logger: discard,
	}
	if f.ClientFails {
		h.SupabaseURL, h.SupabaseKey = "", ""
	}
	r := httptest.NewRequest(http.MethodGet, "/api/repo/starred/count", nil)
	switch {
	case len(f.User) == 0 || string(f.User) == "null":
	case strings.Contains(string(f.User), `"error"`):
		r.Header.Set("Authorization", "Bearer "+refusedSession)
	default:
		r.Header.Set("Authorization", "Bearer "+acceptedSession)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w, stand
}

func TestCountContract(t *testing.T) {
	for _, f := range loadCountContract(t) {
		t.Run(f.ID, func(t *testing.T) {
			w, stand := serveCount(t, f)
			if w.Code != f.Expect.Status {
				t.Errorf("status %d, contract %d", w.Code, f.Expect.Status)
			}
			if got := w.Header().Get("Content-Type"); got != f.Expect.ContentType {
				t.Errorf("content type %q, contract %q", got, f.Expect.ContentType)
			}
			got, set := w.Header()["Cache-Control"]
			if (f.Expect.Cache == nil) == set || (set && got[0] != *f.Expect.Cache) {
				t.Errorf("cache control %q, contract %v", got, f.Expect.Cache)
			}
			var body, want any
			if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
				t.Fatalf("body %q: %v", w.Body, err)
			}
			_ = json.Unmarshal(f.Expect.Body, &want)
			if !reflect.DeepEqual(body, want) {
				t.Errorf("body %s, contract %s", w.Body, f.Expect.Body)
			}
			wantQuery := f.Expect.Query
			if wantQuery == nil {
				wantQuery = [][]any{}
			}
			gotQuery := stand.query
			if gotQuery == nil {
				gotQuery = [][]any{}
			}
			if !reflect.DeepEqual(gotQuery, wantQuery) {
				t.Errorf("query %v, contract %v", gotQuery, wantQuery)
			}
			if len(stand.other) != 0 || len(f.Expect.GitHub) != 0 {
				t.Errorf("requests outside Supabase %q (the count never asks GitHub)", stand.other)
			}
		})
	}
}

// The count works for one user only: another user's token asks for that
// user's rows, and the count is never stored by a shared cache.
func TestCountIsPerUser(t *testing.T) {
	for _, user := range []string{"user-a", "user-b"} {
		f := countFixture{User: json.RawMessage(`{"id":"` + user + `"}`)}
		total := "*/7"
		f.Database.ContentRange = &total
		w, stand := serveCount(t, f)
		if w.Code != 200 || len(stand.query) < 3 || !reflect.DeepEqual(stand.query[2], []any{"eq", "user_id", user}) {
			t.Errorf("%s: %d %s, query %v", user, w.Code, w.Body, stand.query)
		}
		if w.Header().Get("Cache-Control") != "private, no-store" {
			t.Errorf("%s: cache control %q", user, w.Header().Get("Cache-Control"))
		}
	}
}
