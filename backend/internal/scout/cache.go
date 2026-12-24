package scout

import (
	"context"
	"slices"
	"strconv"
	"sync"
	"time"
)

// Cache remembers GitHub's answers for a short while. Regenerating an answer
// or asking what someone else just asked then costs GitHub nothing. It keeps
// public data only, in this process.
type Cache struct {
	Index Index
	For   time.Duration // how long an answer counts
	Most  int           // answers kept; the oldest go first
	Now   func() time.Time

	mu      sync.Mutex
	entries map[string]entry
	order   []string
}

type entry struct {
	value any
	until time.Time
}

func (c *Cache) Search(ctx context.Context, queries []string, first int) ([]Hits, error) {
	hits, err := through(c, "s"+strconv.Itoa(first)+" ", queries, func(missing []string) ([]Hits, error) { return c.Index.Search(ctx, missing, first) }, func(h Hits) bool { return h.OK })
	for i := range hits {
		hits[i].Repos = copyRepos(hits[i].Repos)
	}
	return hits, err
}

func (c *Cache) Count(ctx context.Context, queries []string) ([]int, error) {
	return through(c, "c ", queries, func(missing []string) ([]int, error) { return c.Index.Count(ctx, missing) }, func(n int) bool { return n >= 0 })
}

func (c *Cache) Lookup(ctx context.Context, names []string) ([]*Repo, error) {
	found, err := through(c, "l ", names, func(missing []string) ([]*Repo, error) { return c.Index.Lookup(ctx, missing) }, func(*Repo) bool { return true })
	out := make([]*Repo, len(names))
	for i, repo := range found {
		if repo != nil {
			own := copyRepos([]Repo{*repo})
			out[i] = &own[0]
		}
	}
	return out, err
}

func (c *Cache) Enrich(ctx context.Context, repos []*Repo) error {
	return c.fill(repos, "e ", func(missing []*Repo) error { return c.Index.Enrich(ctx, missing) }, func(r *Repo) bool { return r.Enriched }, func(to, from *Repo) { to.take(from) })
}

func (c *Cache) Read(ctx context.Context, repos []*Repo) error {
	return c.fill(repos, "r ", func(missing []*Repo) error { return c.Index.Read(ctx, missing) }, func(r *Repo) bool { return r.WasRead },
		func(to, from *Repo) {
			to.take(from)
			to.Readme, to.Release, to.ReleasedAt, to.Releases, to.WasRead = from.Readme, from.Release, from.ReleasedAt, from.Releases, true
		})
}

// fill completes repositories in place, from memory where possible.
func (c *Cache) fill(repos []*Repo, kind string, ask func([]*Repo) error, done func(*Repo) bool, set func(to, from *Repo)) error {
	var missing []*Repo
	for _, repo := range repos {
		if known, ok := c.get(kind + repo.Name).(Repo); ok {
			set(repo, &known)
		} else {
			missing = append(missing, repo)
		}
	}
	if len(missing) == 0 {
		return nil
	}
	err := ask(missing)
	for _, repo := range missing {
		if done(repo) {
			c.put(kind+repo.Name, copyRepos([]Repo{*repo})[0])
		}
	}
	return err
}

func through[T any](c *Cache, kind string, asked []string, ask func([]string) ([]T, error), good func(T) bool) ([]T, error) {
	out := make([]T, len(asked))
	var missing []string
	var at []int
	for i, q := range asked {
		if known, ok := c.get(kind + q).(T); ok {
			out[i] = known
		} else {
			missing, at = append(missing, q), append(at, i)
		}
	}
	if len(missing) == 0 {
		return out, nil
	}
	answers, err := ask(missing)
	if err != nil {
		if len(missing) < len(asked) {
			return out, nil // what is known is still worth using
		}
		return nil, err
	}
	for i, answer := range answers {
		out[at[i]] = answer
		if good(answer) {
			c.put(kind+missing[i], answer)
		}
	}
	return out, nil
}

func (c *Cache) get(key string) any {
	c.mu.Lock()
	defer c.mu.Unlock()
	if e, ok := c.entries[key]; ok && c.now().Before(e.until) {
		return e.value
	}
	return nil
}

func (c *Cache) put(key string, value any) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.entries == nil {
		c.entries = map[string]entry{}
	}
	if _, known := c.entries[key]; !known {
		c.order = append(c.order, key)
	}
	c.entries[key] = entry{value, c.now().Add(c.For)}
	for len(c.entries) > c.Most {
		delete(c.entries, c.order[0])
		c.order = c.order[1:]
	}
}

func (c *Cache) now() time.Time {
	if c.Now != nil {
		return c.Now()
	}
	return time.Now()
}

// copyRepos gives a caller repositories of its own: the engine writes what it
// learns into them.
func copyRepos(repos []Repo) []Repo {
	own := slices.Clone(repos)
	for i := range own {
		own[i].Topics = slices.Clone(own[i].Topics)
	}
	return own
}
