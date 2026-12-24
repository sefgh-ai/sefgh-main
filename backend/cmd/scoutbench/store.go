package main

import (
	"context"
	"encoding/gob"
	"errors"
	"os"
	"strconv"
	"sync"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/scout"
)

// store remembers GitHub's answers by search and by repository, in one file.
// Another set of parameters asks for mostly the same searches, so trying it
// costs little; and every set is judged on the same answers.
type store struct {
	inner scout.Index
	path  string
	mu    sync.Mutex
	saved struct {
		Hits   map[string]scout.Hits
		Counts map[string]int
		Repos  map[string]scout.Repo // by name, enriched or read
		Names  map[string]lookup
	}
}

func openStore(path string, inner scout.Index) (*store, error) {
	s := &store{inner: inner, path: path}
	s.saved.Hits, s.saved.Counts = map[string]scout.Hits{}, map[string]int{}
	s.saved.Repos, s.saved.Names = map[string]scout.Repo{}, map[string]lookup{}
	file, err := os.Open(path)
	if errors.Is(err, os.ErrNotExist) {
		return s, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	return s, gob.NewDecoder(file).Decode(&s.saved)
}

func (s *store) save() error {
	file, err := os.Create(s.path + ".new")
	if err != nil {
		return err
	}
	if err := gob.NewEncoder(file).Encode(s.saved); err != nil {
		file.Close()
		return err
	}
	if err := file.Close(); err != nil {
		return err
	}
	return os.Rename(s.path+".new", s.path)
}

func (s *store) Search(ctx context.Context, queries []string, first int) ([]scout.Hits, error) {
	key := func(q string) string { return strconv.Itoa(first) + " " + q }
	return remember(s, s.saved.Hits, queries, key, func(missing []string) ([]scout.Hits, error) { return s.inner.Search(ctx, missing, first) }, func(h scout.Hits) bool { return h.OK })
}

func (s *store) Count(ctx context.Context, queries []string) ([]int, error) {
	return remember(s, s.saved.Counts, queries, func(q string) string { return q }, func(missing []string) ([]int, error) { return s.inner.Count(ctx, missing) }, func(n int) bool { return n >= 0 })
}

// lookup is a saved answer about one name; gob cannot store a nil pointer.
type lookup struct {
	Found bool
	Repo  scout.Repo
}

func (s *store) Lookup(ctx context.Context, names []string) ([]*scout.Repo, error) {
	found, err := remember(s, s.saved.Names, names, func(n string) string { return n }, func(missing []string) ([]lookup, error) {
		repos, err := s.inner.Lookup(ctx, missing)
		answers := make([]lookup, len(missing))
		for i, repo := range repos {
			if repo != nil {
				answers[i] = lookup{true, *repo}
			}
		}
		return answers, err
	}, func(lookup) bool { return true })
	out := make([]*scout.Repo, len(names))
	for i, answer := range found {
		if answer.Found {
			out[i] = &answer.Repo
		}
	}
	return out, err
}

func (s *store) Enrich(ctx context.Context, repos []*scout.Repo) error {
	return s.complete(repos, func(known scout.Repo) bool { return known.Enriched }, func(missing []*scout.Repo) error { return s.inner.Enrich(ctx, missing) })
}

func (s *store) Read(ctx context.Context, repos []*scout.Repo) error {
	return s.complete(repos, func(known scout.Repo) bool { return known.WasRead }, func(missing []*scout.Repo) error { return s.inner.Read(ctx, missing) })
}

func (s *store) complete(repos []*scout.Repo, enough func(scout.Repo) bool, ask func([]*scout.Repo) error) error {
	var missing []*scout.Repo
	s.mu.Lock()
	for _, repo := range repos {
		if known, ok := s.saved.Repos[repo.Name]; ok && enough(known) {
			*repo = known
		} else {
			missing = append(missing, repo)
		}
	}
	s.mu.Unlock()
	if len(missing) == 0 {
		return nil
	}
	err := ask(missing)
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, repo := range missing {
		if enough(*repo) {
			s.saved.Repos[repo.Name] = *repo
		}
	}
	return err
}

// remember answers what is known and asks once for the rest.
func remember[T any](s *store, saved map[string]T, asked []string, key func(string) string, ask func([]string) ([]T, error), good func(T) bool) ([]T, error) {
	out := make([]T, len(asked))
	var missing []string
	var at []int
	s.mu.Lock()
	for i, q := range asked {
		if known, ok := saved[key(q)]; ok {
			out[i] = known
		} else {
			missing, at = append(missing, q), append(at, i)
		}
	}
	s.mu.Unlock()
	if len(missing) == 0 {
		return out, nil
	}
	answers, err := ask(missing)
	if err != nil {
		return out, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i, answer := range answers {
		out[at[i]] = answer
		if good(answer) {
			saved[key(missing[i])] = answer
		}
	}
	return out, nil
}
