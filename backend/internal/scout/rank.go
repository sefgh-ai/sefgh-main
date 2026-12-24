package scout

import (
	"math"
	"slices"
	"strings"
	"time"
	"unicode"
)

// Params are the numbers the ranking uses. DefaultParams were chosen on one
// half of the benchmark and measured on the other; see
// docs/research/scout-2026/report.md before changing one.
type Params struct {
	PerProbe  int     // repositories read from each probe
	Enriched  int     // candidates whose topics and licence are read to learn from
	Read      int     // finalists whose README is read before the last ranking
	RankK     float64 // how fast credit falls with rank in one probe's list
	Fusion    float64 // share of relevance that comes from the probes' ranks
	Related   float64 // how far learned topics alone can convince, 0 to 1
	Peers     float64 // the same for alternatives
	Hinted    float64 // the same for a model's translation of the need
	Quality   float64 // how far quality may lift a relevant repository
	Concave   float64 // exponent on relevance: below 1, covering every word matters less than covering the main ones
	Readme    float64 // what a mention in the README is worth, against 1 for a topic
	Pair      float64 // weight of two words together, against the rarity of the pair
	WrongForm float64 // what is left of the score of an app when a library was asked for, and the reverse
	NoForm    float64 // the same when the repository does not say what it is
	MaxProbes int     // searches in the first round
	MaxLearn  int     // searches in the second round; 0 turns it off
}

var DefaultParams = Params{PerProbe: 30, Enriched: 80, Read: 16, RankK: 20, Fusion: 0.4, Related: 0.3, Peers: 0.8, Hinted: 0.7, Quality: 3, Concave: 0.4, Readme: 0.7, Pair: 0.5, WrongForm: 0.6, NoForm: 0.85, MaxProbes: 10, MaxLearn: 4}

// allRepositories is a round number above the count of any common word on
// GitHub ("database" matches about 1.3 million). It only sets the scale.
const allRepositories = 5e6

// rarity is how much a search that matches total repositories says about one
// of them: near 1 for a handful, near 0 for a word found everywhere. It is
// inverse document frequency on a log scale, read live from GitHub's hit
// count, so SEFGH needs no index of its own to know that "database" is
// common and "geocoding" is not. An unknown count is taken as middling.
func rarity(total int) float64 {
	if total < 0 {
		return 0.4
	}
	return max(0.05, 1-math.Log10(float64(total)+1)/math.Log10(allRepositories))
}

// aboutness is how much a word names a subject, between 0.15 and 1. Rarity
// alone cannot tell: "storing" and "geocoding" are both uncommon. But people
// tag repositories with subjects and never with verbs, so the share of the
// repositories using a word that also use it as a topic does tell. Measured
// on Python repositories on 2026-12-24: geocoding 17%, databases 5.7%,
// images 0.7%; connecting 0.1%, storing and enhancing 0.0%.
func aboutness(text, topic int) float64 {
	const none, clear = 0.001, 0.02
	if text <= 0 || topic < 0 {
		return 0.5
	}
	share := max(none, min(clear, float64(topic)/float64(text)))
	return 0.15 + 0.85*math.Log(share/none)/math.Log(clear/none)
}

// term is one thing the repository must be about, with how much it matters.
type term struct {
	word    string
	aliases []string
	weight  float64
	// anchor marks X in "alternative to X": naming X is not enough, the
	// repository has to offer itself in its place.
	anchor bool
	// pair marks two words that belong together. "build automation" is one
	// idea, and rarer than either of its words.
	pair bool
}

// Match says where a repository shows that it is about one of the terms.
type Match struct {
	Term  string `json:"term"`
	Where string `json:"where"` // "name", "topic", "description" or "README"
	// Topic is the topic that matched, when it is written differently.
	Topic string `json:"topic,omitempty"`
}

// How strongly each place supports a claim that a repository is about
// something. A name or a topic is chosen by the owner to say just that.
var strength = map[string]float64{"name": 1, "topic": 1, "description": 0.8, "README": 1} // a README mention is scaled by Params.Readme

// evidence finds the strongest place where a repository shows a term.
func evidence(repo *Repo, t term) (Match, float64) {
	if t.anchor {
		return standsIn(repo, t.word)
	}
	_, short, _ := strings.Cut(repo.Name, "/")
	if t.pair {
		return showsPair(repo, short, t)
	}
	forms := append([]string{t.word}, t.aliases...)
	if hasWord(nameWords(short), forms) {
		return Match{Term: t.word, Where: "name"}, strength["name"]
	}
	for _, topic := range repo.Topics {
		if slices.Contains(forms, topic) || hasWord(strings.Split(topic, "-"), forms) {
			m := Match{Term: t.word, Where: "topic"}
			if topic != t.word {
				m.Topic = topic
			}
			return m, strength["topic"]
		}
	}
	if hasWord(tokens(repo.Description), forms) || hasPhrase(repo.Description, forms) {
		return Match{Term: t.word, Where: "description"}, strength["description"]
	}
	if repo.Readme != "" && (hasWord(tokens(repo.Readme), forms) || hasPhrase(repo.Readme, forms)) {
		return Match{Term: t.word, Where: "README"}, strength["README"]
	}
	return Match{}, 0
}

// showsPair wants both words together: as a topic, side by side in running
// text, or both in the name.
func showsPair(repo *Repo, short string, t term) (Match, float64) {
	a, b, _ := strings.Cut(t.word, " ")
	for _, topic := range repo.Topics {
		parts := strings.Split(topic, "-")
		if slices.Contains(t.aliases, topic) || hasWord(parts, []string{a}) && hasWord(parts, []string{b}) {
			return Match{Term: t.word, Where: "topic", Topic: topic}, strength["topic"]
		}
	}
	beside := func(text string) bool {
		list := tokens(strings.ReplaceAll(text, "-", " "))
		for i := 1; i < len(list); i++ {
			if sameWord(list[i-1], a) && sameWord(list[i], b) || sameWord(list[i-1], b) && sameWord(list[i], a) {
				return true
			}
		}
		return slices.ContainsFunc(t.aliases, func(alias string) bool { return slices.Contains(list, alias) })
	}
	name := nameWords(short)
	switch {
	case hasWord(name, []string{a}) && hasWord(name, []string{b}):
		return Match{Term: t.word, Where: "name"}, strength["name"]
	case beside(repo.Description):
		return Match{Term: t.word, Where: "description"}, strength["description"]
	case repo.Readme != "" && beside(repo.Readme):
		return Match{Term: t.word, Where: "README"}, strength["README"]
	}
	return Match{}, 0
}

var insteadOf = []string{"alternative", "replacement", "clone", "drop-in", "compatible", "like", "competitor", "similar to", "inspired by", "instead of"}

// standsIn looks for a repository offering itself in place of a product. One
// that only mentions the product is usually a client or a plugin for it.
func standsIn(repo *Repo, product string) (Match, float64) {
	name := strings.ToLower(product)
	for _, topic := range repo.Topics {
		if topic == slug(name)+"-alternative" || topic == slug(name)+"-clone" || topic == "alternative-to-"+slug(name) {
			return Match{Term: product, Where: "topic", Topic: topic}, 1
		}
	}
	offers := func(text string) bool {
		text = strings.ToLower(text)
		at := strings.Index(text, name)
		if at < 0 {
			return false
		}
		around := text[max(0, at-60):min(len(text), at+len(name)+40)]
		return slices.ContainsFunc(insteadOf, func(word string) bool { return strings.Contains(around, word) })
	}
	switch {
	case offers(repo.Description):
		return Match{Term: product, Where: "description"}, 1
	case offers(repo.Readme):
		return Match{Term: product, Where: "README"}, 0.7
	case strings.Contains(strings.ToLower(repo.Description), name):
		return Match{Term: product, Where: "description"}, 0.3
	}
	return Match{}, 0
}

func hasWord(have, forms []string) bool {
	for _, word := range have {
		for _, part := range append(strings.Split(word, "-"), word) {
			if slices.ContainsFunc(forms, func(form string) bool { return sameWord(part, form) }) {
				return true
			}
		}
	}
	return false
}

// hasPhrase finds a form of several words, "command-line", written with
// spaces in running text.
func hasPhrase(text string, forms []string) bool {
	lower := strings.ToLower(text)
	return slices.ContainsFunc(forms, func(form string) bool {
		return strings.Contains(form, "-") && strings.Contains(lower, strings.ReplaceAll(form, "-", " "))
	})
}

// nameWords splits a repository name at marks and at capitals: SugarDB is
// sugar and db.
func nameWords(name string) []string {
	var out []string
	var word []rune
	flush := func() {
		if len(word) > 0 {
			out = append(out, strings.ToLower(string(word)))
			word = word[:0]
		}
	}
	runes := []rune(name)
	for i, r := range runes {
		if !unicode.IsLetter(r) && !unicode.IsNumber(r) {
			flush()
			continue
		}
		if i > 0 && unicode.IsUpper(r) && unicode.IsLower(runes[i-1]) {
			flush()
		}
		word = append(word, r)
	}
	flush()
	return append(out, strings.ToLower(name))
}

// coverage is the share of the need a repository gives evidence for, with
// rare words counting for more. It also says what was and was not found.
func coverage(repo *Repo, terms []term, readme float64) (share float64, matched []Match, missing []string) {
	var got, all float64
	for _, t := range terms {
		all += t.weight
		match, value := evidence(repo, t)
		if value == 0 {
			if !t.pair { // its words are already reported one by one
				missing = append(missing, t.word)
			}
			continue
		}
		if match.Where == "README" {
			value *= readme
		}
		got += t.weight * value
		if !t.pair {
			matched = append(matched, match)
		}
	}
	if all == 0 {
		return 0, nil, nil
	}
	return got / all, matched, missing
}

// saysOne is how well a repository matches the best of several phrases,
// counting only the words that carry the phrase: "python orm library" is orm.
func saysOne(repo *Repo, phrases []string) float64 {
	var best float64
	for _, phrase := range phrases {
		var found, all float64
		for _, word := range tokens(phrase) {
			if filler[word] || nouns[word] || languages[word] != nil {
				continue
			}
			all++
			_, value := evidence(repo, term{word: word, aliases: aliases[word]})
			found += value
		}
		if all == 0 {
			continue
		}
		share := found / all
		if share < 0.75 {
			share /= 2 // half a phrase is a different subject
		}
		best = max(best, share)
	}
	return best
}

// quality is a repository's standing between 0 and 1. Developers say they
// weigh maturity, documentation, licence and maintenance above popularity
// (Larios-Vargas et al., 2020), so stars are half of it at most. They count
// by order of magnitude: the step from 10 to 100 says as much as the step
// from 1,000 to 10,000, and beyond that nothing is added.
func quality(repo *Repo, now time.Time) float64 {
	stars := min(1, math.Log10(float64(repo.Stars)+1)/4)
	return 0.5*stars + soundness(repo, now)
}

// soundness is the half of quality that does not depend on being known.
func soundness(repo *Repo, now time.Time) float64 {
	fresh := min(1, math.Exp(-now.Sub(repo.Pushed).Hours()/24/365))
	mature := min(1, max(0, now.Sub(repo.Created).Hours()/24/730))
	score := 0.2*fresh + 0.15*mature
	if repo.License != "" {
		score += 0.1
	}
	if len(repo.Description) > 20 {
		score += 0.05
	}
	return score
}

// formOf reads whether a repository calls itself a library or an app.
func formOf(repo *Repo) (library, app bool) {
	for _, word := range append(slices.Clone(repo.Topics), tokens(repo.Description)...) {
		for _, part := range append(strings.Split(word, "-"), word) {
			library = library || libraryWords[part]
			app = app || appWords[part]
		}
	}
	return library, app
}

// asCollection reports a list of links or teaching material rather than
// software. Such repositories contain every word of a subject.
func asCollection(repo *Repo) bool {
	_, name, _ := strings.Cut(strings.ToLower(repo.Name), "/")
	if strings.HasPrefix(name, "awesome") || strings.HasSuffix(name, "awesome") || strings.HasPrefix(name, "learn-") || strings.HasPrefix(name, "learning-") {
		return true
	}
	return slices.ContainsFunc(repo.Topics, func(topic string) bool { return collectionTopics[topic] || lessonTopics[topic] })
}
