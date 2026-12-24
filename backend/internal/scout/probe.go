package scout

import (
	"cmp"
	"slices"
	"strconv"
	"strings"
	"time"
)

// A probe is one small search. GitHub returns a repository only when every
// word matches, so one long search finds nothing where several short ones
// find the answer. Each probe remembers which terms it asked for: that and
// its hit count decide how much a match is worth.
type probe struct {
	query   string
	topic   string  // the topic asked for, if this is a topic probe
	covers  float64 // share of the need's weight this probe asks for
	learned int     // for a second-round probe, which learned topic it uses
	led     bool    // suggested by a model
	total   int
	repos   []Repo
	ok      bool
}

// Probe is a finished search as Scout reports it, so that anyone can repeat it.
type Probe struct {
	Query string `json:"query"`
	Total int    `json:"total"`
}

const byStars = " sort:stars"

// qualifiers are the parts of a need GitHub can check itself. They go on
// every probe. Archived repositories are never suggested.
func qualifiers(n Need, now time.Time) string {
	var b strings.Builder
	for _, language := range n.Languages {
		if strings.Contains(language, " ") {
			language = `"` + language + `"`
		}
		b.WriteString(" language:" + language)
	}
	switch n.License {
	case "":
	case "permissive":
		b.WriteString(" license:mit license:apache-2.0 license:bsd-3-clause license:bsd-2-clause license:isc license:unlicense")
	case "copyleft":
		b.WriteString(" license:gpl-3.0 license:agpl-3.0 license:gpl-2.0 license:lgpl-3.0 license:mpl-2.0")
	default:
		b.WriteString(" license:" + strings.ToLower(n.License))
	}
	if n.MinStars > 0 {
		b.WriteString(" stars:>=" + strconv.Itoa(n.MinStars))
	}
	switch {
	case !n.PushedSince.IsZero():
		b.WriteString(" pushed:>=" + n.PushedSince.UTC().Format(time.RFC3339))
	case n.Maintained:
		b.WriteString(" pushed:>=" + now.AddDate(-1, 0, 0).UTC().Format("2006-01-02"))
	}
	for i, word := range n.Avoid {
		if i == 3 { // GitHub accepts five operators in one search
			break
		}
		b.WriteString(" NOT " + word)
	}
	b.WriteString(" archived:false")
	return b.String()
}

// slug writes a name the way topics are written.
func slug(name string) string {
	return strings.Join(strings.FieldsFunc(strings.ToLower(name), func(r rune) bool { return !(r >= 'a' && r <= 'z' || r >= '0' && r <= '9') }), "-")
}

// topicGuesses are topics that may exist for a term or a pair of terms. The
// guesses are free to be wrong: GitHub's counts say which ones are in use.
func topicGuesses(n Need) map[string][]int {
	guesses := map[string][]int{}
	add := func(topic string, covers ...int) {
		if topic = slug(topic); len(topic) < 2 || len(topic) > 50 {
			return
		}
		if old, known := guesses[topic]; !known || len(covers) > len(old) {
			guesses[topic] = covers
		}
	}
	for i, word := range n.Terms {
		for _, form := range subjectForms(word) {
			add(form, i)
		}
		if root, ok := strings.CutSuffix(word, "ing"); ok && len(root) > 2 {
			add(root+"er", i) // parsing, parser
		}
		for _, alias := range aliases[word] {
			add(alias, i)
		}
	}
	for _, pair := range n.Pairs {
		var covers []int
		for i, word := range n.Terms {
			if slices.Contains(strings.Fields(pair), word) {
				covers = append(covers, i)
			}
		}
		if len(covers) == 0 {
			continue
		}
		for _, form := range subjectForms(pair) {
			add(form, covers...)
		}
		for _, alias := range aliases[pair] {
			add(alias, covers...)
		}
	}
	return guesses
}

type topicUse struct {
	topic  string
	covers []int
	total  int
}

// earlyProbes can be sent at once, without knowing how common a word is:
// all the words together, the anchor's own searches, and each word by stars.
func earlyProbes(n Need, extra string) []string {
	var out []string
	if n.Anchor != "" {
		out = append(out, anchorProbes(n.Anchor)...)
	}
	if len(n.Terms) > 1 {
		out = append(out, strings.Join(n.Terms, " "))
	}
	for _, word := range n.Terms[:min(2, len(n.Terms))] {
		out = append(out, word+byStars)
	}
	for i := range out {
		out[i] += extra
	}
	return out
}

func anchorProbes(anchor string) []string {
	name := strings.ToLower(anchor)
	return []string{"topic:" + slug(name) + "-alternative", name + " alternative", `"alternative to ` + name + `"`}
}

// firstProbes are the searches made before anything is known about the
// results: the words together, then in pairs, then alone, and the topics
// that turned out to be in use. The commonest word is the first to go,
// because it says least.
func firstProbes(n Need, terms []term, topics []topicUse, extra string, limit int) []*probe {
	// Only whole words are typed into a search; pairs and the anchor have
	// probes of their own.
	single := func(t term) bool { return !t.pair && !t.anchor }
	var all float64
	for _, t := range terms {
		if single(t) {
			all += t.weight
		}
	}
	share := func(covers []int) float64 {
		var sum float64
		for _, i := range covers {
			sum += terms[i].weight
		}
		if all == 0 {
			return 1
		}
		return sum / all
	}
	var out []*probe
	seen := map[string]bool{}
	add := func(query string, covers float64) {
		if !seen[query] {
			seen[query] = true
			topic, _, _ := strings.Cut(strings.TrimPrefix(query, "topic:"), " ")
			if !strings.HasPrefix(query, "topic:") {
				topic = ""
			}
			out = append(out, &probe{query: query + extra, topic: topic, covers: covers})
		}
	}

	if n.Anchor != "" {
		for _, query := range anchorProbes(n.Anchor) {
			add(query, 1)
		}
	}

	// Rarest first.
	var order []int
	for i, t := range terms {
		if single(t) {
			order = append(order, i)
		}
	}
	slices.SortStableFunc(order, func(a, b int) int { return cmp.Compare(terms[b].weight, terms[a].weight) })
	text := func(which ...int) (string, float64) {
		slices.Sort(which) // keep the order typed
		words := make([]string, len(which))
		for i, index := range which {
			words[i] = terms[index].word
		}
		return strings.Join(words, " "), share(which)
	}

	// The most telling topics: those for the most weight, then the rarest.
	slices.SortStableFunc(topics, func(a, b topicUse) int {
		return cmp.Or(cmp.Compare(share(b.covers)*rarity(b.total), share(a.covers)*rarity(a.total)), cmp.Compare(a.topic, b.topic))
	})
	if len(order) > 1 {
		add(text(slices.Clone(order)...))
	}
	if len(order) > 2 {
		add(text(slices.Clone(order[:len(order)-1])...))
		add(text(order[0], order[1]))
	}
	if n.Form == "library" && len(order) > 0 && len(order) < 3 {
		// "audio library" passes over the players and servers.
		query, covers := text(slices.Clone(order)...)
		add(query+" library", covers)
	}
	for i, t := range topics {
		if i == 4 {
			break
		}
		add("topic:"+t.topic+byStars, share(t.covers))
	}
	if len(order) > 0 {
		query, covers := text(order[0])
		add(query+byStars, covers)
		add(query, covers)
	}
	if len(order) > 1 {
		query, covers := text(order[1])
		add(query+byStars, covers)
	}
	if len(order) > 2 {
		add(text(order[0], order[2]))
		add(text(order[1], order[2]))
	}
	if !n.hasSubject() {
		// "Popular Rust projects" says which repositories and not what they
		// are about, so the best-known ones are the answer. "Underrated"
		// asks for the ones below them.
		if n.Gems && n.MinStars == 0 {
			add("stars:50..2000"+byStars, 1)
		} else {
			add(strings.TrimSpace(byStars), 1)
		}
	}
	if len(out) > limit {
		out = out[:limit]
	}
	return out
}
