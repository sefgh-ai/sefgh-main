package scout

import (
	"cmp"
	"context"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

var today = time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)

// fakeGitHub answers like GitHub's repository search over a small list:
// every word must appear in the name, description or topics, and qualifiers
// narrow further. It records what was asked.
type fakeGitHub struct {
	repos []Repo
	fail  func(kind string) error // an error for "search", "count", "enrich", "read" or "lookup"
	// unread are repositories a read leaves out, this many times.
	unread map[string]int

	mu    sync.Mutex
	asked []string
}

func daysAgo(n int) time.Time { return today.AddDate(0, 0, -n) }

// repo is a healthy repository unless changed.
func repo(name, description string, stars int, language string, topics ...string) Repo {
	return Repo{ID: "id:" + name, Name: name, Description: description, Stars: stars, Language: language, License: "MIT", Topics: topics,
		Created: daysAgo(1500), Pushed: daysAgo(5), Readme: "# " + name + "\n\n" + description + "\n"}
}

func (f *fakeGitHub) note(kind string, what ...string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, w := range what {
		f.asked = append(f.asked, kind+" "+w)
	}
	if f.fail != nil {
		return f.fail(kind)
	}
	return nil
}

func (f *fakeGitHub) matches(query string) []Repo {
	var out []Repo
	rest := query
	var phrases []string
	for strings.Count(rest, `"`) >= 2 {
		before, after, _ := strings.Cut(rest, `"`)
		phrase, tail, _ := strings.Cut(after, `"`)
		phrases, rest = append(phrases, phrase), before+" "+tail
	}
	fields := strings.Fields(rest)
	byStars, inName := slices.Contains(fields, "sort:stars"), slices.Contains(fields, "in:name")
	for _, r := range f.repos {
		text := strings.ToLower(r.Name + " " + r.Description + " " + strings.Join(r.Topics, " "))
		if inName {
			text = strings.ToLower(r.Name)
		}
		ok := true
		var languages, licences []string
		for i, field := range fields {
			key, value, qualified := strings.Cut(field, ":")
			switch {
			case i > 0 && fields[i-1] == "NOT":
				ok = ok && !strings.Contains(text, field)
			case field == "NOT" || key == "sort" || key == "in":
			case key == "topic" && qualified:
				ok = ok && slices.Contains(r.Topics, value)
			case key == "language" && qualified:
				languages = append(languages, value)
			case key == "license" && qualified:
				licences = append(licences, value)
			case key == "archived" && qualified:
				ok = ok && !r.Archived
			case key == "stars" && qualified:
				low, high, ranged := strings.Cut(strings.TrimPrefix(value, ">="), "..")
				least, _ := strconv.Atoi(low)
				most, _ := strconv.Atoi(high)
				ok = ok && r.Stars >= least && (!ranged || r.Stars <= most)
			case key == "pushed" && qualified:
				value = strings.TrimPrefix(value, ">=")
				since, err := time.Parse(time.RFC3339, value)
				if err != nil {
					since, _ = time.Parse("2006-01-02", value)
				}
				ok = ok && !r.Pushed.Before(since)
			default:
				ok = ok && strings.Contains(text, strings.ToLower(field))
			}
		}
		ok = ok && (len(languages) == 0 || slices.Contains(languages, r.Language))
		ok = ok && (len(licences) == 0 || slices.Contains(licences, strings.ToLower(r.License)))
		for _, phrase := range phrases {
			ok = ok && strings.Contains(text, phrase)
		}
		if ok {
			out = append(out, r)
		}
	}
	if byStars {
		slices.SortStableFunc(out, func(a, b Repo) int { return cmp.Compare(b.Stars, a.Stars) })
	}
	return out
}

func (f *fakeGitHub) Search(_ context.Context, queries []string, first int) ([]Hits, error) {
	if err := f.note("search", queries...); err != nil {
		return nil, err
	}
	out := make([]Hits, len(queries))
	for i, query := range queries {
		found := f.matches(query)
		out[i] = Hits{Total: len(found), OK: true}
		for _, r := range found[:min(first, len(found))] {
			// A search leaves these out, as the real one does.
			r.Language, r.License, r.Topics, r.Homepage, r.Readme, r.Forks = "", "", nil, "", "", 0
			out[i].Repos = append(out[i].Repos, r)
		}
	}
	return out, nil
}

func (f *fakeGitHub) Count(_ context.Context, queries []string) ([]int, error) {
	if err := f.note("count", queries...); err != nil {
		return nil, err
	}
	out := make([]int, len(queries))
	for i, query := range queries {
		// The list stands for a much larger GitHub: ten matches here read as
		// ten thousand there, so that common and rare words differ.
		out[i] = len(f.matches(query)) * 1000
	}
	return out, nil
}

func (f *fakeGitHub) find(name string) *Repo {
	for _, r := range f.repos {
		if strings.EqualFold(r.Name, name) {
			return &r
		}
	}
	return nil
}

func (f *fakeGitHub) Lookup(_ context.Context, names []string) ([]*Repo, error) {
	if err := f.note("lookup", names...); err != nil {
		return nil, err
	}
	out := make([]*Repo, len(names))
	for i, name := range names {
		if out[i] = f.find(name); out[i] != nil {
			out[i].Enriched, out[i].Readme = true, ""
		}
	}
	return out, nil
}

func (f *fakeGitHub) Enrich(_ context.Context, repos []*Repo) error {
	if err := f.note("enrich", strconv.Itoa(len(repos))); err != nil {
		return err
	}
	for _, r := range repos {
		r.take(f.find(r.Name))
	}
	return nil
}

func (f *fakeGitHub) Read(_ context.Context, repos []*Repo) error {
	if err := f.note("read", strconv.Itoa(len(repos))); err != nil {
		return err
	}
	for _, r := range repos {
		f.mu.Lock()
		skip := f.unread[r.Name] > 0
		if skip {
			f.unread[r.Name]--
		}
		f.mu.Unlock()
		if skip {
			continue
		}
		full := f.find(r.Name)
		r.take(full)
		r.Readme, r.Release, r.ReleasedAt, r.WasRead = full.Readme, full.Release, full.ReleasedAt, true
	}
	return nil
}
