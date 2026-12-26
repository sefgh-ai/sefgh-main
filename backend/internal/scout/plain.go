package scout

import (
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"
)

// This file writes answers without a model, from the evidence alone. They
// are what people read when every model is busy, so they have to be good
// enough to act on.

// reason says in a few words why a repository is in the list, and what it
// does not mention.
func reason(found Found, need Need) string {
	var parts, shows []string
	standsIn := false
	for _, m := range found.Matched {
		if m.Term == need.Anchor && need.Anchor != "" {
			standsIn = offersItself(found, need.Anchor)
			continue
		}
		where := m.Where
		if m.Topic != "" {
			where = "topic " + m.Topic
		}
		shows = append(shows, m.Term+" ("+where+")")
	}
	switch {
	case need.Anchor == "":
	case standsIn:
		parts = append(parts, "offers itself in place of "+need.Anchor)
	case found.Peer >= 0.3:
		parts = append(parts, "same subject as other alternatives to "+need.Anchor)
	}
	if len(shows) > 0 {
		parts = append(parts, "shows "+list(shows))
	}
	missing := found.Missing
	if need.Anchor != "" && (standsIn || found.Peer >= 0.3) {
		missing = slices.DeleteFunc(slices.Clone(missing), func(word string) bool { return word == need.Anchor })
	}
	if len(missing) > 0 {
		parts = append(parts, "no mention of "+list(missing))
	}
	if len(parts) == 0 {
		return ""
	}
	text := strings.Join(parts, "; ")
	return strings.ToUpper(text[:1]) + text[1:]
}

func offersItself(found Found, anchor string) bool {
	_, value := standsIn(&found.Repo, anchor)
	return value > 0.5
}

// list joins words as people write them: a, b and c.
func list(words []string) string {
	switch n := len(words); n {
	case 0:
		return ""
	case 1:
		return words[0]
	default:
		return strings.Join(words[:n-1], ", ") + " and " + words[n-1]
	}
}

func linkTo(name string) string { return "[" + name + "](/repo/" + name + ")" }

func plainAnswer(result Result) string {
	need := result.Need
	if len(result.Repos) == 0 {
		return fmt.Sprintf("I ran %s on GitHub and found nothing that fits. Try fewer words, or leave out a condition.%s", searches(result), limits(need))
	}
	var b strings.Builder
	switch {
	case !need.hasSubject() && need.Gems:
		b.WriteString("You did not say what it should be about, so these are sound projects that few people know.\n\n")
	case !need.hasSubject():
		b.WriteString("You did not say what it should be about, so these are the best known ones that match.\n\n")
	case result.Weak:
		// weakNote has said that nothing fits.
		fmt.Fprintf(&b, "I compared %d repositories in %s.\n\n", result.Considered, searches(result))
	default:
		fmt.Fprintf(&b, "%s fits best of the %d repositories I compared in %s.\n\n", linkTo(result.Repos[0].Name), result.Considered, searches(result))
	}
	for _, found := range result.Repos[:min(4, len(result.Repos))] {
		b.WriteString(plainLine(found, need))
	}
	b.WriteString("\nEvery fact here was read from GitHub just now. No AI model was available to compare them in more words.")
	return b.String()
}

// weakNote says that nothing fits, before anything is explained, and names the
// words that none of the repositories shown mentions. It is written here and
// not asked of a model, so that it is always said.
func weakNote(result Result) string {
	if !result.Weak || len(result.Repos) == 0 {
		return ""
	}
	var lost []string
	for _, word := range result.Need.Terms {
		if !slices.ContainsFunc(result.Repos, func(f Found) bool { return !slices.Contains(f.Missing, word) }) {
			lost = append(lost, word)
		}
	}
	note := "I found nothing that covers most of what you asked for. These come closest"
	if len(lost) > 0 {
		note += ", but none of them mentions " + strings.Replace(list(lost), " and ", " or ", 1)
	}
	return note + ".\n\n"
}

func searches(result Result) string {
	if len(result.Probes) == 1 {
		return "1 search"
	}
	return fmt.Sprintf("%d searches", len(result.Probes))
}

// plainLine is one repository of an answer written without a model.
func plainLine(found Found, need Need) string {
	var b strings.Builder
	fmt.Fprintf(&b, "- %s: %s", linkTo(found.Name), sentence(cmpOr(shorten(found.Description, 180), "it has no description")))
	if why := reason(found, need); why != "" {
		fmt.Fprintf(&b, " %s", sentence(why))
	}
	for _, check := range found.Checks {
		switch {
		case check.Verdict == Fail:
			fmt.Fprintf(&b, " Watch out: %s.", check.Detail)
		case check.Name == "licence" && check.Verdict == Unknown:
			b.WriteString(" Check its terms first: GitHub recognises no licence.")
		}
	}
	b.WriteString("\n")
	return b.String()
}

// unsaid adds the best repositories a model's text does not mention, when it
// mentions fewer than two.
func unsaid(result Result, cited map[int]bool) string {
	if len(cited) >= 2 {
		return ""
	}
	var b strings.Builder
	for i, found := range result.Repos[:min(3, len(result.Repos))] {
		if !cited[i] {
			b.WriteString(plainLine(found, result.Need))
		}
	}
	if b.Len() == 0 {
		return ""
	}
	return "\n\nWhat GitHub shows about the others at the top:\n\n" + strings.TrimSuffix(b.String(), "\n")
}

// silentOn answers a question a repository says nothing about.
func silentOn(found Found, asked []string) string {
	text := "Nothing in the description, topics or README of " + linkTo(found.Name) + " mentions " + list(asked) + ", so I can't tell from there."
	if found.Homepage != "" && strings.HasPrefix(found.Homepage, "https://") {
		return text + " Its documentation may say more: " + found.Homepage
	}
	return text + " Its issues or documentation may say more."
}

func limits(need Need) string {
	var parts []string
	if len(need.Languages) > 0 {
		parts = append(parts, "written in "+strings.Join(need.Languages, " or "))
	}
	if need.License != "" {
		parts = append(parts, "licence "+need.License)
	}
	if need.MinStars > 0 {
		parts = append(parts, "at least "+compact(need.MinStars)+" stars")
	}
	if len(parts) == 0 {
		return ""
	}
	return " I looked only for repositories " + list(parts) + "."
}

func sentence(s string) string {
	s = strings.TrimRight(strings.TrimSpace(s), ". ")
	if s == "" || strings.HasSuffix(s, "…") {
		return s
	}
	return s + "."
}

// shorten cuts a text after the last sentence that fits, or else after the
// last word, and then says that it was cut.
func shorten(s string, most int) string {
	if len(s) <= most {
		return s
	}
	s = cut(s, most)
	if end := strings.LastIndex(s, ". "); end > most/3 {
		return s[:end+1]
	}
	if end := strings.LastIndex(s, " "); end > 0 {
		s = s[:end]
	}
	return strings.TrimRight(s, " ,;:-") + "…"
}

func plainFacts(repos []Found, kind Kind, asked []string, now time.Time) string {
	if kind == Compare {
		return "The table shows what GitHub says about each. No AI model is available to weigh them for your case."
	}
	repo := repos[0]
	var b strings.Builder
	if lines := linesAbout(repo.Readme, asked); lines != "" {
		fmt.Fprintf(&b, "I can't answer that for certain, but this is what the README of %s says about it:\n\n%s", linkTo(repo.Name), lines)
		return b.String()
	}
	fmt.Fprintf(&b, "%s: %s\n\n", linkTo(repo.Name), sentence(cmpOr(repo.Description, "it has no description")))
	for _, row := range facts(&repo.Repo, now) {
		fmt.Fprintf(&b, "- %s: %s\n", row[0], row[1])
	}
	if lead := excerpt(repo.Readme, nil, 400); lead != "" {
		fmt.Fprintf(&b, "\nIts README begins: \"%s\"\n", strings.ReplaceAll(lead, " / ", " "))
	}
	b.WriteString("\nNo AI model is available to answer the question itself.")
	return b.String()
}

// linesAbout quotes the README lines that mention what was asked.
func linesAbout(readme string, asked []string) string {
	var b strings.Builder
	n := 0
	for _, line := range strings.Split(plainReadme(readme), "\n") {
		if n < 4 && len(line) >= 12 && hasWord(tokens(line), asked) {
			n++
			fmt.Fprintf(&b, "> %s\n>\n", shorten(line, 240))
		}
	}
	return strings.TrimSuffix(b.String(), ">\n")
}

// facts are what GitHub says about a repository, as people compare them.
func facts(repo *Repo, now time.Time) [][2]string {
	day := func(t time.Time) int { return int(now.Sub(t).Hours() / 24) }
	pushed := ago(day(repo.Pushed))
	if repo.Archived {
		pushed += ", archived"
	}
	release := "none published"
	if repo.Release != "" {
		release = repo.Release + ", " + ago(day(repo.ReleasedAt))
	}
	return [][2]string{
		{"Stars", compact(repo.Stars)},
		{"Last push", pushed},
		{"Latest release", release},
		{"Licence", cmpOr(repo.License, "not recognised by GitHub")},
		{"Language", cmpOr(repo.Language, "not stated")},
		{"Started", strconv.Itoa(repo.Created.Year())},
	}
}

func compareTable(repos []Found, now time.Time) string {
	rows := make([][][2]string, len(repos))
	head, rule := "| |", "|---|"
	for i := range repos {
		rows[i] = facts(&repos[i].Repo, now)
		head += " " + linkTo(repos[i].Name) + " |"
		rule += "---|"
	}
	lines := []string{head, rule}
	for r := range rows[0] {
		line := "| " + rows[0][r][0] + " |"
		for i := range repos {
			line += " " + strings.ReplaceAll(rows[i][r][1], "|", "/") + " |"
		}
		lines = append(lines, line)
	}
	return strings.Join(lines, "\n")
}

// compact writes a number in the Indian units the site uses everywhere
// (formatCompactNumber in src/lib/utils/formatters.js): 50231 is 50.2K and
// 123781 is 1.2L. It cuts rather than rounds.
func compact(n int) string {
	for _, unit := range []struct {
		size int
		name string
	}{{1e7, "Cr"}, {1e5, "L"}, {1e3, "K"}} {
		if n >= unit.size {
			tenths := n * 10 / unit.size
			if tenths%10 == 0 {
				return strconv.Itoa(tenths/10) + unit.name
			}
			return strconv.Itoa(tenths/10) + "." + strconv.Itoa(tenths%10) + unit.name
		}
	}
	return strconv.Itoa(n)
}

// narrower offers ways to continue, read from the results: the languages
// they are written in, and limits not yet set. Each is a message that
// Follow understands. Asking would hold the answer back; offering does not.
func narrower(result Result) []string {
	need := result.Need
	if len(result.Repos) < 3 {
		return nil
	}
	var out []string
	if len(need.Languages) == 0 {
		count := map[string]int{}
		var order []string
		for _, found := range result.Repos {
			if found.Language != "" {
				if count[found.Language]++; count[found.Language] == 1 {
					order = append(order, found.Language)
				}
			}
		}
		for _, language := range order {
			if n := count[language]; n >= 2 && n < len(result.Repos) && len(out) < 2 {
				out = append(out, "Only "+language+" projects")
			}
		}
	}
	if need.License == "" && need.NotLicense == "" && slices.ContainsFunc(result.Repos, func(f Found) bool { return copyleft[f.License] }) {
		out = append(out, "Only permissive licences")
	}
	if !need.Maintained && slices.ContainsFunc(result.Repos, func(f Found) bool {
		return slices.ContainsFunc(f.Checks, func(c Check) bool { return c.Name == "maintained" && c.Verdict != Pass })
	}) {
		out = append(out, "Only actively maintained ones")
	}
	if !need.Gems {
		out = append(out, "Show lesser-known ones")
	}
	return out[:min(len(out), 4)]
}
