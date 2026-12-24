package publictoken

import (
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"
)

// With Queries set a GraphQL read gets the token, by the same rules as a GET;
// nothing else that is posted does. contracts/public-read-token keeps pinning
// the default, where no POST gets it.
func TestQueries(t *testing.T) {
	tests := []struct {
		name, method, url  string
		queries            bool
		scopes, want, body string
		status             int
	}{
		{name: "a query", method: "POST", url: "https://api.github.com/graphql", queries: true, want: "GET /user token, POST /graphql token", status: 200},
		{name: "off by default", method: "POST", url: "https://api.github.com/graphql", want: "POST /graphql plain", status: 200},
		{name: "another address", method: "POST", url: "https://api.github.com/user/repos", queries: true, want: "POST /user/repos plain", status: 200},
		{name: "another host", method: "POST", url: "https://evil.example/graphql", queries: true, want: "POST /graphql plain", status: 200},
		{name: "a token that turns out to have scopes", method: "POST", url: "https://api.github.com/graphql", queries: true, scopes: "repo", want: "GET /user token, POST /graphql token, POST /graphql plain", status: 200},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			var calls, bodies []string
			transport := &Transport{Token: "secret", Origin: "https://api.github.com", Queries: test.queries, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
				Base: roundTrip(func(r *http.Request) (*http.Response, error) {
					kind, empty := "plain", ""
					if r.Header.Get("Authorization") == "Bearer secret" {
						kind = "token"
					}
					calls = append(calls, r.Method+" "+r.URL.Path+" "+kind)
					scopes := &empty
					if r.Method == "POST" {
						raw, _ := io.ReadAll(r.Body)
						bodies = append(bodies, string(raw))
						if test.scopes != "" && kind == "token" {
							scopes = &test.scopes
						}
					}
					return answer(200, scopes, "ok"), nil
				})}
			req, err := http.NewRequest(test.method, test.url, strings.NewReader(`{"query":"q"}`))
			if err != nil {
				t.Fatal(err)
			}
			resp, err := transport.RoundTrip(req)
			if err != nil || resp.StatusCode != test.status {
				t.Fatalf("status %v, %v", resp, err)
			}
			if got := strings.Join(calls, ", "); got != test.want {
				t.Fatalf("calls %s, want %s", got, test.want)
			}
			for _, body := range bodies {
				if body != `{"query":"q"}` {
					t.Fatalf("a body went out as %q", body)
				}
			}
		})
	}
}
