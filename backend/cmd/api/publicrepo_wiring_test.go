package main

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

// publicRepoGitHub stands in for GitHub and Supabase Auth, and records the
// path and credentials of every request.
type publicRepoGitHub struct {
	mu   sync.Mutex
	seen []string
}

func (s *publicRepoGitHub) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	s.seen = append(s.seen, r.URL.Path+"|"+r.Header.Get("Authorization")+"|"+r.Header.Get("X-GitHub-Token"))
	s.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	io.WriteString(w, `{"id":1,"name":"demo","private":false}`)
}

// The repository page's read is answered without asking who calls, and no
// caller's credential, nor GITHUB_TOKEN, reaches GitHub (REPO-PAGE-001).
func TestPublicRepoIsPublicOnly(t *testing.T) {
	stand := &publicRepoGitHub{}
	server := httptest.NewServer(stand)
	t.Cleanup(server.Close)
	t.Setenv("GITHUB_API_URL", server.URL)
	t.Setenv("GITHUB_TOKEN", "server-github-token")
	t.Setenv("GITHUB_PUBLIC_READ_TOKEN", "")
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", server.URL)
	t.Setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-key")
	handler := newHandler(slog.New(slog.NewTextHandler(io.Discard, nil)))

	req := httptest.NewRequest("GET", "/api/github/public-repo/octo/demo", nil)
	req.Header.Set("Authorization", "Bearer session-a")
	req.Header.Set("X-GitHub-Token", "caller-github-token")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != 200 || rec.Body.String() != `{"id":1,"name":"demo","private":false}` || rec.Header().Get("X-Sefgh-Backend") != "go" || rec.Header().Get("Cache-Control") != "private, no-store" {
		t.Fatalf("%d %v %s", rec.Code, rec.Header(), rec.Body)
	}
	if len(stand.seen) != 1 || stand.seen[0] != "/repos/octo/demo||" {
		t.Errorf("requests %q, want one GitHub read without credentials and no Auth call", stand.seen)
	}

	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest("POST", "/api/github/public-repo/octo/demo", nil))
	if rec.Code != 405 {
		t.Errorf("POST: %d, want 405", rec.Code)
	}
}

// The old name of a moved repository is followed on the GitHub API, where each
// request carries the public read token and nothing of the caller's. A redirect
// to another address, here another port, is not followed: nothing is asked
// there, so nothing can be learned there (BUG-R334).
func TestPublicRepoFollowsAMoveOnlyOnTheGitHubAPI(t *testing.T) {
	var mu sync.Mutex
	var asked, askedElsewhere []string
	note := func(list *[]string, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		*list = append(*list, r.URL.Path+"|"+r.Header.Get("Authorization")+"|"+r.Header.Get("X-GitHub-Token"))
	}
	elsewhere := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		note(&askedElsewhere, r)
		io.WriteString(w, `{"id":1,"full_name":"not/github","private":false}`)
	}))
	t.Cleanup(elsewhere.Close)
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		note(&asked, r)
		switch r.URL.Path {
		case "/user":
			w.Header().Set("X-OAuth-Scopes", "")
			io.WriteString(w, `{"id":7}`)
		case "/repos/octo/old":
			http.Redirect(w, r, "/repositories/1", http.StatusMovedPermanently)
		case "/repositories/1":
			io.WriteString(w, `{"id":1,"full_name":"octo/new","private":false}`)
		case "/repos/octo/away":
			http.Redirect(w, r, elsewhere.URL+"/repositories/1", http.StatusMovedPermanently)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(api.Close)
	t.Setenv("GITHUB_API_URL", api.URL)
	t.Setenv("GITHUB_TOKEN", "server-github-token")
	t.Setenv("GITHUB_PUBLIC_READ_TOKEN", "public-read")
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", api.URL)
	t.Setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-key")
	handler := newHandler(slog.New(slog.NewTextHandler(io.Discard, nil)))
	read := func(name string) *httptest.ResponseRecorder {
		req := httptest.NewRequest("GET", "/api/github/public-repo/"+name, nil)
		req.Header.Set("Authorization", "Bearer session-a")
		req.Header.Set("X-GitHub-Token", "caller-github-token")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}

	if rec := read("octo/old"); rec.Code != 200 || rec.Body.String() != `{"id":1,"full_name":"octo/new","private":false}` {
		t.Errorf("moved: %d %s", rec.Code, rec.Body)
	}
	if rec := read("octo/away"); rec.Code != 404 || rec.Body.String() != "null" {
		t.Errorf("redirected elsewhere: %d %s, want 404 null", rec.Code, rec.Body)
	}
	want := "/user|Bearer public-read|\n/repos/octo/old|Bearer public-read|\n/repositories/1|Bearer public-read|\n/repos/octo/away|Bearer public-read|"
	if got := strings.Join(asked, "\n"); got != want {
		t.Errorf("GitHub was asked\n%s\nwant\n%s", got, want)
	}
	if len(askedElsewhere) != 0 {
		t.Errorf("another address was asked: %q", askedElsewhere)
	}
}
