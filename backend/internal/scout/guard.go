package scout

import (
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
)

// guard passes a model's text on one sentence at a time, and only sentences
// that hold up against what GitHub said. A sentence is dropped when it
//
//   - points at a repository that is not in the list,
//   - names one as owner/name, or gives a link, from outside the list,
//   - states stars, forks or downloads, which are shown as facts beside it,
//   - contains a number that none of the listed repositories mention, or
//   - quotes words that are not in the source. A quote that is close, with
//     most of its words in one line of the source, stays as plain words.
//
// It cannot judge every claim. It makes the kinds of invention that matter
// most for choosing a dependency impossible rather than unlikely.
type guard struct {
	repos   []Found
	sources []string // what each repository says, normalised, one line per line
	// Quoted counts the sentences whose quotation held up, and Cited the
	// repositories mentioned. A question's answer needs the first, a
	// comparison the second.
	Quoted int
	Cited  map[int]bool
	// About, for a question, are the words it is about. A quotation has to
	// contain one of them: a true sentence about something else is no answer.
	About   []string
	emit    func(string)
	line    strings.Builder
	inList  bool     // the last line passed on was a list item
	Dropped []string // why sentences were dropped, for tests and the log
}

var (
	marker     = regexp.MustCompile(`\[(\d{1,2})\]`)
	anyLink    = regexp.MustCompile(`(?i)https?://|www\.|\]\(`)
	popularity = regexp.MustCompile(`(?i)\d[\d,.]*\s*[km]?\+?\s*(?:github\s+)?(?:stars?|forks?|★|⭐|downloads?|contributors?)\b|★|⭐`)
	number     = regexp.MustCompile(`\d[\d.,]*\d`)
	quoted     = regexp.MustCompile(`["“]([^"“”]{3,200})["”]`)
	bullet     = regexp.MustCompile(`^(\s*(?:[-*•]|\d+[.)])\s+)(.*)$`)
)

func newGuard(repos []Found, emit func(string)) *guard {
	g := &guard{repos: repos, emit: emit, Cited: map[int]bool{}}
	for i := range repos {
		g.sources = append(g.sources, normal(sourceText(&repos[i].Repo)))
	}
	return g
}

// sourceText is everything a sentence about a repository may draw on.
func sourceText(repo *Repo) string {
	return strings.Join([]string{repo.Name, repo.Description, strings.Join(repo.Topics, " "), repo.Language, repo.License, repo.Release, plainReadme(repo.Readme)}, "\n")
}

// normal removes the differences a quotation is allowed to have.
func normal(text string) string {
	text = strings.NewReplacer("’", "'", "‘", "'", "“", `"`, "”", `"`, "–", "-", "—", "-", "*", "", "_", "", "`", "").Replace(strings.ToLower(text))
	lines := strings.Split(text, "\n")
	for i, line := range lines {
		lines[i] = strings.Join(strings.Fields(line), " ")
	}
	return strings.Join(lines, "\n")
}

// Write takes text as it arrives and passes on complete lines.
func (g *guard) Write(text string) {
	for {
		before, after, found := strings.Cut(text, "\n")
		g.line.WriteString(before)
		if !found {
			return
		}
		g.flush(true)
		text = after
	}
}

// Close handles what is left after the last line break.
func (g *guard) Close() { g.flush(false) }

func (g *guard) flush(newline bool) {
	line := g.line.String()
	g.line.Reset()
	end := ""
	if newline {
		end = "\n"
	}
	if strings.TrimSpace(line) == "" {
		if end != "" {
			g.inList = false
			g.emit(end)
		}
		return
	}
	lead := ""
	if m := bullet.FindStringSubmatch(line); m != nil {
		lead, line = m[1], m[2]
	}
	var kept []string
	for _, sentence := range sentences(line) {
		sentence, why := g.check(sentence)
		if why != "" {
			g.Dropped = append(g.Dropped, why+": "+sentence)
			continue
		}
		kept = append(kept, g.link(sentence))
	}
	if len(kept) == 0 {
		return
	}
	if g.inList && lead == "" {
		// Without a blank line, Markdown would read this as part of the
		// item above. The model's own blank line may have been dropped.
		g.emit("\n")
	}
	g.inList = lead != ""
	g.emit(lead + strings.Join(kept, " ") + end)
}

// check says why a sentence may not pass, or returns it as it may.
func (g *guard) check(sentence string) (passed, why string) {
	var cited []int
	for _, m := range marker.FindAllStringSubmatch(sentence, -1) {
		n, _ := strconv.Atoi(m[1])
		if n < 1 || n > len(g.repos) {
			return sentence, "unknown repository"
		}
		cited = append(cited, n-1)
	}
	if anyLink.MatchString(sentence) {
		return sentence, "link"
	}
	for _, name := range namedRepositories(sentence) {
		if !slices.ContainsFunc(g.repos, func(f Found) bool { return strings.EqualFold(f.Name, name) }) {
			return sentence, "repository not in the results"
		}
	}
	if popularity.MatchString(sentence) {
		return sentence, "popularity figure"
	}
	sources := g.sources
	if len(cited) > 0 {
		sources = nil
		for _, i := range cited {
			sources = append(sources, g.sources[i])
		}
	}
	said := func(text string) bool {
		return slices.ContainsFunc(sources, func(source string) bool { return strings.Contains(source, text) })
	}
	plain := marker.ReplaceAllString(sentence, "")
	for _, n := range number.FindAllString(plain, -1) {
		if !said(strings.TrimRight(n, ".,")) {
			return sentence, "number not in the source"
		}
	}
	quotes := 0
	for _, m := range quoted.FindAllStringSubmatch(plain, -1) {
		quote := strings.Trim(normal(m[1]), " .,;:…")
		if len(strings.Fields(quote)) < 2 {
			continue
		}
		if len(g.About) > 0 && !hasWord(tokens(quote), g.About) {
			return sentence, "quote about something else"
		}
		switch {
		case said(quote):
		case slices.ContainsFunc(sources, func(source string) bool { return nearly(quote, source) }):
			sentence = strings.Replace(sentence, m[0], m[1], 1)
		default:
			return sentence, "quote not in the source"
		}
		quotes++
	}
	if quotes > 0 {
		g.Quoted++
	}
	for _, i := range cited {
		g.Cited[i] = true
	}
	return sentence, ""
}

// nearly reports a quote most of whose words stand in one line of the source.
func nearly(quote, source string) bool {
	words := slices.DeleteFunc(tokens(quote), func(word string) bool { return len(word) < 3 })
	if len(words) < 2 {
		return false
	}
	for _, line := range strings.Split(source, "\n") {
		there := tokens(line)
		found := 0
		for _, word := range words {
			if slices.ContainsFunc(there, func(t string) bool { return sameWord(t, word) }) {
				found++
			}
		}
		if 5*found >= 4*len(words) {
			return true
		}
	}
	return false
}

// link turns [2] into a link to the second repository. A name the model
// wrote beside the number becomes the link's text instead of standing twice.
func (g *guard) link(sentence string) string {
	for _, m := range slices.Backward(marker.FindAllStringSubmatchIndex(sentence, -1)) {
		n, _ := strconv.Atoi(sentence[m[2]:m[3]])
		name := g.repos[n-1].Name
		_, short, _ := strings.Cut(name, "/")
		before, text := sentence[:m[0]], name
		trimmed := strings.TrimRight(before, " *_(")
		for _, form := range []string{name, short} {
			if start := len(trimmed) - len(form); start >= 0 && strings.EqualFold(trimmed[start:], form) && (start == 0 || !unicode.IsLetter(rune(trimmed[start-1])) && trimmed[start-1] != '/') {
				text = trimmed[start:]
				before = strings.TrimRight(trimmed[:start], "*_")
				break
			}
		}
		after := sentence[m[1]:]
		if text != name {
			after = strings.TrimLeft(after, "*_)")
		} else {
			// "[2] SugarDB: ..." is the same doubling the other way round.
			rest := strings.TrimLeft(after, " *_:(")
			for _, form := range []string{name, short} {
				if len(rest) >= len(form) && strings.EqualFold(rest[:len(form)], form) && (len(rest) == len(form) || !wordByte(rest[len(form)])) {
					after = strings.TrimLeft(rest[len(form):], "*_)")
					break
				}
			}
		}
		sentence = before + "[" + text + "](/repo/" + name + ")" + after
	}
	return sentence
}

func wordByte(b byte) bool {
	return b == '-' || b == '/' || b >= '0' && b <= '9' || b >= 'a' && b <= 'z' || b >= 'A' && b <= 'Z'
}

// sentences splits a line after . ! or ? followed by a space and something
// that starts a sentence. "e.g. x" and "v1.2" stay whole.
func sentences(line string) []string {
	var out []string
	runes := []rune(strings.TrimSpace(line))
	start := 0
	for i := 1; i+1 < len(runes); i++ {
		if !strings.ContainsRune(".!?", runes[i-1]) && !(strings.ContainsRune(`"”)*`, runes[i-1]) && i > 1 && strings.ContainsRune(".!?", runes[i-2])) {
			continue
		}
		if next := runes[i+1]; runes[i] == ' ' && (unicode.IsUpper(next) || strings.ContainsRune(`["“*`, next)) {
			out = append(out, string(runes[start:i]))
			start = i + 1
		}
	}
	return append(out, string(runes[start:]))
}

var (
	readmeCode   = regexp.MustCompile("(?s)```.*?(?:```|$)")
	readmeImage  = regexp.MustCompile(`!\[[^\]]*\]\([^)]*\)|!\[[^\]]*\]\[[^\]]*\]`)
	readmeLink   = regexp.MustCompile(`\[([^\]]*)\]\([^)]*\)|\[([^\]]*)\]\[[^\]]*\]`)
	readmeTag    = regexp.MustCompile(`(?s)<!--.*?-->|<[^>]{1,400}>`)
	readmeMarks  = regexp.MustCompile("[#>*_`|~]+")
	readmeSpaces = regexp.MustCompile(`[ \t\r]+`)
)

// plainReadme is a README's running text: no code, pictures, badges, tags or
// link addresses. It is read by people and models, never run or rendered.
func plainReadme(readme string) string {
	text := readmeCode.ReplaceAllString(readme, "\n")
	text = readmeImage.ReplaceAllString(text, " ")
	text = readmeImage.ReplaceAllString(text, " ") // a picture inside a link
	text = readmeLink.ReplaceAllString(text, "$1$2")
	text = readmeTag.ReplaceAllString(text, " ")
	text = readmeMarks.ReplaceAllString(text, " ")
	var lines []string
	for _, line := range strings.Split(text, "\n") {
		if line = strings.TrimSpace(readmeSpaces.ReplaceAllString(line, " ")); len(line) > 2 {
			lines = append(lines, line)
		}
	}
	return strings.Join(lines, "\n")
}

// excerpt picks the parts of a README worth reading for a need: how it
// begins, then the lines that mention what was asked for.
func excerpt(readme string, about []string, most int) string {
	lines := strings.Split(plainReadme(readme), "\n")
	var out []string
	size := 0
	taken := map[int]bool{}
	take := func(i int) {
		if !taken[i] && size < most {
			taken[i] = true
			line := cut(lines[i], 300)
			out = append(out, line)
			size += len(line)
		}
	}
	for i, line := range lines {
		if len(line) >= 40 {
			take(i)
		}
		if len(out) == 3 || size > most/2 {
			break
		}
	}
	for i, line := range lines {
		if len(line) >= 12 && hasWord(tokens(line), about) {
			take(i)
		}
	}
	return strings.Join(out, " / ")
}
