// Package publicrepo reads one public repository from GitHub. The starred
// route uses Read for each saved repository, and the repository page asks the
// route below for the one it shows (REPO-PAGE-001). Both pass
// contracts/public-repository-reads.
package publicrepo

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubrepos"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/jscompat"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/publictoken"
)

// Timeout bounds each repository read, as AbortSignal.timeout(10_000)
// does in src/lib/repo/repoData.js.
const Timeout = 10 * time.Second

// DefaultBaseURL is GitHub's API.
const DefaultBaseURL = "https://api.github.com"

// maxRepoBytes bounds one repository reply. GitHub's are a few kilobytes.
const maxRepoBytes = 4 << 20

// maxRedirects is how many redirects one read follows. GitHub answers the old
// name of a renamed or moved repository with one, to the repository's number.
const maxRedirects = 2

// Read reads one repository from GitHub and returns its fields only when
// GitHub says, with an explicit false, that it is not private. Anything else
// gives nothing: an invalid name (GitHub is not asked), a failed request, a
// redirect away from the API that was asked, an error status, a reply that is
// not one JSON object. No credential is sent; the client's transport may add
// the public read token, which can read only public data (QUOTA-001). The
// starred route uses Read; the page route uses Lookup, which also says why
// there is nothing.
func Read(ctx context.Context, client *http.Client, base, owner, repo string) ([]jscompat.Field, bool) {
	fields, outcome, _ := Lookup(ctx, client, base, owner, repo)
	return fields, outcome == Found
}

// Outcome is what a repository read found.
type Outcome int

const (
	// Found: GitHub returned the repository and says it is not private.
	Found Outcome = iota
	// Missing: there is no repository for a public visitor: an invalid name
	// (GitHub is not asked), 404, a redirect that is not followed, a private
	// or unreadable reply, or another refusal that trying again will not
	// change.
	Missing
	// Unavailable: GitHub could not answer just now: a rate limit, a 5xx,
	// a rejected server token, a timeout or a network failure (BUG-075).
	Unavailable
)

// DefaultRetryAfter is the Retry-After, in seconds, sent when GitHub is
// unavailable and gives no usable Retry-After of its own.
const DefaultRetryAfter = "60"

var errRedirect = errors.New("redirect refused")

// withinAPI follows a redirect only on the scheme and host that was asked
// (BUG-R334). The public read token goes to that origin alone, on each request
// separately (internal/publictoken), so a redirect shows it to nobody new.
func withinAPI(next *http.Request, via []*http.Request) error {
	if len(via) > maxRedirects || next.URL.User != nil ||
		publictoken.Origin(next.URL.String()) != publictoken.Origin(via[0].URL.String()) {
		return errRedirect
	}
	return nil
}

// Lookup is Read with the outcome, and the seconds to wait before trying
// again when the outcome is Unavailable.
func Lookup(ctx context.Context, client *http.Client, base, owner, repo string) ([]jscompat.Field, Outcome, string) {
	// The rules of src/lib/github/repo-identifiers.js, kept in one place:
	// a name that passes can only ever be one path segment.
	if !githubrepos.ValidOwner(owner) || !githubrepos.ValidRepoName(repo) {
		return nil, Missing, ""
	}
	ctx, cancel := context.WithTimeout(ctx, Timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, strings.TrimRight(base, "/")+"/repos/"+owner+"/"+repo, nil)
	if err != nil {
		return nil, Missing, ""
	}
	req.Header.Set("Accept", "application/vnd.github.v3+json")
	req.Header.Set("User-Agent", "SEFGH-App")

	// The old name of a renamed or moved repository is read where GitHub sends
	// it. full_name in the reply is the current name.
	confined := *client
	confined.CheckRedirect = withinAPI
	resp, err := confined.Do(req)
	if err != nil {
		if errors.Is(err, errRedirect) {
			return nil, Missing, ""
		}
		return nil, Unavailable, DefaultRetryAfter
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		if unavailable(resp) {
			return nil, Unavailable, retryAfter(resp.Header.Get("Retry-After"))
		}
		return nil, Missing, ""
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, maxRepoBytes+1))
	if err != nil {
		return nil, Unavailable, DefaultRetryAfter
	}
	if len(raw) > maxRepoBytes {
		return nil, Missing, ""
	}
	fields, ok := jscompat.ObjectFields([]byte(jscompat.DecodeUTF8(raw)))
	if !ok {
		return nil, Missing, ""
	}
	// data?.private === false: the JSON value false itself, nothing else.
	for _, field := range fields {
		if field.Name == "private" {
			if bytes.Equal(bytes.TrimSpace(field.Value), []byte("false")) {
				return fields, Found, ""
			}
			return nil, Missing, ""
		}
	}
	return nil, Missing, ""
}

// unavailable reports an error status that means "try again later" rather
// than "there is no such public repository".
func unavailable(resp *http.Response) bool {
	switch {
	case resp.StatusCode == http.StatusTooManyRequests, resp.StatusCode == http.StatusUnauthorized, resp.StatusCode >= 500:
		return true
	case resp.StatusCode == http.StatusForbidden:
		// GitHub's primary rate limit is 403 with no requests left; its
		// secondary limit is 403 with Retry-After. A plain 403 is a refusal.
		return resp.Header.Get("X-RateLimit-Remaining") == "0" || resp.Header.Get("Retry-After") != ""
	}
	return false
}

// retryAfter passes on GitHub's Retry-After when it is a whole number of
// seconds from 1 to 3600, and DefaultRetryAfter otherwise.
func retryAfter(value string) string {
	value = strings.TrimSpace(value)
	if value == "" || len(value) > 4 {
		return DefaultRetryAfter
	}
	n := 0
	for _, r := range value {
		if r < '0' || r > '9' {
			return DefaultRetryAfter
		}
		n = n*10 + int(r-'0')
	}
	if n < 1 || n > 3600 {
		return DefaultRetryAfter
	}
	return value
}

// Handler serves GET /api/github/public-repo/{owner}/{repo}: 200 with the
// repository's fields as GitHub sent them; 404 with null when the repository
// is Missing; 503 with null and Retry-After when GitHub is Unavailable
// (contract version 2, BUG-075). An old name gets the repository it now leads
// to, whose full_name says so (version 3, BUG-R334). Nothing is cached, so
// visibility is checked again on every read.
type Handler struct {
	// Client sends the read; give it the transport of signed-out reads.
	Client  *http.Client
	BaseURL string
}

// Register adds the route to mux.
func (h *Handler) Register(mux *http.ServeMux) {
	mux.Handle("GET /api/github/public-repo/{owner}/{repo}", h)
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	client := h.Client
	if client == nil {
		client = &http.Client{Timeout: Timeout}
	}
	base := h.BaseURL
	if base == "" {
		base = DefaultBaseURL
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "private, no-store")
	fields, outcome, wait := Lookup(r.Context(), client, base, r.PathValue("owner"), r.PathValue("repo"))
	switch outcome {
	case Unavailable:
		// GitHub could not answer: not "no such repository" (R-229, BUG-075).
		w.Header().Set("Retry-After", wait)
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = io.WriteString(w, "null")
		return
	case Missing:
		w.WriteHeader(http.StatusNotFound)
		_, _ = io.WriteString(w, "null")
		return
	}
	var body bytes.Buffer
	jscompat.WriteObject(&body, fields)
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(body.Bytes())
}
