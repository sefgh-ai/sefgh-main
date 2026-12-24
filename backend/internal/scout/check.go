package scout

import (
	"fmt"
	"slices"
	"strings"
	"time"
)

// Verdict is one of three, because "GitHub does not say" is neither a pass
// nor a failure, and hiding the difference is how a wrong claim starts.
type Verdict string

const (
	Pass    Verdict = "pass"
	Fail    Verdict = "fail"
	Unknown Verdict = "unknown"
)

// Check is one claim about a repository, tested on what GitHub reported.
type Check struct {
	Name    string  `json:"name"`
	Verdict Verdict `json:"verdict"`
	Detail  string  `json:"detail"`
}

// checks tests what was asked for first, then the two things that make a
// dependency risky when nobody asked: no licence, and no recent work.
func checks(repo *Repo, need Need, now time.Time) []Check {
	var out []Check
	add := func(name string, verdict Verdict, detail string) {
		out = append(out, Check{Name: name, Verdict: verdict, Detail: detail})
	}
	pass := func(ok bool) Verdict {
		if ok {
			return Pass
		}
		return Fail
	}
	if len(need.Languages) > 0 {
		if repo.Language == "" {
			add("language", Unknown, "GitHub shows no main language")
		} else {
			add("language", pass(slices.Contains(need.Languages, repo.Language)), repo.Language)
		}
	}
	if need.MinStars > 0 {
		add("stars", pass(repo.Stars >= need.MinStars), fmt.Sprintf("%d stars", repo.Stars))
	}
	add("licence", licenceVerdict(repo.License, need), cmpOr(repo.License, "no licence GitHub recognises"))
	days := int(now.Sub(repo.Pushed).Hours() / 24)
	switch {
	case repo.Archived:
		add("maintained", Fail, "archived by its owner")
	case days > 730:
		add("maintained", Fail, "last push "+ago(days))
	case days > 365:
		add("maintained", Unknown, "last push "+ago(days))
	default:
		add("maintained", Pass, "last push "+ago(days))
	}
	return out
}

// licenceVerdict: without a request, any recognised licence passes and a
// missing one is unknown, since the file may hold terms GitHub cannot name.
func licenceVerdict(license string, need Need) Verdict {
	if license == "" {
		return Unknown
	}
	if need.NotLicense == "copyleft" && copyleft[license] {
		return Fail
	}
	ok := true
	switch need.License {
	case "":
	case "permissive":
		ok = permissive[license]
	case "copyleft":
		ok = copyleft[license]
	default:
		ok = strings.HasPrefix(strings.ToLower(license), strings.ToLower(need.License))
	}
	if ok {
		return Pass
	}
	return Fail
}

func ago(days int) string {
	switch {
	case days < 1:
		return "today"
	case days == 1:
		return "yesterday"
	case days < 60:
		return fmt.Sprintf("%d days ago", days)
	case days < 730:
		return fmt.Sprintf("%d months ago", days/30)
	default:
		return fmt.Sprintf("%d years ago", days/365)
	}
}

func cmpOr(a, b string) string {
	if a != "" {
		return a
	}
	return b
}
