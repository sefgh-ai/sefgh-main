package scout

import (
	"context"
	"log/slog"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/ailimit"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/jscompat"
)

// keptForChat are the GitHub points of the hour that the search page leaves
// alone, so that visitors cannot stop the chat of someone who is signed in. A
// search takes about 33 points of 5,000.
const keptForChat = 1500

// Finder serves GET /api/search/scout (contracts/scout): Scout's list for the
// search page, without an explanation. Visitors who are not signed in may use
// it, as they may use exact search, so its Answerer has no model to ask.
type Finder struct {
	// Answerer is nil when the server has no GitHub token to search with.
	Answerer *Answerer
	// Limiter counts by address, as for the AI routes open to visitors.
	Limiter *ailimit.Limiter
	// Points says how many GitHub points are left and when they are renewed
	// (GitHub.Points).
	Points func() (left int, until time.Time)
	Now    func() time.Time
	Logger *slog.Logger
}

func (f *Finder) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	r, cancel := ailimit.BoundRequest(w, r)
	defer cancel()
	if f.Answerer == nil {
		refuse(w, http.StatusServiceUnavailable, "Scout search is not set up")
		return
	}
	need, problem := readSearch(r.URL.RawQuery)
	if problem != "" {
		refuse(w, http.StatusBadRequest, problem)
		return
	}
	now := time.Now()
	if f.Now != nil {
		now = f.Now()
	}
	wait := f.Limiter.Take(ailimit.ClientAddress(r), now)
	if f.Points != nil && wait == 0 {
		if left, until := f.Points(); left < keptForChat && until.After(now) {
			wait = int(until.Sub(now)/time.Second) + 1
		}
	}
	if wait > 0 {
		w.Header().Set("Retry-After", strconv.Itoa(wait))
		refuse(w, http.StatusTooManyRequests, "Scout is busy right now, please try again later")
		return
	}
	stream(w, f.Logger, func(emit func(Event)) error { return f.Answerer.Look(r.Context(), need, emit) })
}

// The filters exact search has too (contracts/github-search), under the same
// names. Its other ones have no counterpart here, and the page does not ask
// Scout while one of them is on.
var (
	languageFilter = regexp.MustCompile(`^[A-Za-z0-9._+#-]+( [A-Za-z0-9._+#-]+)*$`)
	licenceFilter  = regexp.MustCompile(`^[a-z0-9][a-z0-9.-]{0,49}$`)
	starsFilter    = regexp.MustCompile(`^>(=?)([0-9]{1,7})$`)
	pushedFilter   = regexp.MustCompile(`^>=([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z)$`)
)

// readSearch reads what was typed into the search box, and its filters. A
// filter that was picked wins over what the text says.
func readSearch(rawQuery string) (need Need, problem string) {
	params := jscompat.ParseQuery(rawQuery)
	text, _ := params.Get("q")
	if strings.TrimSpace(text) == "" {
		return Need{}, "Search query is required"
	}
	if jscompat.UTF16Len(text) > ailimit.QueryCharacters {
		return Need{}, "Search query is too long"
	}
	need = Understand(text)
	if need.Kind == Talk && (len(need.Terms) > 0 || need.constrained()) {
		// "How to build a compiler" is a question in a chat. In a search box
		// it asks for repositories about building one.
		need.Kind = Find
	}
	const invalid = "Invalid search parameters"
	if language, _ := params.Get("language"); language != "" {
		if len(language) > 50 || !languageFilter.MatchString(language) {
			return Need{}, invalid
		}
		need.Languages = []string{language}
		for _, known := range languages[strings.ToLower(language)] {
			if strings.EqualFold(known, language) {
				need.Languages[0] = known // as GitHub writes it
			}
		}
	}
	if licence, _ := params.Get("license"); licence != "" {
		if !licenceFilter.MatchString(licence) {
			return Need{}, invalid
		}
		need.License = licence
		for _, known := range []map[string]bool{permissive, copyleft} {
			for id := range known {
				if strings.EqualFold(id, licence) {
					need.License = id // as GitHub writes it
				}
			}
		}
	}
	if stars, _ := params.Get("stars"); stars != "" {
		m := starsFilter.FindStringSubmatch(stars)
		if m == nil {
			return Need{}, invalid
		}
		need.MinStars, _ = strconv.Atoi(m[2])
		if m[1] == "" {
			need.MinStars++ // ">100" starts at 101
		}
	}
	if pushed, _ := params.Get("pushed"); pushed != "" {
		m := pushedFilter.FindStringSubmatch(pushed)
		if m == nil {
			return Need{}, invalid
		}
		since, err := time.Parse(time.RFC3339, m[1])
		if err != nil {
			return Need{}, invalid // the 45th of December
		}
		need.PushedSince = since
	}
	return need, ""
}

// Look finds repositories for a search box: the list an answer would show,
// and no words around it.
func (a *Answerer) Look(ctx context.Context, need Need, emit func(Event)) error {
	emit(Event{Type: "step", Step: &Step{Stage: "understood"}, Need: &need})
	if need.Kind == About || need.Kind == Compare {
		repos, err := a.resolve(ctx, need)
		if err != nil {
			return err
		}
		if len(repos) > 0 {
			emit(Event{Type: "repos", Repos: a.cards(repos, need)})
			emit(Event{Type: "done"})
			return nil
		}
		need = nameAsNeed(need)
	}
	if need.Kind != Find && need.Kind != Alternative {
		emit(Event{Type: "done"}) // nothing in it can be searched for
		return nil
	}
	_, _, trail, err := a.find(ctx, need, emit)
	if err != nil {
		return err
	}
	emit(Event{Type: "done", Trail: trail})
	return nil
}
