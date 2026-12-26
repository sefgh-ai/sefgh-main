// Package scout finds repositories for a need written in plain words, and
// proves every one it names (SCOUT-001).
//
// GitHub's search returns a repository only when every word matches, so a
// sentence finds nothing. A language model asked from memory answers, but
// invents names and numbers. Scout does neither. It asks GitHub many small
// questions at once and reasons about the replies ("probe and prove"):
//
//  1. Understand the request by rules: subject, language, licence, "X" in
//     "alternative to X", what to avoid (need.go).
//  2. Ask GitHub how common each word is and which topics are in use. Rare
//     words say more, so they weigh more and are dropped last (probe.go).
//  3. Send up to ten small searches in parallel and merge their results.
//     A result counts for more when its search was selective and asked for
//     more of the need (rank.go).
//  4. Learn the topics the good results share, and search once more with
//     them. This is how "actor-based programs" finds topic:actor-model.
//  5. Rank by what each repository shows about itself, then by quality.
//
// No step needs a model. A model may add searches and names to check
// (plan.go) and may explain the result (explain.go); it can never add a
// repository or a number that GitHub did not confirm.
package scout

import (
	"cmp"
	"context"
	"math"
	"slices"
	"strings"
	"sync"
	"time"
)

// Engine finds repositories. Index is required; the rest have defaults.
type Engine struct {
	Index  Index
	Params *Params
	Now    func() time.Time
	// Plan, when set, asks a model for leads while the first searches run.
	Plan func(context.Context, Need) (*Hints, error)
	// PlanWait is how long the second round waits for those leads.
	PlanWait time.Duration
	// Hurry is how long the first round may take before the second is left
	// out; 9 s when zero.
	Hurry time.Duration
	// Trace, when set, receives the whole final ranking. The benchmark uses
	// it to show why a repository did or did not make the answer.
	Trace func(all []Found)
}

// Found is one repository Scout suggests, with the evidence for it.
type Found struct {
	Repo
	Score float64 `json:"score"`
	Fit   float64 `json:"fit"` // how well it answers the need, before quality
	// Peer is how far its topics put it among the other good results.
	Peer     float64  `json:"peer"`
	Coverage float64  `json:"coverage"` // share of the need it gives evidence for
	Matched  []Match  `json:"matched,omitempty"`
	Missing  []string `json:"missing,omitempty"`
	Checks   []Check  `json:"checks,omitempty"`
}

// Result is what a search found and how.
type Result struct {
	Need   Need    `json:"need"`
	Repos  []Found `json:"repos"`
	Probes []Probe `json:"probes"`
	// Considered counts the different repositories the probes returned.
	Considered int `json:"considered"`
	// Planned is set when a model's leads were used.
	Planned bool `json:"planned,omitempty"`
	// Weak means that even the best repository answers little of the need.
	// Scout says so instead of presenting a poor match as an answer.
	Weak bool `json:"weak,omitempty"`
}

// Step reports progress as it happens. It is Scout's own count, not a
// model's opinion of how it is doing.
type Step struct {
	Stage    string `json:"stage"` // "understood", "words", "search", "learn" or "read"
	Searches int    `json:"searches,omitempty"`
	Repos    int    `json:"repos,omitempty"`
}

// weakBelow is the fit under which the first three repositories make a weak
// answer.
const weakBelow = 0.35

// Finalists is how many repositories an answer holds.
const Finalists = 8

// isWeak reports an answer that should not be presented as one: nothing among
// the first three repositories fits, or none of them shows more than half of
// the words asked for. A name, a topic or a description counts whole. A README
// counts half: it is long enough to mention anything, but it is also where a
// feature such as "face recognition" is named.
//
// The fit alone never told right from wrong (SCOUT-001). The words do when
// nothing of the kind exists: this caught 30 of 34 needs made up for that and
// doubted none of 40 real ones (docs/research/scout-2026/nothing-fits.md). It
// does not notice a wrong answer that uses the right words.
func isWeak(result Result) bool {
	first := result.Repos[:min(3, len(result.Repos))]
	if !slices.ContainsFunc(first, func(f Found) bool { return f.Fit >= weakBelow }) {
		return true
	}
	terms := result.Need.Terms
	if len(terms) == 0 || result.Need.Anchor != "" {
		return false // an alternative is judged by the product it stands in for
	}
	return !slices.ContainsFunc(first, func(f Found) bool {
		if result.Planned && f.Peer >= 0.3 {
			return true // a model knew the subject by other words
		}
		shown := 0
		for _, m := range f.Matched {
			switch {
			case !slices.Contains(terms, m.Term):
			case m.Where == "README":
				shown++
			default:
				shown += 2
			}
		}
		return shown > len(terms)
	})
}

// Find answers a Find or Alternative need. progress may be nil; it is called
// from one goroutine.
func (e *Engine) Find(ctx context.Context, need Need, progress func(Step)) (Result, error) {
	now, params := time.Now(), DefaultParams
	if e.Now != nil {
		now = e.Now()
	}
	if e.Params != nil {
		params = *e.Params
	}
	if progress == nil {
		progress = func(Step) {}
	}
	extra := qualifiers(need, now)
	started := time.Now()
	leads := e.askPlan(ctx, need)

	progress(Step{Stage: "words"})
	// The searches that need no word counts start with the counts.
	early := e.start(ctx, earlyProbes(need, extra), params.PerProbe)
	terms, topics := e.vocabulary(ctx, need, extra, params)
	// Two words side by side are mostly found in a README. Until those are
	// read, single words decide which repositories are looked at more
	// closely. Otherwise a small project that happens to say "photo backup"
	// in its description shuts out the well-known one that explains it.
	single := slices.DeleteFunc(slices.Clone(terms), func(t term) bool { return t.pair })
	probes := firstProbes(need, terms, topics, extra, params.MaxProbes)
	if err := e.run(ctx, probes, params.PerProbe, early); err != nil {
		return Result{Need: need}, err
	}
	pool := gather(probes)
	progress(Step{Stage: "search", Searches: len(probes), Repos: len(pool)})

	// Read the topics and licences of the most promising only.
	ranked := rank(pool, probes, single, nil, nil, need, params, now)
	_ = e.Index.Enrich(ctx, best(pool, ranked, params.Enriched))
	ranked = rank(pool, probes, single, nil, nil, need, params, now)

	var learned []learnedTopic
	if need.hasSubject() {
		learned = learn(ranked, need, topics, params.MaxLearn)
	}
	more := learnProbes(learned, extra, probes)
	hints := leads()
	if ctx.Err() == nil && time.Since(started) > e.hurry() {
		// GitHub is slow today. What the first round found has to do, so
		// that there is time left to read it and explain it.
		learned, more, hints = nil, nil, nil
	}
	var phrases []string
	if hints != nil {
		phrases = hints.Phrases
		var led []*probe
		learned, led = e.follow(ctx, hints, need, learned, extra, append(slices.Clone(probes), more...))
		for _, p := range led {
			p.led = true
		}
		more = append(more, led...)
	}
	if len(more) > 0 && e.run(ctx, more, params.PerProbe, nil) == nil {
		for _, p := range more {
			// The reply's hit count says how much a learned topic tells. A
			// topic nobody uses, or one GitHub did not answer for, tells
			// nothing.
			if p.topic == "" {
				continue
			}
			if !p.ok || p.total == 0 {
				learned[p.learned].weight = 0
			} else {
				learned[p.learned].weight *= rarity(p.total)
			}
		}
		probes = append(probes, more...)
		pool = gather(probes)
		progress(Step{Stage: "learn", Searches: len(probes), Repos: len(pool)})
	}
	// Read before recommending: the README of the best candidates is part of
	// the evidence the last ranking uses.
	ranked = rank(pool, probes, single, learned, phrases, need, params, now)
	finalists := best(pool, ranked, params.Read)
	progress(Step{Stage: "read", Searches: len(probes), Repos: len(finalists)})
	e.read(ctx, finalists)
	final := func(probes []*probe, learned []learnedTopic, phrases []string) []Found {
		// What GitHub gave no facts about is left out, which is the safe
		// direction. A README that could not be read is no reason to: the
		// licence, topics and last push are known.
		return slices.DeleteFunc(rank(pool, probes, terms, learned, phrases, need, params, now), func(f Found) bool { return !f.Enriched })
	}
	ranked = final(probes, learned, phrases)
	if hints != nil {
		alone := final(
			slices.DeleteFunc(slices.Clone(probes), func(p *probe) bool { return p.led }),
			slices.DeleteFunc(slices.Clone(learned), func(l learnedTopic) bool { return l.hinted }), nil)
		ranked = keep(perOwner(ranked, 2, len(ranked)), perOwner(alone, 2, 3))
	}
	if e.Trace != nil {
		e.Trace(ranked)
	}

	result := Result{Need: need, Considered: len(pool), Planned: hints != nil}
	for _, p := range probes {
		if p.ok && p.query != "" {
			result.Probes = append(result.Probes, Probe{Query: p.query, Total: p.total})
		}
	}
	result.Repos = perOwner(ranked, 2, Finalists)
	result.Weak = isWeak(result)
	for i := range result.Repos {
		result.Repos[i].Checks = checks(&result.Repos[i].Repo, need, now)
	}
	return result, nil
}

func (e *Engine) hurry() time.Duration {
	if e.Hurry == 0 {
		return 9 * time.Second
	}
	return e.Hurry
}

// vocabulary asks GitHub how common each term is and which of the guessed
// topics are in use. Without an answer every word weighs the same and only
// the words themselves are tried as topics; the search goes on.
func (e *Engine) vocabulary(ctx context.Context, need Need, extra string, params Params) ([]term, []topicUse) {
	guesses := topicGuesses(need)
	names := make([]string, 0, len(guesses))
	for topic := range guesses {
		names = append(names, topic)
	}
	slices.Sort(names)

	queries := make([]string, 0, len(need.Terms)+len(names)+len(need.Pairs))
	for _, word := range need.Terms {
		queries = append(queries, word+extra)
	}
	for _, topic := range names {
		queries = append(queries, "topic:"+topic+extra)
	}
	for _, pair := range need.Pairs {
		queries = append(queries, `"`+pair+`"`)
	}
	counts, err := e.Index.Count(ctx, queries)
	if err != nil || len(counts) != len(queries) {
		counts = slices.Repeat([]int{-1}, len(queries))
	}
	// used is how often people tag repositories with a word or a pair.
	used := func(words string) int {
		tagged := -1
		for _, form := range subjectForms(words) {
			if at, found := slices.BinarySearch(names, slug(form)); found {
				tagged = max(tagged, counts[len(need.Terms)+at])
			}
		}
		return tagged
	}
	terms := make([]term, len(need.Terms), len(need.Terms)+len(need.Pairs)+1)
	for i, word := range need.Terms {
		terms[i] = term{word: word, aliases: slices.Clone(aliases[word]), weight: rarity(counts[i]) * aboutness(counts[i], used(word))}
	}
	for i, pair := range need.Pairs {
		// Words nobody writes side by side are not one idea, and neither is a
		// subject with "library" or "applications" after it.
		a, b, _ := strings.Cut(pair, " ")
		if total := counts[len(need.Terms)+len(names)+i]; total >= 50 && params.Pair > 0 && forms[a] == "" && forms[b] == "" {
			terms = append(terms, term{word: pair, aliases: append([]string{slug(pair)}, aliases[pair]...), weight: params.Pair * rarity(total) * aboutness(total, used(pair)), pair: true})
		}
	}
	if need.Anchor != "" {
		// What it must replace matters more than any other word.
		terms = append(terms, term{word: need.Anchor, weight: 1, anchor: true})
	}
	var topics []topicUse
	for i, topic := range names {
		// A topic used once or twice is a slip; one used by most of GitHub
		// tells nothing apart.
		total := counts[len(need.Terms)+i]
		if total >= 3 || total < 0 && slices.Contains(need.Terms, topic) {
			topics = append(topics, topicUse{topic: topic, covers: guesses[topic], total: total})
		}
	}
	return terms, topics
}

// askPlan starts the planner and returns a function that waits for its leads,
// but no longer than PlanWait. Without a planner the leads are nil at once.
func (e *Engine) askPlan(ctx context.Context, need Need) func() *Hints {
	if e.Plan == nil {
		return func() *Hints { return nil }
	}
	done := make(chan *Hints, 1)
	go func() {
		hints, err := e.Plan(ctx, need)
		if err != nil {
			hints = nil
		}
		done <- hints
	}()
	return func() *Hints {
		wait := time.NewTimer(e.PlanWait)
		defer wait.Stop()
		select {
		case hints := <-done:
			return hints
		case <-wait.C:
			return nil
		case <-ctx.Done():
			return nil
		}
	}
}

// follow turns a model's leads into searches, and finds the repositories it
// remembers. The ones that exist enter the ranking as one more list, judged
// on the same evidence as everything else.
func (e *Engine) follow(ctx context.Context, hints *Hints, need Need, learned []learnedTopic, extra string, done []*probe) ([]learnedTopic, []*probe) {
	var out []*probe
	known := func(query string) bool {
		same := func(p *probe) bool { return p.query == query }
		return slices.ContainsFunc(done, same) || slices.ContainsFunc(out, same)
	}
	for _, phrase := range hints.Phrases {
		if query := phrase + extra; !known(query) {
			out = append(out, &probe{query: query, covers: 0.8})
		}
	}
	for _, topic := range hints.Topics {
		if languages[topic] != nil || slices.ContainsFunc(learned, func(l learnedTopic) bool { return l.topic == topic }) || len(out) >= 8 {
			continue
		}
		learned = append(learned, learnedTopic{topic: topic, weight: 0.5, hinted: true})
		if query := "topic:" + topic + byStars + extra; !known(query) {
			out = append(out, &probe{query: query, topic: topic, covers: 0.4, learned: len(learned) - 1})
		}
	}
	if remembered := e.recall(ctx, hints.Names, need, extra); len(remembered) > 0 {
		out = append(out, &probe{covers: 1, total: 50, ok: true, repos: remembered})
	}
	return learned, out
}

// recall finds the repositories a model remembers. On 2026-12-24 a model
// asked for real repositories got 27 of 62 wrong, and nearly always in the
// same way: the right project under an invented owner (pypa/poetry for
// python-poetry/poetry). So a name GitHub does not know is searched for by
// its second half, and only the best-known repository with exactly that name
// is taken. Whatever is still missing never existed, and ends here.
func (e *Engine) recall(ctx context.Context, names []string, need Need, extra string) []Repo {
	if len(names) == 0 {
		return nil
	}
	queries := make([]string, len(names))
	for i, name := range names {
		_, project, _ := strings.Cut(name, "/")
		queries[i] = project + " in:name" + byStars + extra
	}
	var (
		wait   sync.WaitGroup
		direct []*Repo
		byName []Hits
	)
	wait.Go(func() { direct, _ = e.Index.Lookup(ctx, names) })
	wait.Go(func() { byName, _ = e.Index.Search(ctx, queries, 5) })
	wait.Wait()

	plain := func(name string) string {
		_, project, _ := strings.Cut(strings.ToLower(name), "/")
		return strings.NewReplacer("-", "", "_", "", ".", "").Replace(project)
	}
	var out []Repo
	add := func(repo Repo) {
		if !slices.ContainsFunc(out, func(r Repo) bool { return r.Name == repo.Name }) {
			out = append(out, repo)
		}
	}
	for i, name := range names {
		if i < len(direct) && direct[i] != nil {
			if !direct[i].Archived && fits(direct[i], need) {
				add(*direct[i])
			}
			continue
		}
		if i >= len(byName) {
			continue
		}
		for _, repo := range byName[i].Repos {
			if plain(repo.Name) == plain(name) && repo.Stars >= 50 {
				add(repo)
				break
			}
		}
	}
	return out
}

// headStart is a set of searches already on their way.
type headStart struct {
	queries []string
	hits    chan []Hits
}

func (e *Engine) start(ctx context.Context, queries []string, first int) *headStart {
	early := &headStart{queries: queries, hits: make(chan []Hits, 1)}
	go func() {
		hits, _ := e.Index.Search(ctx, queries, first)
		early.hits <- hits
	}()
	return early
}

// run sends the probes and stores the replies in them. Searches with a head
// start are waited for instead of sent again.
func (e *Engine) run(ctx context.Context, probes []*probe, first int, early *headStart) error {
	at := map[string]int{}
	if early != nil {
		for i, query := range early.queries {
			at[query] = i
		}
	}
	var queries []string
	var asked, waiting []*probe
	for _, p := range probes {
		if p.query == "" {
			continue // a remembered list has its answers already
		}
		if _, sent := at[p.query]; sent {
			waiting = append(waiting, p)
		} else {
			queries, asked = append(queries, p.query), append(asked, p)
		}
	}
	hits, err := e.Index.Search(ctx, queries, first)
	for i, p := range asked {
		if err == nil {
			p.total, p.repos, p.ok = hits[i].Total, hits[i].Repos, hits[i].OK
		}
	}
	if len(waiting) > 0 {
		known := <-early.hits
		for _, p := range waiting {
			if i := at[p.query]; i < len(known) {
				p.total, p.repos, p.ok = known[i].Total, known[i].Repos, known[i].OK
			}
		}
	}
	if err != nil && !slices.ContainsFunc(probes, func(p *probe) bool { return p.ok }) {
		return err
	}
	return nil
}

// fits applies the limits a probe carries as qualifiers to a repository that
// did not come from a probe.
func fits(repo *Repo, need Need) bool {
	if len(need.Languages) > 0 && !slices.Contains(need.Languages, repo.Language) {
		return false
	}
	return repo.Stars >= need.MinStars && !repo.Pushed.Before(need.PushedSince)
}

// gather lists the different repositories found, first seen first. A
// repository returned for topic:x has that topic, so the topic is noted at
// once: the first ranking can use it before anything else is read.
func gather(probes []*probe) []*Repo {
	seen := map[string]*Repo{}
	var out []*Repo
	add := func(repo *Repo, topic string) {
		first := seen[repo.Name]
		if first == nil {
			if repo.Fork || repo.Archived {
				return
			}
			first = repo
			seen[repo.Name] = repo
			out = append(out, repo)
		}
		if topic != "" && !first.Enriched && !slices.Contains(first.Topics, topic) {
			first.Topics = append(first.Topics, topic)
		}
	}
	for _, p := range probes {
		for i := range p.repos {
			add(&p.repos[i], p.topic)
		}
	}
	return out
}

// rank orders the pool. Relevance comes from two views of the same question:
// how the searches ranked a repository, and what the repository says about
// itself. Quality multiplies relevance, so it reorders repositories that
// already fit and cannot lift a famous one that does not.
func rank(pool []*Repo, probes []*probe, terms []term, learned []learnedTopic, phrases []string, need Need, params Params, now time.Time) []Found {
	fused := map[string]float64{}
	var best float64
	for _, p := range probes {
		worth := rarity(p.total) * p.covers
		for i, repo := range p.repos {
			fused[repo.Name] += worth / (params.RankK + float64(i+1))
			best = max(best, fused[repo.Name])
		}
	}
	// A topic that is one of the words asked for is not new evidence: the
	// words are counted already. Without this, a model that suggests "backup"
	// for "photo backup" makes a database backup tool look twice as fitting,
	// and "embedded" makes anything embedded an alternative to Redis.
	learned = slices.DeleteFunc(slices.Clone(learned), func(l learnedTopic) bool {
		return slices.ContainsFunc(need.Terms, func(word string) bool { return sameWord(word, l.topic) })
	})
	var learnedAll, hintedAll float64
	for _, l := range learned {
		if l.hinted {
			hintedAll += l.weight
		} else {
			learnedAll += l.weight
		}
	}
	out := make([]Found, 0, len(pool))
	for _, repo := range pool {
		if avoided(repo, need.Avoid) || strings.EqualFold(anchorRepo(need.Anchor), repo.Name) {
			continue
		}
		share, matched, missing := coverage(repo, terms, params.Readme)
		if !need.hasSubject() {
			share = 1 // the search itself saw to the language and the licence
		}
		// Independent kinds of evidence, any of which can convince and which
		// convince more together: what the repository says about the words
		// asked for; the topics it shares with the other good results; and,
		// when a model translated the need into the words repositories use,
		// whether it uses those. An alternative rarely names the product it
		// replaces, so there the second kind counts almost as much as the
		// first.
		peers := params.Related
		if need.Anchor != "" {
			peers = params.Peers
		}
		var carried, translated float64
		for _, l := range learned {
			if slices.Contains(repo.Topics, l.topic) {
				if l.hinted {
					translated += l.weight
				} else {
					carried += l.weight
				}
			}
		}
		if learnedAll > 0 {
			carried /= learnedAll
		}
		if hintedAll > 0 {
			// Nobody uses every suggested topic; a third of them is plenty.
			translated = min(1, 3*translated/hintedAll)
		}
		said := saysOne(repo, phrases)
		translation := 1 - (1-0.7*said)*(1-0.7*translated)
		relevance := 1 - (1-0.9*share)*(1-peers*carried)*(1-params.Hinted*translation)
		peer := max(carried, translation)
		if need.Anchor != "" && peer < 0.3 {
			// Whatever else it is, it has to do that product's job.
			if _, value := standsIn(repo, need.Anchor); value < 0.5 {
				relevance *= 0.3
			}
		}
		fit := relevance
		if best > 0 {
			if len(terms) == 0 {
				relevance = fused[repo.Name] / best
			} else {
				relevance = (1-params.Fusion)*relevance + params.Fusion*fused[repo.Name]/best
			}
		}
		standing := quality(repo, now)
		if need.Gems {
			// Little-known projects were asked for, so being known counts
			// against a repository instead of for it.
			standing = soundness(repo, now) + 0.5*(1-min(1, math.Log10(float64(repo.Stars)+1)/4))
			if repo.Stars < 10 {
				standing = 0 // unknown is not the same as undiscovered
			}
		}
		score := math.Pow(relevance, params.Concave) * (1 + params.Quality*standing)
		if !need.Lists && asCollection(repo) {
			score *= 0.25
		}
		switch library, app := formOf(repo); {
		case need.Form == "library" && app && !library, need.Form == "app" && library && !app:
			score *= params.WrongForm
		case need.Form == "library" && !library, need.Form == "app" && !app:
			score *= params.NoForm
		case need.Anchor != "" && need.Form == "" && library && !app:
			// A client library for a product is not an alternative to it.
			score *= params.WrongForm
		}
		out = append(out, Found{Repo: *repo, Score: score, Fit: fit, Peer: peer, Coverage: share, Matched: matched, Missing: missing})
	}
	slices.SortStableFunc(out, func(a, b Found) int {
		return cmp.Or(cmp.Compare(b.Score, a.Score), cmp.Compare(b.Stars, a.Stars), cmp.Compare(a.Name, b.Name))
	})
	return out
}

// anchorRepo is the anchor when it is itself written as owner/name.
func anchorRepo(anchor string) string {
	if strings.Count(anchor, "/") == 1 {
		return anchor
	}
	return "/"
}

// avoided reports a repository that says it is about something to avoid.
func avoided(repo *Repo, avoid []string) bool {
	return slices.ContainsFunc(avoid, func(word string) bool {
		return strings.EqualFold(repo.Language, word) || slices.Contains(repo.Topics, word) || hasWord(tokens(repo.Description), []string{word})
	})
}

// learnedTopic is a topic the good results share that the request did not use.
type learnedTopic struct {
	topic  string
	weight float64
	hinted bool // suggested by a model rather than learned from results
}

// learn finds the topics that the best results share and the request did not
// use. This is pseudo-relevance feedback with GitHub's topics as the
// vocabulary: the first results teach Scout what their owners call the
// subject. Each owner votes once and a topic needs two owners, so one
// company's ten client libraries do not decide what the subject is.
func learn(ranked []Found, need Need, known []topicUse, limit int) []learnedTopic {
	const teachers = 12
	shared, owners, voted, of, rank := map[string]float64{}, map[string]int{}, map[string]bool{}, 0.0, 0
	for _, found := range ranked {
		owner, _, _ := strings.Cut(found.Name, "/")
		if voted[owner] || !found.Enriched {
			continue
		}
		if rank++; rank > teachers {
			break
		}
		voted[owner] = true
		trust := found.Score / float64(rank+2)
		of += trust
		for _, topic := range found.Topics {
			shared[topic] += trust
			owners[topic]++
		}
	}
	used := map[string]bool{slug(need.Anchor): true, slug(need.Anchor) + "-alternative": true}
	for _, t := range known {
		used[t.topic] = true
	}
	for _, language := range need.Languages {
		used[slug(language)], used[slug(language)+"-library"], used[slug(language)+"lang"] = true, true, true
	}
	var out []learnedTopic
	for topic, trust := range shared {
		if used[topic] || metaTopics[topic] || collectionTopics[topic] || lessonTopics[topic] || languages[topic] != nil || nouns[topic] || trust < 0.18*of || owners[topic] < 2 {
			continue
		}
		out = append(out, learnedTopic{topic: topic, weight: trust / of})
	}
	slices.SortFunc(out, func(a, b learnedTopic) int {
		return cmp.Or(cmp.Compare(b.weight, a.weight), cmp.Compare(a.topic, b.topic))
	})
	return out[:min(len(out), limit)]
}

// learnProbes searches with the learned topics.
func learnProbes(learned []learnedTopic, extra string, done []*probe) []*probe {
	var out []*probe
	for i, l := range learned {
		query := "topic:" + l.topic + byStars + extra
		if !slices.ContainsFunc(done, func(p *probe) bool { return p.query == query }) {
			out = append(out, &probe{query: query, topic: l.topic, covers: min(0.5, l.weight), learned: i})
		}
	}
	return out
}

// read reads the finalists, and once more those whose answer was missing: a
// reply can hold one repository and not the other.
func (e *Engine) read(ctx context.Context, finalists []*Repo) {
	_ = e.Index.Read(ctx, finalists)
	missed := slices.DeleteFunc(slices.Clone(finalists), func(r *Repo) bool { return r.WasRead })
	if len(missed) > 0 && len(missed) < len(finalists) && ctx.Err() == nil {
		_ = e.Index.Read(ctx, missed)
	}
}

// keep holds the first few of the ranking made without a model among the
// finalists of the one made with it. A model's leads differ from one run to
// the next. They may add repositories and reorder them, but not remove one
// the evidence alone puts at the top.
func keep(ranked, own []Found) []Found {
	n := min(Finalists, len(ranked))
	top, rest := slices.Clone(ranked[:n]), slices.Clone(ranked[n:])
	is := func(name string) func(Found) bool { return func(f Found) bool { return f.Name == name } }
	for _, sure := range own {
		if slices.ContainsFunc(top, is(sure.Name)) {
			continue
		}
		// The last one that is not itself protected gives up its place.
		last := len(top) - 1
		for last >= 0 && slices.ContainsFunc(own, is(top[last].Name)) {
			last--
		}
		if last < 0 {
			break
		}
		out := top[last]
		rest = slices.Insert(slices.DeleteFunc(rest, is(sure.Name)), 0, out)
		top = append(slices.Delete(top, last, last+1), sure)
	}
	return append(top, rest...)
}

// best picks the n best candidates from the pool, as they are ranked.
func best(pool []*Repo, ranked []Found, n int) []*Repo {
	byName := make(map[string]*Repo, len(pool))
	for _, repo := range pool {
		byName[repo.Name] = repo
	}
	out := make([]*Repo, 0, n)
	for _, found := range ranked[:min(len(ranked), n)] {
		out = append(out, byName[found.Name])
	}
	return out
}

// perOwner keeps the best few, at most most from one owner.
func perOwner(ranked []Found, most, n int) []Found {
	seen := map[string]int{}
	var out []Found
	for _, found := range ranked {
		owner, _, _ := strings.Cut(found.Name, "/")
		if seen[owner]++; seen[owner] <= most && len(out) < n {
			out = append(out, found)
		}
	}
	return out
}
