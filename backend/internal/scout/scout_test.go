package scout

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"
)

// photos is a corner of GitHub with the traps the real one has: demos that
// use every word, client apps, copies by one owner, an archived favourite.
func photos() *fakeGitHub {
	immich := repo("immich-app/immich", "High performance self-hosted photo and video management solution.", 123000, "TypeScript", "photos", "photo-gallery", "self-hosted", "backup-tool", "google-photos-alternative")
	immich.Readme += "\nFeatures\n- Facial recognition and clustering, also called face recognition\n"
	immich.License = "AGPL-3.0"
	old := repo("oldfav/photobox", "The photo backup everyone used", 40000, "PHP", "photo-gallery", "photos", "backup")
	old.Archived = true
	stale := repo("sleepy/photo-vault", "Photo backup server", 900, "Go", "photo-gallery", "photos")
	stale.Pushed = daysAgo(1200)
	unlicensed := repo("quick/photo-sync", "Photo backup and sync app", 700, "Go", "photo-gallery")
	unlicensed.License = ""
	f := &fakeGitHub{repos: []Repo{
		immich, old, stale, unlicensed,
		repo("photoprism/photoprism", "AI-powered photos app for the decentralized web", 40000, "Go", "photos", "photo-gallery", "self-hosted", "face-recognition"),
		repo("student/photo-backup-face-recognition-demo", "photo backup face recognition", 0, "Python"),
		repo("someone/awesome-photo-tools", "A curated list of photo backup tools", 9000, "", "awesome-list", "photos"),
		repo("nut/ups-backup", "Backup power monitoring", 3000, "C", "backup", "ups"),
	}}
	for i := range 6 {
		f.repos = append(f.repos, repo(fmt.Sprintf("vendor/photo-backup-sdk-%d", i), "Photo backup SDK for VendorCloud", 60, "Go", "vendorcloud", "photo-gallery"))
	}
	return f
}

func engine(f Index) *Engine { return &Engine{Index: f, Now: func() time.Time { return today }} }

func names(result Result) []string {
	var out []string
	for _, found := range result.Repos {
		out = append(out, found.Name)
	}
	return out
}

func find(t *testing.T, e *Engine, text string) Result {
	t.Helper()
	result, err := e.Find(context.Background(), Understand(text), nil)
	if err != nil {
		t.Fatal(err)
	}
	return result
}

func TestFindPrefersWhatFitsAndIsUsed(t *testing.T) {
	result := find(t, engine(photos()), "self-hosted photo backup with face recognition")
	got := names(result)
	if len(got) == 0 || got[0] != "immich-app/immich" {
		t.Fatalf("first should be immich: %v", got)
	}
	if slices.Contains(got, "oldfav/photobox") {
		t.Errorf("an archived repository was suggested: %v", got)
	}
	if at := slices.Index(got, "student/photo-backup-face-recognition-demo"); at == 0 || at == 1 {
		t.Errorf("a demo nobody uses came %d: %v", at, got)
	}
	if at := slices.Index(got, "someone/awesome-photo-tools"); at >= 0 && at < 3 {
		t.Errorf("a list of links came %d: %v", at, got)
	}
	vendor := 0
	for _, name := range got {
		if strings.HasPrefix(name, "vendor/") {
			vendor++
		}
	}
	if vendor > 2 {
		t.Errorf("one owner fills %d places: %v", vendor, got)
	}
	if result.Weak || len(result.Probes) < 4 || result.Considered < 5 {
		t.Errorf("weak %t, %d probes, %d considered", result.Weak, len(result.Probes), result.Considered)
	}
	first := result.Repos[0]
	if len(first.Missing) != 0 {
		t.Errorf("its README mentions face recognition, yet missing is %v", first.Missing)
	}
}

func TestChecksHaveThreeAnswers(t *testing.T) {
	result := find(t, engine(photos()), "photo backup in Go")
	verdicts := map[string]string{}
	for _, found := range result.Repos {
		for _, check := range found.Checks {
			verdicts[found.Name+" "+check.Name] = string(check.Verdict)
		}
	}
	for claim, want := range map[string]string{
		"sleepy/photo-vault maintained": "fail", "sleepy/photo-vault licence": "pass",
		"quick/photo-sync licence": "unknown", "quick/photo-sync maintained": "pass", "quick/photo-sync language": "pass",
	} {
		if verdicts[claim] != want {
			t.Errorf("%s: got %q, want %q", claim, verdicts[claim], want)
		}
	}
	for _, found := range result.Repos {
		if found.Language != "Go" {
			t.Errorf("%s is written in %s", found.Name, found.Language)
		}
	}
}

// "actor-based programs" names no topic. Its first results do.
func TestLearnsTheTopicsOwnersUse(t *testing.T) {
	f := &fakeGitHub{repos: []Repo{
		repo("ergo/ergo", "Actor framework for Go", 4000, "Go", "actor-model", "erlang"),
		repo("goakt/goakt", "Distributed actor framework", 900, "Go", "actor-model", "distributed"),
		repo("proto/protoactor", "Ultra fast cross-platform runtime", 5000, "Go", "actor-model", "grpc"),
		repo("film/actors-db", "Movie actor database", 3000, "Go", "movies"),
	}}
	result := find(t, engine(f), "Go library for building actor-based programs")
	if !slices.Contains(names(result), "proto/protoactor") {
		t.Fatalf("a repository that shares only the topic was not found: %v", names(result))
	}
	if got := names(result); slices.Index(got, "film/actors-db") >= 0 && slices.Index(got, "film/actors-db") < 2 {
		t.Errorf("a film database outranks actor frameworks: %v", got)
	}
}

func TestAnAlternativeDoesTheSameJob(t *testing.T) {
	f := photos()
	f.repos = append(f.repos,
		repo("tool/google-photos-downloader", "Download your Google Photos library", 8000, "Python", "google-photos"),
		repo("clone/gallery", "Private alternative to Google Photos", 2000, "Dart", "photo-gallery", "photos"))
	result := find(t, engine(f), "open source alternative to Google Photos")
	got := names(result)
	if !slices.Contains(got[:min(3, len(got))], "immich-app/immich") || !slices.Contains(got[:min(4, len(got))], "clone/gallery") {
		t.Fatalf("got %v", got)
	}
	if at := slices.Index(got, "tool/google-photos-downloader"); at >= 0 && at < 3 {
		t.Errorf("a client of the product came %d as its alternative: %v", at, got)
	}
	// "Same subject" is a claim like any other and needs evidence.
	for _, found := range result.Repos {
		if why := reason(found, result.Need); strings.Contains(why, "same subject") && found.Peer < 0.3 || found.Name == "nut/ups-backup" {
			t.Errorf("%s: %s (peer %.2f)", found.Name, why, found.Peer)
		}
	}
}

// What a model remembers is a lead. The right project under an invented
// owner is found by its name; a project that never existed ends there.
func TestRememberedNamesAreCheckedAndRepaired(t *testing.T) {
	f := photos()
	f.repos = append(f.repos, repo("ente-io/ente", "End-to-end encrypted cloud", 20000, "Dart", "photo-gallery"))
	e := engine(f)
	e.PlanWait = time.Second
	e.Plan = func(context.Context, Need) (*Hints, error) {
		return &Hints{Phrases: []string{"photo management"}, Topics: []string{"photo-gallery"}, Names: []string{"ente/ente", "photoprism/photoprism", "made-up/photo-genie", "oldfav/photobox"}}, nil
	}
	result := find(t, e, "keep my family pictures safe")
	got := names(result)
	for _, want := range []string{"ente-io/ente", "photoprism/photoprism"} {
		if !slices.Contains(got, want) {
			t.Errorf("%s is missing: %v", want, got)
		}
	}
	for _, name := range got {
		if f.find(name) == nil || name == "oldfav/photobox" {
			t.Errorf("suggested %s", name)
		}
	}
	if !result.Planned {
		t.Error("the plan was not used")
	}
}

// Seen on 2026-12-24: for "photo backup" a model suggested the topic
// "backup", and a database backup tool came first. The word was counted
// already, so the suggestion must change nothing.
func TestRepeatingAWordIsNotNewEvidence(t *testing.T) {
	fit := func(topics ...string) float64 {
		f := photos()
		f.repos = append(f.repos, repo("db/pg-backup", "PostgreSQL backup tool with restore verification", 95000, "Go", "backup", "postgresql"))
		e := engine(f)
		if len(topics) > 0 {
			e.PlanWait = time.Second
			e.Plan = func(context.Context, Need) (*Hints, error) { return &Hints{Topics: topics}, nil }
		}
		var got float64
		e.Trace = func(all []Found) {
			for _, found := range all {
				if found.Name == "db/pg-backup" {
					got = found.Fit
				}
			}
		}
		find(t, e, "self-hosted photo backup with face recognition")
		return got
	}
	alone := fit()
	if alone == 0 {
		t.Fatal("the database tool was not a candidate")
	}
	if repeated := fit("backup"); repeated > alone+0.01 {
		t.Errorf("a repeated word raised its fit from %.2f to %.2f", alone, repeated)
	}
	if told := fit("postgresql"); told <= alone {
		t.Errorf("a new topic is evidence, yet its fit went from %.2f to %.2f", alone, told)
	}
}

// Seen on 2026-12-24: GitHub answered for all finalists but one, and the best
// repository vanished from the answer.
func TestAMissedReadDoesNotLoseARepository(t *testing.T) {
	for times, readme := range map[int]bool{1: true, 9: false} {
		f := photos()
		f.unread = map[string]int{"immich-app/immich": times}
		result := find(t, engine(f), "self-hosted photo backup with face recognition")
		at := slices.IndexFunc(result.Repos, func(r Found) bool { return r.Name == "immich-app/immich" })
		if at < 0 || at > 2 {
			t.Fatalf("missed %d times: immich is at %d in %v", times, at, names(result))
		}
		if got := result.Repos[at]; (got.Readme != "") != readme || got.License != "AGPL-3.0" {
			t.Errorf("missed %d times: README %t, licence %q", times, got.Readme != "", got.License)
		}
	}
}

// A model may add repositories and reorder them. It may not remove one that
// the evidence alone puts at the top.
func TestAPlanCannotRemoveTheBestAnswer(t *testing.T) {
	f := photos()
	for i := range 12 {
		f.repos = append(f.repos, repo(fmt.Sprintf("lab%d/camera-%d", i, i), "Camera firmware toolkit", 50000, "C", "camera-firmware"))
	}
	own := names(find(t, engine(f), "photo backup"))
	e := engine(f)
	e.PlanWait = time.Second
	e.Plan = func(context.Context, Need) (*Hints, error) {
		return &Hints{Phrases: []string{"camera firmware"}, Topics: []string{"camera-firmware"}}, nil
	}
	got := names(find(t, e, "photo backup"))
	for _, name := range own[:3] {
		if !slices.Contains(got, name) {
			t.Errorf("%s was removed by a plan: %v", name, got)
		}
	}
	if !slices.ContainsFunc(got, func(name string) bool { return strings.HasPrefix(name, "lab") }) {
		t.Errorf("the plan added nothing: %v", got)
	}
}

// When GitHub is slow, the second round is left out and time remains to
// answer.
func TestASlowFirstRoundSkipsTheSecond(t *testing.T) {
	f := photos()
	f.fail = func(kind string) error {
		if kind == "search" {
			time.Sleep(30 * time.Millisecond)
		}
		return nil
	}
	e := engine(f)
	e.Hurry = 10 * time.Millisecond
	result := find(t, e, "photo gallery")
	for _, p := range result.Probes {
		if strings.Contains(p.Query, "google-photos-alternative") || strings.Contains(p.Query, "vendorcloud") {
			t.Fatalf("a second round ran: %v", result.Probes)
		}
	}
	if len(result.Repos) == 0 {
		t.Fatal("no answer")
	}
}

// A plan that comes late or fails must not hold up or change the search.
func TestALatePlanIsNotWaitedFor(t *testing.T) {
	want := names(find(t, engine(photos()), "photo backup"))
	for name, plan := range map[string]func(context.Context, Need) (*Hints, error){
		"late":   func(ctx context.Context, _ Need) (*Hints, error) { <-ctx.Done(); return nil, ctx.Err() },
		"failed": func(context.Context, Need) (*Hints, error) { return nil, errors.New("no model") },
	} {
		ctx, cancel := context.WithCancel(context.Background())
		e := engine(photos())
		e.Plan, e.PlanWait = plan, 20*time.Millisecond
		started := time.Now()
		result, err := e.Find(ctx, Understand("photo backup"), nil)
		cancel()
		if err != nil || !slices.Equal(names(result), want) || result.Planned || time.Since(started) > 5*time.Second {
			t.Errorf("%s: %v, %v after %v, want %v", name, names(result), err, time.Since(started), want)
		}
	}
}

func TestFindSurvivesPartsOfGitHubFailing(t *testing.T) {
	lost := errors.New("lost")
	for _, kind := range []string{"count", "enrich", "read", "lookup"} {
		f := photos()
		f.fail = func(k string) error {
			if k == kind {
				return lost
			}
			return nil
		}
		result, err := engine(f).Find(context.Background(), Understand("photo backup"), nil)
		if err != nil || len(result.Repos) == 0 {
			t.Errorf("without %s: %d repositories, %v", kind, len(result.Repos), err)
		}
	}
	f := photos()
	f.fail = func(k string) error {
		if k == "search" {
			return ErrBusy
		}
		return nil
	}
	if _, err := engine(f).Find(context.Background(), Understand("photo backup"), nil); !errors.Is(err, ErrBusy) {
		t.Errorf("without search the reader must hear why: %v", err)
	}
}

func TestAWeakAnswerSaysSo(t *testing.T) {
	result := find(t, engine(photos()), "quantum chemistry simulation backup")
	if !result.Weak {
		t.Fatalf("not weak: %v", names(result))
	}
	if note := weakNote(result); !strings.HasPrefix(note, "I found nothing that covers most") || !strings.Contains(note, "none of them mentions quantum") {
		t.Fatalf("note: %s", note)
	}
	if text := plainAnswer(result); strings.Contains(text, "fits best") {
		t.Fatalf("text: %s", text)
	}
	if text := plainAnswer(find(t, engine(&fakeGitHub{}), "photo backup in Rust")); !strings.Contains(text, "found nothing that fits") || !strings.Contains(text, "written in Rust") {
		t.Fatalf("text: %s", text)
	}
}

func TestHiddenGems(t *testing.T) {
	usual := names(find(t, engine(photos()), "photo gallery"))
	gems := names(find(t, engine(photos()), "underrated photo gallery"))
	if usual[0] != "immich-app/immich" || gems[0] == "immich-app/immich" {
		t.Fatalf("usual %v, gems %v", usual, gems)
	}
}

// Seen on 2026-12-24: Immich was among 217 candidates for "photo backup with
// face recognition" and never read, because dozens of small projects say
// "photo backup" in their descriptions, and Immich says it in its topics.
func TestAKnownProjectIsNotShutOutByItsDescription(t *testing.T) {
	github := photos()
	add := func(n int, name, description string, stars int, topics ...string) {
		for i := range n {
			github.repos = append(github.repos, repo(fmt.Sprintf("someone%d/%s-%d", i, name, i), description, stars+i, "Go", topics...))
		}
	}
	add(30, "photo-backup", "Photo backup for your phone", 900, "photo-backup")
	add(30, "backup-photos", "Backup of your photos", 900, "backup")
	// Each word alone is common, as it is on GitHub.
	add(2000, "photo", "A photo app", 0)
	add(2000, "backup", "A backup tool", 0)
	got := names(find(t, engine(github), "photo backup with face recognition"))
	if at := slices.Index(got, "immich-app/immich"); at < 0 || at > 2 {
		t.Fatalf("Immich is not among the first three: %v", got)
	}
}

// The landing page links to "popular Rust projects". There is no subject to
// look for, so the best known ones that match are the answer.
func TestALanguageAloneIsAnswered(t *testing.T) {
	result := find(t, engine(photos()), "popular Go projects")
	if got := names(result); len(got) == 0 || got[0] != "photoprism/photoprism" || result.Weak {
		t.Fatalf("%v, weak %v", got, result.Weak)
	}
	for _, found := range result.Repos {
		if found.Language != "Go" || found.Archived {
			t.Errorf("%s does not match", found.Name)
		}
	}
	if text := plainAnswer(result); !strings.Contains(text, "best known ones that match") || strings.Contains(text, "fits best") {
		t.Error(text)
	}
	// Underrated ones are not the best known.
	for _, found := range find(t, engine(photos()), "underrated Go projects").Repos {
		if found.Stars > 2000 {
			t.Errorf("%s has %d stars", found.Name, found.Stars)
		}
	}
}

func TestSignalsReadFromGitHub(t *testing.T) {
	if !(rarity(5) > rarity(5000) && rarity(5000) > rarity(1_300_000) && rarity(1_300_000) > 0) {
		t.Error("a rarer word must say more")
	}
	// Measured on 2026-12-24: text matches, and matches as a topic.
	for _, subject := range [][2]int{{2561, 431}, {154051, 8719}, {393198, 2671}} {
		for _, glue := range [][2]int{{52687, 76}, {88249, 1}, {53815, 1}} {
			if aboutness(subject[0], subject[1]) <= aboutness(glue[0], glue[1])+0.3 {
				t.Errorf("%v should be a subject and %v glue", subject, glue)
			}
		}
	}
}

// GitHub answered with two counts for one token in one hour, in turns. The
// search page must stop at the lower one, and start again in the next hour.
func TestPointsKeepTheLowestCount(t *testing.T) {
	hour := time.Now().Add(time.Hour).Truncate(time.Second)
	left := make(chan string, 1) // what the next reply says is left
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("X-RateLimit-Remaining", <-left)
		w.Header().Set("X-RateLimit-Reset", strconv.FormatInt(hour.Unix(), 10))
		io.WriteString(w, `{"data":{"a0":{"repositoryCount":1,"nodes":[]}}}`)
	}))
	defer server.Close()
	github := &GitHub{URL: server.URL, Late: time.Minute} // never asks twice
	if _, until := github.Points(); until.After(time.Now()) {
		t.Fatal("a count before the first reply")
	}
	for i, reply := range []struct {
		says string
		want int
	}{{"3653", 3653}, {"851", 851}, {"3652", 851}, {"", 851}} {
		left <- reply.says
		if _, err := github.Count(context.Background(), []string{"word"}); err != nil {
			t.Fatal(err)
		}
		if points, until := github.Points(); points != reply.want || !until.Equal(hour) {
			t.Fatalf("after reply %d: %d until %v", i+1, points, until)
		}
	}
	github.mu.Lock()
	github.until = time.Now().Add(-time.Second) // the hour is over
	github.mu.Unlock()
	left <- "3653"
	github.Count(context.Background(), []string{"word"})
	if points, _ := github.Points(); points != 3653 {
		t.Fatalf("in the next hour: %d", points)
	}
}

// A repository found by its name did not pass GitHub's qualifiers, so the
// filters are applied here.
func TestFiltersHoldForRepositoriesFoundByName(t *testing.T) {
	week := time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)
	repo := func(change func(*Repo)) *Repo {
		r := &Repo{Name: "a/b", Language: "Go", Stars: 100, Pushed: week}
		change(r)
		return r
	}
	need := Need{Languages: []string{"Go"}, MinStars: 100, PushedSince: week}
	for name, c := range map[string]struct {
		repo *Repo
		want bool
	}{
		"just inside every limit": {repo(func(*Repo) {}), true},
		"another language":        {repo(func(r *Repo) { r.Language = "Rust" }), false},
		"one star short":          {repo(func(r *Repo) { r.Stars = 99 }), false},
		"pushed a second earlier": {repo(func(r *Repo) { r.Pushed = week.Add(-time.Second) }), false},
	} {
		if got := fits(c.repo, need); got != c.want {
			t.Errorf("%s: fits = %v, want %v", name, got, c.want)
		}
	}
	if !fits(&Repo{Pushed: time.Date(2010, 1, 1, 0, 0, 0, 0, time.UTC)}, Need{}) {
		t.Error("without filters, an old repository fits")
	}
}

// R-333: half of a phrase is another subject. On the live site "template
// engine for Rust" listed game engines, and "help desk software" desk toys.
func TestAPhraseIsOneIdea(t *testing.T) {
	github := &fakeGitHub{repos: []Repo{
		repo("big/game-engine", "A refreshingly simple data-driven game engine.", 45000, "Rust", "game-engine", "engine", "gamedev"),
		repo("big/query-engine", "An extensible query engine.", 9000, "Rust", "query-engine", "engine", "sql"),
		repo("small/tera", "A template engine inspired by Jinja2.", 4000, "Rust", "template-engine", "templating"),
		repo("small/askama", "Type-safe, compiled Jinja-like templates.", 3000, "Rust", "templating"),
		repo("big/desk-pet", "A cute pet that lives on your desk.", 30000, "TypeScript", "desk", "desktop"),
		repo("big/desk-organizer", "Keeps the icons on your desk tidy.", 20000, "TypeScript", "desk"),
		repo("small/tickets", "Customer support for small teams.", 2500, "TypeScript", "helpdesk", "ticketing"),
		repo("small/support", "Open help desk with a shared inbox.", 2000, "TypeScript", "help-desk"),
	}}
	for text, want := range map[string][]string{
		"template engine for Rust": {"small/askama", "small/tera"},
		"help desk software":       {"small/support", "small/tickets"},
	} {
		got := names(find(t, engine(github), text))
		if len(got) < 2 {
			t.Errorf("%q found only %v", text, got)
			continue
		}
		first := slices.Sorted(slices.Values(got[:2]))
		if !slices.Equal(first, want) {
			t.Errorf("%q: first two %v of %v, want %v", text, first, got, want)
		}
	}
}

// SCOUT-WEAK-001: words tell when nothing of the kind exists.
func TestWeakIsJudgedByTheWordsShown(t *testing.T) {
	found := func(fit, peer float64, where ...string) Found {
		f := Found{Fit: fit, Peer: peer}
		for i, w := range where {
			if w != "" {
				f.Matched = append(f.Matched, Match{Term: []string{"a", "b", "c", "d"}[i], Where: w})
			}
		}
		return f
	}
	four := Need{Terms: []string{"a", "b", "c", "d"}}
	for _, test := range []struct {
		name   string
		result Result
		want   bool
	}{
		{"nothing found", Result{Need: four}, true},
		{"half of the words", Result{Need: four, Repos: []Found{found(0.9, 0, "topic", "name")}}, true},
		{"one more than half", Result{Need: four, Repos: []Found{found(0.9, 0, "topic", "name", "description")}}, false},
		{"features in the README", Result{Need: four, Repos: []Found{found(0.9, 0, "topic", "name", "README", "README")}}, false},
		{"everything in the README only", Result{Need: four, Repos: []Found{found(0.9, 0, "README", "README", "README", "README")}}, true},
		{"different halves do not add up", Result{Need: four, Repos: []Found{found(0.9, 0, "topic", "name"), found(0.9, 0, "", "", "topic", "name")}}, true},
		{"the third one fits", Result{Need: four, Repos: []Found{found(0.9, 0), found(0.9, 0), found(0.9, 0, "topic", "name", "topic")}}, false},
		{"only the fourth fits", Result{Need: four, Repos: []Found{found(0.9, 0), found(0.9, 0), found(0.9, 0), found(0.9, 0, "topic", "name", "topic")}}, true},
		{"a low fit", Result{Need: four, Repos: []Found{found(0.1, 0, "topic", "name", "topic", "topic")}}, true},
		{"a model knew it by other words", Result{Need: four, Planned: true, Repos: []Found{found(0.9, 0.5)}}, false},
		{"the same without a model", Result{Need: four, Repos: []Found{found(0.9, 0.5)}}, true},
		{"an alternative", Result{Need: Need{Anchor: "x", Terms: []string{"a"}}, Repos: []Found{found(0.9, 0)}}, false},
		{"a language alone", Result{Need: Need{Languages: []string{"Rust"}}, Repos: []Found{found(0.9, 0)}}, false},
	} {
		if got := isWeak(test.result); got != test.want {
			t.Errorf("%s: %t, want %t", test.name, got, test.want)
		}
	}
	if weakNote(Result{Need: four, Repos: []Found{found(0.9, 0, "topic", "name", "topic")}}) != "" {
		t.Error("a good answer was doubted")
	}
	asked := func(weak bool) string {
		return explainMessages(Result{Need: four, Weak: weak, Repos: []Found{{Repo: repo("a/b", "x", 1, "Go")}}})[1].Content
	}
	if !strings.Contains(asked(true), "do not call any of them a good fit") || strings.Contains(asked(false), "good fit") {
		t.Error("the model is told of a weak answer, and only of that")
	}
}
