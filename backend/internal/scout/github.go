package scout

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Repo is one repository as GitHub describes it now. Every fact Scout shows
// comes from here, never from a model.
type Repo struct {
	ID          string    `json:"-"`    // GitHub's node id
	Name        string    `json:"name"` // owner/name as GitHub writes it
	Description string    `json:"description,omitempty"`
	Homepage    string    `json:"homepage,omitempty"`
	Stars       int       `json:"stars"`
	Forks       int       `json:"forks"`
	Language    string    `json:"language,omitempty"`
	License     string    `json:"license,omitempty"` // SPDX id; empty when GitHub recognises none
	Topics      []string  `json:"topics,omitempty"`
	Created     time.Time `json:"created"`
	Pushed      time.Time `json:"pushed"`
	Archived    bool      `json:"archived,omitempty"`
	Fork        bool      `json:"fork,omitempty"`
	// Enriched is set once Homepage, Forks, Language, License and Topics are
	// filled in. A search leaves them out: they make it three times slower.
	Enriched bool `json:"-"`
	// Only the finalists have these; see Read.
	WasRead    bool      `json:"-"`
	Readme     string    `json:"-"`
	Release    string    `json:"release,omitempty"`
	ReleasedAt time.Time `json:"released_at,omitzero"`
	Releases   int       `json:"releases,omitempty"`
}

// Hits is what one search found. Total counts every match, not only the ones
// returned, which is what makes it useful: a search that matches 40
// repositories says far more about them than one that matches 40,000.
type Hits struct {
	Total int
	Repos []Repo
	OK    bool // false when GitHub did not answer this search
}

// Index is where repositories are looked up. GitHub is the only real one;
// tests and the benchmark use recorded answers.
type Index interface {
	// Search answers each query in order, with at most first repositories.
	Search(ctx context.Context, queries []string, first int) ([]Hits, error)
	// Count answers how many repositories match each query, -1 if unknown.
	Count(ctx context.Context, queries []string) ([]int, error)
	// Enrich fills in what Search leaves out, best effort.
	Enrich(ctx context.Context, repos []*Repo) error
	// Lookup answers the repository for each owner/name, enriched, or nil if
	// there is none.
	Lookup(ctx context.Context, names []string) ([]*Repo, error)
	// Read fills in everything about the finalists: what Enrich does, their
	// README and their releases, best effort.
	Read(ctx context.Context, repos []*Repo) error
}

var (
	// ErrBusy means GitHub refused for its rate limit.
	ErrBusy = errors.New("GitHub rate limit reached")
	// ErrNoAccess means there is no usable token: GraphQL answers nobody
	// without one.
	ErrNoAccess = errors.New("GitHub refused the public read token")
)

// Batch sizes were measured on 2026-12-24 (docs/research/scout-2026): GitHub
// works through one request in order, so several small ones finish sooner.
// Topics for 40 repositories took 4.6 s in one request and 0.9 s in five.
const (
	searchesPerRequest = 1
	countsPerRequest   = 8
	enrichPerRequest   = 8
	lookupsPerRequest  = 4
	readsPerRequest    = 2
	maxParallel        = 10
	readmeBytes        = 40_000
	maxReplyBytes      = 8 << 20
)

// GitHub asks GitHub's GraphQL API. One request carries several searches and
// costs one point of an hourly 5,000, where REST allows 30 searches a minute
// for everyone together.
type GitHub struct {
	// HTTP adds the server's public read token (publictoken.Transport).
	HTTP *http.Client
	// URL is the GraphQL address, such as https://api.github.com/graphql.
	URL string
	// Late is how long to wait for a reply before asking a second time, and
	// GiveUp how long one question may take in all. Zero means 1.8 s and 5 s.
	Late, GiveUp time.Duration

	mu    sync.Mutex
	left  int
	until time.Time
}

// Points says how many points GitHub's replies have left for this hour, and
// when they are renewed; before the first reply, a time long past.
//
// GitHub keeps more than one count for a token. On 2026-12-24 one reply said
// 851 were left and the next, in the same hour, 3,653. The lowest one counts.
func (g *GitHub) Points() (left int, until time.Time) {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.left, g.until
}

func (g *GitHub) notePoints(reply http.Header) {
	left, err := strconv.Atoi(reply.Get("X-RateLimit-Remaining"))
	reset, wrong := strconv.ParseInt(reply.Get("X-RateLimit-Reset"), 10, 64)
	if err != nil || wrong != nil {
		return
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	if left < g.left || !time.Now().Before(g.until) {
		g.left, g.until = left, time.Unix(reset, 0)
	}
}

const (
	leanFields = `id nameWithOwner description stargazerCount createdAt pushedAt isArchived isFork`
	moreFields = ` homepageUrl forkCount primaryLanguage{name} licenseInfo{spdxId} repositoryTopics(first:20){nodes{topic{name}}}`
)

type wireRepo struct {
	ID              string
	NameWithOwner   string
	Description     string
	HomepageURL     string `json:"homepageUrl"`
	StargazerCount  int
	ForkCount       int
	CreatedAt       time.Time
	PushedAt        time.Time
	IsArchived      bool
	IsFork          bool
	PrimaryLanguage struct{ Name string }
	LicenseInfo     struct {
		SpdxID string `json:"spdxId"`
	}
	RepositoryTopics struct {
		Nodes []struct{ Topic struct{ Name string } }
	}
}

func (w wireRepo) repo() Repo {
	r := Repo{
		ID: w.ID, Name: w.NameWithOwner, Description: strings.TrimSpace(w.Description), Homepage: strings.TrimSpace(w.HomepageURL),
		Stars: w.StargazerCount, Forks: w.ForkCount, Language: w.PrimaryLanguage.Name, License: w.LicenseInfo.SpdxID,
		Created: w.CreatedAt, Pushed: w.PushedAt, Archived: w.IsArchived, Fork: w.IsFork,
	}
	// GitHub writes NOASSERTION for a licence file it cannot name. That is a
	// licence nobody has read yet, not a known one.
	if r.License == "NOASSERTION" {
		r.License = ""
	}
	for _, node := range w.RepositoryTopics.Nodes {
		r.Topics = append(r.Topics, node.Topic.Name)
	}
	return r
}

func (g *GitHub) Search(ctx context.Context, queries []string, first int) ([]Hits, error) {
	out := make([]Hits, len(queries))
	err := batches(ctx, len(queries), searchesPerRequest, func(ctx context.Context, from, to int) error {
		data, err := g.ask(ctx, queries[from:to], func(i int) string {
			return fmt.Sprintf("search(type:REPOSITORY,first:%d,query:$v%d){repositoryCount nodes{...on Repository{%s}}}", first, i, leanFields)
		})
		for i := range queries[from:to] {
			var reply *struct {
				RepositoryCount int
				Nodes           []wireRepo
			}
			if json.Unmarshal(data["a"+strconv.Itoa(i)], &reply) != nil || reply == nil {
				continue
			}
			hits := Hits{Total: reply.RepositoryCount, OK: true}
			for _, node := range reply.Nodes {
				if node.NameWithOwner != "" {
					hits.Repos = append(hits.Repos, node.repo())
				}
			}
			out[from+i] = hits
		}
		return err
	})
	return out, err
}

func (g *GitHub) Count(ctx context.Context, queries []string) ([]int, error) {
	out := make([]int, len(queries))
	for i := range out {
		out[i] = -1
	}
	err := batches(ctx, len(queries), countsPerRequest, func(ctx context.Context, from, to int) error {
		data, err := g.ask(ctx, queries[from:to], func(i int) string {
			return fmt.Sprintf("search(type:REPOSITORY,first:1,query:$v%d){repositoryCount}", i)
		})
		for i := range queries[from:to] {
			var reply *struct{ RepositoryCount int }
			if json.Unmarshal(data["a"+strconv.Itoa(i)], &reply) == nil && reply != nil {
				out[from+i] = reply.RepositoryCount
			}
		}
		return err
	})
	return out, err
}

func (g *GitHub) Enrich(ctx context.Context, repos []*Repo) error {
	return batches(ctx, len(repos), enrichPerRequest, func(ctx context.Context, from, to int) error {
		ids := make([]string, 0, to-from)
		for _, repo := range repos[from:to] {
			ids = append(ids, repo.ID)
		}
		data, err := g.post(ctx, "query($ids:[ID!]!){nodes(ids:$ids){...on Repository{id nameWithOwner"+moreFields+"}}}", map[string]any{"ids": ids})
		if err != nil {
			return err
		}
		var nodes []*wireRepo
		if err := json.Unmarshal(data["nodes"], &nodes); err != nil {
			return fmt.Errorf("reading GitHub's reply: %w", err)
		}
		for i, node := range nodes {
			if node == nil || i >= to-from || node.ID != repos[from+i].ID {
				continue
			}
			full := node.repo()
			repos[from+i].take(&full)
		}
		return nil
	})
}

func (g *GitHub) Lookup(ctx context.Context, names []string) ([]*Repo, error) {
	out := make([]*Repo, len(names))
	err := batches(ctx, len(names), lookupsPerRequest, func(ctx context.Context, from, to int) error {
		data, err := g.askRepositories(ctx, names[from:to], leanFields+moreFields)
		for i := range names[from:to] {
			var reply *wireRepo
			if json.Unmarshal(data["a"+strconv.Itoa(i)], &reply) == nil && reply != nil && reply.NameWithOwner != "" {
				repo := reply.repo()
				repo.Enriched = true
				out[from+i] = &repo
			}
		}
		return err
	})
	return out, err
}

func (g *GitHub) Read(ctx context.Context, repos []*Repo) error {
	const fields = moreFields + ` releases(first:1,orderBy:{field:CREATED_AT,direction:DESC}){totalCount nodes{tagName publishedAt}}
 r0:object(expression:"HEAD:README.md"){...on Blob{text}} r1:object(expression:"HEAD:readme.md"){...on Blob{text}} r2:object(expression:"HEAD:README.rst"){...on Blob{text}}`
	names := make([]string, len(repos))
	for i, repo := range repos {
		names[i] = repo.Name
	}
	return batches(ctx, len(names), readsPerRequest, func(ctx context.Context, from, to int) error {
		data, err := g.askRepositories(ctx, names[from:to], fields)
		for i := range names[from:to] {
			var reply *struct {
				wireRepo
				Releases struct {
					TotalCount int
					Nodes      []struct {
						TagName     string
						PublishedAt time.Time
					}
				}
				R0, R1, R2 struct{ Text string }
			}
			if json.Unmarshal(data["a"+strconv.Itoa(i)], &reply) != nil || reply == nil {
				continue
			}
			full, repo := reply.repo(), repos[from+i]
			repo.take(&full)
			repo.Releases, repo.WasRead = reply.Releases.TotalCount, true
			if len(reply.Releases.Nodes) > 0 {
				repo.Release, repo.ReleasedAt = reply.Releases.Nodes[0].TagName, reply.Releases.Nodes[0].PublishedAt
			}
			for _, text := range []string{reply.R0.Text, reply.R1.Text, reply.R2.Text} {
				if text != "" {
					repo.Readme = cut(text, readmeBytes)
					break
				}
			}
		}
		return err
	})
}

// take copies what a search leaves out.
func (r *Repo) take(full *Repo) {
	r.Homepage, r.Forks, r.Language, r.License, r.Topics, r.Enriched = full.Homepage, full.Forks, full.Language, full.License, slices.Clone(full.Topics), true
}

// ask sends one GraphQL request with one field per value. Values travel as
// variables, so nothing a person typed becomes part of the query itself.
func (g *GitHub) ask(ctx context.Context, values []string, field func(i int) string) (map[string]json.RawMessage, error) {
	var query strings.Builder
	variables := map[string]any{}
	query.WriteString("query(")
	for i, value := range values {
		fmt.Fprintf(&query, "$v%d:String!", i)
		variables["v"+strconv.Itoa(i)] = value
	}
	query.WriteString("){")
	for i := range values {
		fmt.Fprintf(&query, "a%d:%s ", i, field(i))
	}
	query.WriteString("}")
	return g.post(ctx, query.String(), variables)
}

func (g *GitHub) askRepositories(ctx context.Context, names []string, fields string) (map[string]json.RawMessage, error) {
	var query strings.Builder
	variables := map[string]any{}
	query.WriteString("query(")
	for i, name := range names {
		owner, repo, _ := strings.Cut(name, "/")
		fmt.Fprintf(&query, "$o%d:String!$n%d:String!", i, i)
		variables["o"+strconv.Itoa(i)], variables["n"+strconv.Itoa(i)] = owner, repo
	}
	query.WriteString("){")
	for i := range names {
		fmt.Fprintf(&query, "a%d:repository(owner:$o%d,name:$n%d){%s} ", i, i, i, fields)
	}
	query.WriteString("}")
	return g.post(ctx, query.String(), variables)
}

// post asks once, and once more if the reply is late or lost, and takes the
// first answer. Most replies come within a second, but now and then one takes
// ten, and a stage is as slow as its slowest question (Dean and Barroso, "The
// Tail at Scale", 2013).
func (g *GitHub) post(ctx context.Context, query string, variables map[string]any) (map[string]json.RawMessage, error) {
	payload, err := json.Marshal(map[string]any{"query": query, "variables": variables})
	if err != nil {
		return nil, err
	}
	late, giveUp := g.Late, g.GiveUp
	if late == 0 {
		late = 1800 * time.Millisecond
	}
	if giveUp == 0 {
		giveUp = 5 * time.Second
	}
	ctx, cancel := context.WithTimeout(ctx, giveUp)
	defer cancel()
	type outcome struct {
		data map[string]json.RawMessage
		err  error
	}
	answers := make(chan outcome, 2)
	ask := func() {
		data, err := g.send(ctx, payload)
		answers <- outcome{data, err}
	}
	go ask()
	timer := time.NewTimer(late)
	defer timer.Stop()
	asked, failed := 1, 0
	for {
		select {
		case <-timer.C:
			if asked == 1 {
				asked++
				go ask()
			}
		case answer := <-answers:
			if answer.err == nil {
				return answer.data, nil
			}
			failed++
			// Asking again does not lift a limit or grant access.
			if errors.Is(answer.err, ErrBusy) || errors.Is(answer.err, ErrNoAccess) || failed == 2 || ctx.Err() != nil {
				return nil, answer.err
			}
			if asked == 1 {
				asked++
				go ask()
			}
		}
	}
}

// send makes one request. A reply can carry both data and errors, for
// example when one of six repositories does not exist; the data is used, and
// only a reply without any is an error.
func (g *GitHub) send(ctx context.Context, payload []byte) (map[string]json.RawMessage, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, g.URL, bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "SEFGH")
	client := http.Client{}
	if g.HTTP != nil {
		client = *g.HTTP
	}
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	g.notePoints(resp.Header)
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxReplyBytes+1))
	if err != nil {
		return nil, err
	}
	switch {
	case resp.StatusCode == http.StatusUnauthorized:
		return nil, ErrNoAccess
	case resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode == http.StatusForbidden:
		return nil, ErrBusy
	case resp.StatusCode != http.StatusOK:
		return nil, fmt.Errorf("GitHub answered %d", resp.StatusCode)
	case len(body) > maxReplyBytes:
		return nil, errors.New("GitHub reply too large")
	}
	var reply struct {
		Data   map[string]json.RawMessage
		Errors []struct{ Type string }
	}
	if err := json.Unmarshal(body, &reply); err != nil {
		return nil, fmt.Errorf("reading GitHub's reply: %w", err)
	}
	if len(reply.Data) == 0 {
		for _, problem := range reply.Errors {
			if problem.Type == "RATE_LIMITED" {
				return nil, ErrBusy
			}
		}
		return nil, errors.New("GitHub answered without data")
	}
	return reply.Data, nil
}

// batches runs fn over [0,n) in steps of size, a few at a time. One failed
// batch does not stop the others: what was found is still worth showing. The
// error is returned only when every batch failed.
func batches(ctx context.Context, n, size int, fn func(ctx context.Context, from, to int) error) error {
	var (
		wait   sync.WaitGroup
		mu     sync.Mutex
		first  error
		failed int
		total  int
		slots  = make(chan struct{}, maxParallel)
	)
	for from := 0; from < n; from += size {
		total++
		wait.Go(func() {
			slots <- struct{}{}
			defer func() { <-slots }()
			if err := fn(ctx, from, min(from+size, n)); err != nil {
				mu.Lock()
				defer mu.Unlock()
				failed++
				if first == nil {
					first = err
				}
			}
		})
	}
	wait.Wait()
	if total > 0 && failed == total {
		return first
	}
	return nil
}

// cut shortens text to at most n bytes without splitting a character.
func cut(text string, n int) string {
	if len(text) <= n {
		return text
	}
	for n > 0 && text[n]&0xC0 == 0x80 {
		n--
	}
	return text[:n]
}
