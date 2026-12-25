package scout

import (
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"
)

// Kind is what a message asks for.
type Kind string

const (
	Find        Kind = "find"        // a repository for a need
	Alternative Kind = "alternative" // something that does the job of a named product
	Compare     Kind = "compare"     // two or more named repositories side by side
	About       Kind = "about"       // a question about one named repository
	Which       Kind = "which"       // about "a repository" without saying which
	Talk        Kind = "talk"        // anything a search cannot answer
)

// Need is a request split into the parts a search can use. Understand fills
// it from rules alone, so finding repositories never waits for a model.
type Need struct {
	Text string `json:"text"`
	Kind Kind   `json:"kind"`
	// Terms are the words the repository must be about, in the order typed.
	Terms []string `json:"terms,omitempty"`
	// Pairs are neighbouring words. Topics often name a subject with two
	// words of which only one carries it: distributed-systems.
	Pairs []string `json:"-"`
	// Form is the kind of software asked for: "library", "app" or "template".
	Form string `json:"form,omitempty"`
	// Anchor is X in "alternative to X".
	Anchor string `json:"anchor,omitempty"`
	// Names are the repositories or projects a comparison or question names.
	Names []string `json:"names,omitempty"`
	// Avoid are words the repository must not be about.
	Avoid []string `json:"avoid,omitempty"`
	// Wishes order the results; they never remove one.
	Wishes []string `json:"wishes,omitempty"`

	Languages  []string `json:"languages,omitempty"`
	License    string   `json:"license,omitempty"` // an SPDX id, "permissive" or "copyleft"
	NotLicense string   `json:"not_license,omitempty"`
	MinStars   int      `json:"min_stars,omitempty"`
	Maintained bool     `json:"maintained,omitempty"`
	// PushedSince is the search page's Updated filter: worked on since then.
	PushedSince time.Time `json:"pushed_since,omitzero"`
	Gems        bool      `json:"gems,omitempty"`  // little-known projects are wanted
	Lists       bool      `json:"lists,omitempty"` // a list or a tutorial is wanted
}

const maxTerms = 6

var (
	repoURL   = regexp.MustCompile(`(?i)(?:https?://)?(?:www\.)?github\.com/([a-z0-9][a-z0-9-]{0,38})/([a-z0-9._-]{1,100})`)
	repoName  = regexp.MustCompile(`(?:^|[\s(])([A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100})(?:$|[\s,.;:?!)])`)
	anchorTo  = regexp.MustCompile(`(?i)\b(?:alternatives?|replacements?|substitutes?|competitors?|equivalents?|clones?)\s+(?:to|for|of)\s+(.+)`)
	anchorOf  = regexp.MustCompile(`(?i)\b(?:instead of|replace|replaces|replacing|similar to|something like|(?:tools?|apps?|projects?|librar(?:y|ies)|repos?) like)\s+(.+)`)
	anchorPre = regexp.MustCompile(`(?i)^(?:an?\s+|the\s+|best\s+|good\s+|open[- ]source\s+|free\s+|self[- ]hosted\s+)*([\w.+#-]+(?:\s+[\w.+#-]+)?)\s+(?:alternatives?|replacements?|clones?)\b`)
	// An anchor ends where the sentence goes on about something else.
	anchorEnd = regexp.MustCompile(`(?i)\s+(?:that|which|for|in|with|without|written|but|and|or|who|when|where|using|on|to|as|because|so|is|are|has|have|can)\b|[,;:.?!()]|\s[-–—]\s`)
	versus    = regexp.MustCompile(`(?i)\s+(?:vs\.?|versus)\s+`)
	comparing = regexp.MustCompile(`(?i)\b(?:compare|comparison (?:of|between)|differences? between|choose between|choosing between)\s+(.+)`)
	starFloor = regexp.MustCompile(`(?i)(?:at least|more than|over|above|minimum(?: of)?|>=?)\s*([\d,.]+)\s*(k)?\s*\+?\s*(?:github\s+)?stars?|([\d,.]+)\s*(k)?\s*\+\s*(?:github\s+)?stars?`)
	negation  = regexp.MustCompile(`(?i)\b(?:no|not|without|except|excluding|avoid|avoiding|but not|other than|non)[\s-]+(?:a\s+|an\s+|any\s+|use\s+|using\s+|need(?:ing)?\s+|require\s+|requiring\s+)?([\w.+#-]+)`)
	notGPL    = regexp.MustCompile(`(?i)\b(?:no|not|non|without|avoid|except)[\s-]+(?:a\s+|any\s+)?(?:a?gpl|copyleft)`)
	// A message that opens like this goes on from the one before it.
	continues = regexp.MustCompile(`(?i)^\s*(?:only|just|in|now|and|but|also|make|show|same|with|without|instead|what about|how about|any)\b`)
	askTalk   = regexp.MustCompile(`(?i)^\s*(?:hi|hello|hey|thanks|thank you|ok|okay|yes|no|cool|great|what is|what's|what are|what does|how do|how does|how can|how to|why|when|who|explain|write|fix|debug|translate|summari[sz]e|tell me|can you explain|define)\b`)
	askWhich  = regexp.MustCompile(`(?i)^\s*(?:please\s+)?(?:explain|describe|summari[sz]e|analy[sz]e|review|walk me through|tell me about|help me understand)\b.*\b(?:repo|repository|project|codebase)\b`)
	askRepos  = regexp.MustCompile(`(?i)\b(?:repos?|repositor(?:y|ies)|librar(?:y|ies)|packages?|frameworks?|tools?|projects?|alternatives?|apps?|open[- ]source|starter|template|boilerplate|sdk|plugin|github|find|recommend|suggest|self[- ]hosted|looking for|i need|i want)\b`)
)

var licenceNames = []struct {
	pattern *regexp.Regexp
	id      string
}{
	{regexp.MustCompile(`(?i)\bagpl\b`), "AGPL-3.0"},
	{regexp.MustCompile(`(?i)\blgpl\b`), "LGPL-3.0"},
	{regexp.MustCompile(`(?i)\bgpl(?:v?3)?\b`), "GPL-3.0"},
	{regexp.MustCompile(`\bMIT\b|(?i:\bmit[- ]licen[cs]ed?\b)`), "MIT"},
	{regexp.MustCompile(`(?i)\bapache[- ](?:2(?:\.0)?|licen[cs]ed?)\b`), "Apache-2.0"},
	{regexp.MustCompile(`(?i)\bbsd[- ]licen[cs]ed?\b`), "BSD-3-Clause"},
	{regexp.MustCompile(`(?i)\bpermissive(?:ly)?\b|\bcommercial(?:ly)? (?:use|friendly|usable)\b`), "permissive"},
	{regexp.MustCompile(`(?i)\bcopyleft\b`), "copyleft"},
}

// Understand reads one message by rules. It never fails: a message it cannot
// use as a search is Talk.
func Understand(text string) Need {
	text = strings.Join(strings.Fields(text), " ")
	need := Need{Text: text, Kind: Find}
	if text == "" {
		need.Kind = Talk
		return need
	}

	rest := text
	need.Names = namedRepositories(rest)
	if len(need.Names) >= 2 {
		need.Kind = Compare
		return need
	}
	if len(need.Names) == 1 && !anchorTo.MatchString(rest) && !anchorOf.MatchString(rest) {
		need.Kind = About
		return need
	}
	if names := comparedNames(rest); len(names) >= 2 {
		need.Kind, need.Names = Compare, names
		return need
	}

	if askWhich.MatchString(text) && len(tokens(text)) <= 12 {
		need.Kind = Which
		return need
	}

	rest = need.takeConstraints(rest)
	rest = need.takeAnchor(rest)
	rest = need.takeLanguage(rest)
	need.takeTerms(rest)

	switch {
	case need.Anchor != "":
		need.Kind = Alternative
	case len(need.Terms) == 0 && !need.constrained():
		need.Kind = Talk
	case askTalk.MatchString(text) && !askRepos.MatchString(text):
		need.Kind = Talk
	}
	return need
}

// Follow applies a short follow-up ("in Rust instead", "only MIT") to the
// need before it. A message that brings its own subject stands alone.
func (previous Need) Follow(now Need) Need {
	if previous.Kind != Find && previous.Kind != Alternative {
		return now
	}
	if now.Kind == Compare || now.Kind == About || now.Anchor != "" || len(now.Terms) > 0 || !now.constrained() {
		return now
	}
	merged := previous
	merged.Text = previous.Text + " (" + now.Text + ")"
	if len(now.Languages) > 0 {
		merged.Languages = now.Languages
	}
	if now.License != "" {
		merged.License = now.License
	}
	if now.NotLicense != "" {
		merged.NotLicense = now.NotLicense
	}
	if now.MinStars > 0 {
		merged.MinStars = now.MinStars
	}
	merged.Maintained = merged.Maintained || now.Maintained
	merged.Gems = merged.Gems || now.Gems
	merged.Avoid = append(slices.Clone(previous.Avoid), now.Avoid...)
	merged.Wishes = append(slices.Clone(previous.Wishes), now.Wishes...)
	return merged
}

func (n Need) constrained() bool { return len(n.Languages) > 0 || n.constrainedBeyondLanguage() }

// hasSubject reports whether the need says what a repository should be about,
// and not only which language or licence it should have.
func (n Need) hasSubject() bool { return len(n.Terms) > 0 || n.Anchor != "" }

func (n Need) constrainedBeyondLanguage() bool {
	return n.License != "" || n.NotLicense != "" || n.MinStars > 0 || n.Maintained || !n.PushedSince.IsZero() || n.Gems || len(n.Avoid) > 0 || len(n.Wishes) > 0
}

// namedRepositories are the owner/name pairs written in the text, as links
// or bare. "and/or" and "ci/cd" look the same, so a bare pair counts only
// when neither side is an everyday word.
func namedRepositories(text string) []string {
	var names []string
	add := func(name string) {
		name = strings.TrimSuffix(strings.TrimRight(name, ".,;:!?"), ".git")
		if !slices.ContainsFunc(names, func(n string) bool { return strings.EqualFold(n, name) }) {
			names = append(names, name)
		}
	}
	for _, m := range repoURL.FindAllStringSubmatch(text, -1) {
		add(m[1] + "/" + m[2])
	}
	for _, m := range repoName.FindAllStringSubmatch(repoURL.ReplaceAllString(text, " "), -1) {
		pair := strings.TrimRight(m[1], ".,;:!?")
		owner, name, _ := strings.Cut(pair, "/")
		if everyday(owner) || everyday(name) {
			continue
		}
		add(pair)
	}
	return names
}

// everyday reports half of an ordinary pair such as and/or, client/server,
// iOS/Android or TCP/IP, which is not half of owner/name.
func everyday(word string) bool {
	lower := strings.ToLower(word)
	return len(word) < 3 || filler[lower] || nouns[lower] || weak[lower] || languages[lower] != nil || slashWords[lower] ||
		isNumber(word) || len(word) <= 5 && word == strings.ToUpper(word)
}

// comparedNames reads "A vs B" and "compare A, B and C".
func comparedNames(text string) []string {
	var parts []string
	if m := comparing.FindStringSubmatch(text); m != nil {
		parts = regexp.MustCompile(`(?i)\s*,\s*(?:and\s+)?|\s+(?:and|with|to|or|vs\.?|versus)\s+`).Split(m[1], -1)
	} else if versus.MatchString(text) {
		parts = versus.Split(text, -1)
	}
	var names []string
	for _, part := range parts {
		part = strings.TrimSpace(anchorEnd.Split(strings.Trim(part, " ?.!,"), 2)[0])
		// Only the words beside "vs" are the names: "is zod vs yup" is zod.
		fields := strings.Fields(part)
		for len(fields) > 0 && filler[strings.ToLower(fields[0])] {
			fields = fields[1:]
		}
		// Two everyday words ("two state-management libraries") are a need.
		if len(fields) == 0 || len(fields) > 2 || nouns[strings.ToLower(fields[len(fields)-1])] {
			continue
		}
		names = append(names, strings.Join(fields, " "))
	}
	return names
}

// takeConstraints reads what can be checked on a repository's own facts and
// returns the text without it.
func (n *Need) takeConstraints(text string) string {
	if m := starFloor.FindStringSubmatch(text); m != nil {
		number, thousands := m[1], m[2]
		if number == "" {
			number, thousands = m[3], m[4]
		}
		if value, err := strconv.ParseFloat(strings.ReplaceAll(number, ",", ""), 64); err == nil {
			if thousands != "" {
				value *= 1000
			}
			n.MinStars = int(min(value, 1e6))
		}
		text = strings.Replace(text, m[0], " ", 1)
	}
	if m := notGPL.FindString(text); m != "" {
		n.NotLicense = "copyleft"
		text = strings.Replace(text, m, " ", 1)
	}
	for _, licence := range licenceNames {
		if m := licence.pattern.FindString(text); m != "" {
			n.License = licence.id
			text = strings.Replace(text, m, " ", 1)
			break
		}
	}
	text = regexp.MustCompile(`(?i)\blicen[cs]ed?s?\b`).ReplaceAllString(text, " ")
	for _, m := range negation.FindAllStringSubmatch(text, -1) {
		word := strings.ToLower(strings.Trim(m[1], ".-"))
		if len(word) < 2 || filler[word] || nouns[word] || wishes[word] {
			continue
		}
		n.Avoid = append(n.Avoid, word)
		text = strings.Replace(text, m[0], " ", 1)
	}
	if regexp.MustCompile(`(?i)\b(?:actively |well[- ])?maintained\b|\bstill (?:active|alive|maintained)\b|\bactive(?:ly)? develop|\bup[- ]to[- ]date\b`).MatchString(text) {
		n.Maintained = true
	}
	if regexp.MustCompile(`(?i)\bhidden gems?\b|\bunderrated\b|\blesser[- ]known\b|\bnot (?:so )?popular\b`).MatchString(text) {
		n.Gems = true
	}
	if regexp.MustCompile(`(?i)\bawesome[- ]lists?\b|\bcurated lists?\b|\btutorials?\b|\bcourses?\b|\blearn(?:ing)? (?:resources|path)\b`).MatchString(text) {
		n.Lists = true
	}
	return text
}

func (n *Need) takeAnchor(text string) string {
	for _, pattern := range []*regexp.Regexp{anchorTo, anchorOf} {
		m := pattern.FindStringSubmatchIndex(text)
		if m == nil {
			continue
		}
		after := text[m[2]:m[3]]
		name := strings.TrimSpace(anchorEnd.Split(after, 2)[0])
		name = strings.TrimPrefix(strings.TrimPrefix(name, "the "), "a ")
		if fields := strings.Fields(name); len(fields) > 3 {
			name = strings.Join(fields[:3], " ")
		}
		if name == "" || filler[strings.ToLower(name)] {
			continue
		}
		n.Anchor = name
		return text[:m[0]] + " " + strings.Replace(after, name, " ", 1)
	}
	if m := anchorPre.FindStringSubmatchIndex(text); m != nil {
		name := text[m[2]:m[3]]
		if lower := strings.ToLower(name); !filler[lower] && !nouns[lower] && !wishes[lower] {
			n.Anchor = name
			return text[m[1]:]
		}
	}
	return text
}

// languageCue is what beside "go" or "c" makes it a programming language.
var languageCue = regexp.MustCompile(`(?i)(?:\b(?:in|using|pure|written in|for|with)\s+(go|c|r|dart|julia|nim|crystal|bash|shell)\b)|(?:\b(go|c|r|dart|julia|nim|crystal|bash|shell)\s+(?:librar|packag|framework|module|tool|app|cli|sdk|project|program|code|repo|client|server|binding|implementation|backend|script|developer|web|api|orm|template|starter|boilerplate|package))`)

func (n *Need) takeLanguage(text string) string {
	drop := map[string]bool{}
	add := func(word string) {
		drop[word] = true
		for _, name := range languages[word] {
			if !slices.Contains(n.Languages, name) {
				n.Languages = append(n.Languages, name)
			}
		}
	}
	for _, m := range languageCue.FindAllStringSubmatchIndex(text, -1) {
		from, to := max(m[2], m[4]), max(m[3], m[5]) // one of the two is -1
		if to < len(text) && strings.ContainsRune("+#", rune(text[to])) {
			continue // C++ and C# are not C
		}
		add(strings.ToLower(text[from:to]))
	}
	for _, token := range tokens(text) {
		if languages[token] != nil && !ambiguousLanguages[token] {
			add(token)
		}
	}
	if len(drop) == 0 {
		return text
	}
	kept := []string{}
	for _, field := range strings.Fields(text) {
		if !drop[strings.Trim(strings.ToLower(field), ".,;:?!()\"'")] {
			kept = append(kept, field)
		}
	}
	return strings.Join(kept, " ")
}

func (n *Need) takeTerms(text string) {
	all := joinPhrases(tokens(text))
	for i, token := range all {
		for _, ending := range endings {
			all[i] = strings.TrimSuffix(all[i], ending)
		}
		if n.Form == "" {
			n.Form = forms[token]
		}
		if wishes[token] && !slices.Contains(n.Wishes, token) {
			n.Wishes = append(n.Wishes, token)
		}
	}
	useless := func(token string) bool {
		return filler[token] || wishes[token] || isNumber(token) || len(token) < 2 && token != "c"
	}
	seen := map[string]bool{}
	take := func(skip func(string) bool) {
		for _, token := range all {
			if key := stem(token); !useless(token) && !skip(token) && !seen[key] && len(n.Terms) < maxTerms {
				seen[key] = true
				n.Terms = append(n.Terms, token)
			}
		}
	}
	take(func(token string) bool { return weak[token] || nouns[token] })
	if len(n.Terms) == 0 && n.Anchor == "" {
		// "A tool that generates code": the verb and noun are the subject.
		take(func(token string) bool { return !weak[token] && token != "code" })
		if len(n.Terms) == 1 && nouns[n.Terms[0]] {
			n.Terms = nil // "code" alone, or nothing but "a library"
		}
	}
	if len(n.Terms) == 0 && n.Anchor == "" && !n.Gems && !n.Maintained {
		// "Something to make my app more secure": the wish is the subject.
		for _, wish := range n.Wishes {
			if !vagueWishes[wish] {
				n.Terms = append(n.Terms, wish)
			}
		}
	}
	if len(n.Terms) == 0 && n.Anchor == "" && !n.constrainedBeyondLanguage() && !continues.MatchString(n.Text) {
		// "rust utilities" asks for nothing narrower than that. The plain
		// words are a better search than none.
		for _, token := range all {
			if nouns[token] && !anyRepository[token] && !slices.Contains(n.Terms, token) && len(n.Terms) < 2 {
				n.Terms = append(n.Terms, token)
			}
		}
	}
	for i := 1; i < len(all) && len(n.Pairs) < 8; i++ {
		if a, b := all[i-1], all[i]; !useless(a) && !useless(b) && (seen[stem(a)] || seen[stem(b)]) {
			n.Pairs = append(n.Pairs, a+" "+b)
		}
	}
}

// joinPhrases makes one word of the words of a known phrase: user interfaces
// is user-interface.
func joinPhrases(all []string) []string {
	var out []string
	for i := 0; i < len(all); {
		size := 1
		for n := min(3, len(all)-i); n > 1; n-- {
			if phrase := strings.TrimSuffix(strings.Join(all[i:i+n], " "), "s"); phrases[phrase] {
				out, size = append(out, strings.ReplaceAll(phrase, " ", "-")), n
				break
			}
		}
		if size == 1 {
			out = append(out, all[i])
		}
		i += size
	}
	return out
}

// tokens are the lower-cased words of a text. Marks inside a word stay when
// they are part of a name: next.js, c++, c#, key-value.
func tokens(text string) []string {
	fields := strings.FieldsFunc(strings.ToLower(text), func(r rune) bool {
		return !(unicode.IsLetter(r) || unicode.IsNumber(r) || r == '+' || r == '#' || r == '.' || r == '-' || r == '_' || r == '\'')
	})
	out := fields[:0]
	for _, field := range fields {
		if field = strings.Trim(field, ".-_'"); field != "" {
			out = append(out, field)
		}
	}
	return out
}

func isNumber(s string) bool {
	return strings.IndexFunc(s, func(r rune) bool { return !unicode.IsNumber(r) && r != '.' }) < 0
}

var stemEndings = []string{
	"izations", "ization", "izing", "izers", "izer", "ized", "izes", "ize", "ations", "ation", "ating", "ators", "ator", "ated", "ates", "ate",
	"ings", "ing", "ers", "er", "ors", "or", "ies", "ied", "ions", "ion", "es", "ed", "s", "e", "y",
}

// stem cuts common English endings so that parser, parsing and parse count
// as one word. It only compares words with each other and is never shown.
func stem(word string) string {
	for range 2 { // monitoring, monitor
		cut := false
		for _, ending := range stemEndings {
			root := strings.TrimSuffix(word, ending)
			if root == word || len(root) < 3 || ending == "s" && strings.HasSuffix(root, "s") {
				continue
			}
			if n := len(root); n > 3 && root[n-1] == root[n-2] && !strings.ContainsRune("lsz", rune(root[n-1])) {
				root = root[:n-1] // logging, log
			}
			word, cut = root, true
			break
		}
		if !cut {
			break
		}
	}
	return word
}

// subjectForms are the ways a word is written when it names a subject:
// itself, its plural or singular, and for a verb its noun, since people tag
// repositories "visualization", not "visualizing".
func subjectForms(word string) []string {
	forms := []string{word}
	if strings.HasSuffix(word, "s") && !strings.HasSuffix(word, "ss") {
		forms = append(forms, strings.TrimSuffix(word, "s"))
	} else {
		forms = append(forms, word+"s")
	}
	if root, ok := strings.CutSuffix(word, "izing"); ok {
		forms = append(forms, root+"ization")
	} else if root, ok := strings.CutSuffix(word, "ing"); ok && len(root) > 2 {
		forms = append(forms, root+"ion")
	}
	return forms
}

// sameWord reports whether two words are forms of one. Short forms such as
// config for configuration are in the aliases: a common beginning is not
// enough, or form would be format and class would be classic.
func sameWord(a, b string) bool {
	if a == b {
		return true
	}
	// Some words share a root and nothing else.
	if x, y := falseFriends[a], falseFriends[b]; x != "" && y != "" && x != y {
		return false
	}
	return stem(a) == stem(b)
}
