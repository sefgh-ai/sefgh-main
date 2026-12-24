// Command scoutbench measures Scout's search against curated lists of
// repositories. It runs the same engine the server runs, reads public data
// only, and writes nothing but its own reply cache.
//
//	GITHUB_PUBLIC_READ_TOKEN=… go run ./cmd/scoutbench -queries q.json -cache dir -split tune
//
// A query's relevant repositories are those a curated list files under the
// heading the query was made from. The lists are incomplete, so a good
// repository they miss counts against Scout: read the figures as a lower
// bound, and compare them only with figures from the same queries.
package main

import (
	"bytes"
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/aiprovider"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/llm"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/scout"
)

type query struct {
	ID, Kind, Split, Query string
	Relevant               []string
}

type outcome struct {
	query
	names      []string
	stars      []int
	probes     []scout.Probe
	need       scout.Need
	err        error
	took       time.Duration
	ndcg, prec float64
	hit5       bool
	hit10      bool
	weak       bool
	fit        float64
	pooled     int // relevant repositories among all candidates
}

func main() {
	log.SetFlags(0)
	file := flag.String("queries", "", "queries JSON")
	cache := flag.String("cache", "", "folder for GitHub's replies; asked again when empty")
	answers := flag.String("answers", "", "file of remembered answers, by search and repository")
	split := flag.String("split", "tune", "tune, test or all")
	kinds := flag.String("kinds", "need,alternative,keywords", "kinds of query to run")
	limit := flag.Int("n", 0, "at most this many queries of each kind")
	parallel := flag.Int("parallel", 4, "queries at a time")
	set := flag.String("set", "", "parameters to try, such as Quality=0.5,RankK=60; several sets are separated by ;")
	ask := flag.String("ask", "", "explain the ranking for a need in your own words")
	answer := flag.String("answer", "", "answer a message as the server would, and show what the guard dropped")
	only := flag.String("ids", "", "only these query ids, separated by commas")
	verbose := flag.Bool("v", false, "print every query")
	plans := flag.String("plans", "", "file of model plans; a missing one is asked for with the server's AI settings")
	why := flag.String("why", "", "explain one query by its id")
	flag.Parse()

	raw, err := os.ReadFile(*file)
	if err != nil {
		log.Fatal(err)
	}
	var all []query
	if err := json.Unmarshal(raw, &all); err != nil {
		log.Fatal(err)
	}
	perKind := map[string]int{}
	var picked []query
	for _, q := range all {
		if *only != "" && !slices.Contains(strings.Split(*only, ","), q.ID) {
			continue
		}
		if (*split == "all" || q.Split == *split) && slices.Contains(strings.Split(*kinds, ","), q.Kind) && (*limit == 0 || perKind[q.Kind] < *limit) {
			perKind[q.Kind]++
			picked = append(picked, q)
		}
	}

	params := scout.DefaultParams
	if err := apply(&params, strings.Split(*set, ";")[0]); err != nil {
		log.Fatal(err)
	}
	transport := &recorder{dir: *cache, token: os.Getenv("GITHUB_PUBLIC_READ_TOKEN")}
	var index scout.Index = &scout.GitHub{HTTP: &http.Client{Transport: transport, Timeout: 20 * time.Second}, URL: "https://api.github.com/graphql"}
	if *answers != "" {
		known, err := openStore(*answers, index)
		if err != nil {
			log.Fatal(err)
		}
		defer func() {
			if err := known.save(); err != nil {
				log.Print(err)
			}
		}()
		index = known
	}
	var planner func(context.Context, scout.Need) (*scout.Hints, error)
	if *plans != "" {
		if planner, err = plannerFrom(*plans); err != nil {
			log.Fatal(err)
		}
	}
	engine := &scout.Engine{Index: index, Params: &params, Plan: planner, PlanWait: time.Minute}

	if *answer != "" {
		show(engine, *answer)
		return
	}
	if *ask != "" {
		all, *why = []query{{ID: "asked", Query: *ask}}, "asked"
	}
	if *why != "" {
		explain(engine, all, *why)
		return
	}
	for _, trial := range strings.Split(*set, ";") {
		tried := scout.DefaultParams
		if err := apply(&tried, trial); err != nil {
			log.Fatal(err)
		}
		engine := &scout.Engine{Index: index, Params: &tried, Plan: planner, PlanWait: time.Minute}
		results := make([]outcome, len(picked))
		var wait sync.WaitGroup
		slots := make(chan struct{}, *parallel)
		for i, q := range picked {
			wait.Go(func() {
				slots <- struct{}{}
				defer func() { <-slots }()
				results[i] = measure(engine, q)
			})
		}
		wait.Wait()
		if strings.Contains(*set, ";") {
			fmt.Printf("%-44s %s\n", trial, brief(results))
		} else {
			report(results, *verbose)
		}
	}
	fmt.Printf("GitHub requests sent: %d, answered from the cache: %d\n", transport.sent, transport.cached)
}

// ladder is the server's own list of models.
func ladder() (*llm.Ladder, error) {
	rungs, err := aiprovider.Ladder(os.Getenv)
	if err != nil {
		return nil, err
	}
	models := &llm.Ladder{OnFailure: func(m llm.Model, err error) { log.Printf("%s: %v", m.Name, err) }}
	for _, r := range rungs {
		models.Models = append(models.Models, llm.Model{Provider: r.Name, Endpoint: r.Endpoint, Key: r.Key, Name: r.Model, Reasoning: r.Reasoning})
	}
	return models, nil
}

func show(engine *scout.Engine, message string) {
	models, err := ladder()
	if err != nil {
		log.Fatal(err)
	}
	answerer := &scout.Answerer{Engine: engine, Models: models, OnDropped: func(why []string) {
		for _, line := range why {
			fmt.Printf("   dropped, %s\n", line)
		}
	}}
	started := time.Now()
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	err = answerer.Answer(ctx, []llm.Message{{Role: "user", Content: message}}, func(e scout.Event) {
		switch at := time.Since(started).Seconds(); e.Type {
		case "repos":
			for i, card := range e.Repos {
				fmt.Printf("%5.1fs  %d. %s (%d stars) %s\n", at, i+1, card.FullName, card.Stars, card.Why)
			}
		case "text":
			fmt.Printf("%5.1fs  %s\n", at, strings.TrimSpace(e.Text))
		case "done":
			fmt.Printf("%5.1fs  done by %q, narrow %q\n", at, e.Model, e.Narrow)
		}
	})
	if err != nil {
		fmt.Println("error:", err)
	}
}

// plannerFrom uses the model plans saved in a file and asks for the rest, so
// that a free model's daily allowance is spent once per query.
func plannerFrom(path string) (func(context.Context, scout.Need) (*scout.Hints, error), error) {
	saved := map[string]*scout.Hints{}
	if raw, err := os.ReadFile(path); err == nil {
		if err := json.Unmarshal(raw, &saved); err != nil {
			return nil, err
		}
	}
	models, err := ladder()
	if err != nil {
		return nil, err
	}
	ask := scout.Planner(models, 20*time.Second)
	var mu sync.Mutex
	return func(ctx context.Context, need scout.Need) (*scout.Hints, error) {
		mu.Lock()
		hints, known := saved[need.Text]
		mu.Unlock()
		if known || len(models.Models) == 0 {
			return hints, nil
		}
		started := time.Now()
		hints, err := ask(ctx, need)
		if err != nil {
			return nil, err
		}
		log.Printf("planned in %.1f s: %s", time.Since(started).Seconds(), need.Text)
		mu.Lock()
		defer mu.Unlock()
		saved[need.Text] = hints
		raw, err := json.MarshalIndent(saved, "", " ")
		if err != nil {
			return nil, err
		}
		return hints, os.WriteFile(path, raw, 0o600)
	}, nil
}

func measure(engine *scout.Engine, q query) outcome {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	started := time.Now()
	need := scout.Understand(q.Query)
	relevant := map[string]bool{}
	for _, name := range q.Relevant {
		relevant[strings.ToLower(name)] = true
	}
	mine, pooled, outer := *engine, 0, engine.Trace
	mine.Trace = func(all []scout.Found) {
		for _, f := range all {
			if relevant[strings.ToLower(f.Name)] {
				pooled++
			}
		}
		if outer != nil {
			outer(all)
		}
	}
	result, err := mine.Find(ctx, need, nil)
	out := outcome{query: q, err: err, took: time.Since(started), need: need, probes: result.Probes, pooled: pooled, weak: result.Weak}
	for _, found := range result.Repos[:min(3, len(result.Repos))] {
		out.fit = max(out.fit, found.Fit)
	}
	var gain, ideal float64
	for i := range min(10, len(relevant)) {
		ideal += 1 / math.Log2(float64(i+2))
	}
	for i, found := range result.Repos {
		out.names, out.stars = append(out.names, found.Name), append(out.stars, found.Stars)
		if relevant[strings.ToLower(found.Name)] {
			gain += 1 / math.Log2(float64(i+2))
			out.prec++
			out.hit10 = true
			out.hit5 = out.hit5 || i < 5
		}
	}
	out.ndcg, out.prec = gain/ideal, out.prec/float64(max(1, len(result.Repos)))
	return out
}

// explain shows the ranking of one query: the first repositories, and where
// the relevant ones ended up.
func explain(engine *scout.Engine, all []query, id string) {
	at := slices.IndexFunc(all, func(q query) bool { return q.ID == id })
	if at < 0 {
		log.Fatalf("no query %s", id)
	}
	q := all[at]
	var ranked []scout.Found
	engine.Trace = func(found []scout.Found) { ranked = found }
	out := measure(engine, q)
	fmt.Printf("%s\nneed %+v\n", q.Query, out.need)
	for _, p := range out.probes {
		fmt.Printf("%8d  %s\n", p.Total, p.Query)
	}
	missing := slices.Clone(q.Relevant)
	for i, f := range ranked {
		at := slices.Index(missing, strings.ToLower(f.Name))
		if at >= 0 {
			missing = slices.Delete(missing, at, at+1)
		}
		if i < 14 || at >= 0 && i < 120 {
			fmt.Printf("%4d %s %-38s score %.3f cover %.2f stars %6d read %-5t %s %v\n", i+1, map[bool]string{true: "*", false: " "}[at >= 0], f.Name, f.Score, f.Coverage, f.Stars, f.Enriched, clip(f.Description, 60), f.Topics[:min(6, len(f.Topics))])
		}
	}
	fmt.Printf("never found: %d of %d: %s\n", len(missing), len(q.Relevant), strings.Join(missing[:min(12, len(missing))], ", "))
}

func clip(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n]) + "…"
	}
	return s
}

func report(results []outcome, verbose bool) {
	if verbose {
		slices.SortStableFunc(results, func(a, b outcome) int { return cmp.Or(cmp.Compare(a.Kind, b.Kind), cmp.Compare(a.ndcg, b.ndcg)) })
		for _, r := range results {
			fmt.Printf("%.2f %s | %s | terms %v anchor %q | among candidates %d of %d\n", r.ndcg, r.ID, r.Query, r.need.Terms, r.need.Anchor, r.pooled, len(r.Relevant))
			fmt.Printf("       got %s\n", strings.Join(r.names, ", "))
			if r.err != nil {
				fmt.Printf("       error: %v\n", r.err)
			}
			if r.ndcg < 0.1 {
				fmt.Printf("       want e.g. %s\n", strings.Join(r.Relevant[:min(5, len(r.Relevant))], ", "))
				for _, p := range r.probes {
					fmt.Printf("       %7d  %s\n", p.Total, p.Query)
				}
			}
		}
	}
	groups := map[string][]outcome{}
	for _, r := range results {
		groups[r.Kind+" "+r.Split] = append(groups[r.Kind+" "+r.Split], r)
	}
	names := make([]string, 0, len(groups))
	for name := range groups {
		names = append(names, name)
	}
	slices.Sort(names)
	// Does Scout know when it is unsure? Queries in four equal groups by the
	// best fit among the first three repositories.
	byFit := slices.Clone(results)
	slices.SortFunc(byFit, func(a, b outcome) int { return cmp.Compare(a.fit, b.fit) })
	for i := range 4 {
		part := byFit[i*len(byFit)/4 : (i+1)*len(byFit)/4]
		var hits, weak float64
		for _, r := range part {
			hits, weak = hits+one(r.hit5), weak+one(r.weak)
		}
		if n := float64(len(part)); n > 0 {
			fmt.Printf("fit %.2f to %.2f: hit@5 %3.0f%%, called weak %3.0f%%\n", part[0].fit, part[len(part)-1].fit, 100*hits/n, 100*weak/n)
		}
	}
	for _, name := range names {
		group := groups[name]
		var empty, hit5, hit10, failed, ndcg, prec, pooled float64
		var stars []int
		var took []time.Duration
		for _, r := range group {
			empty += one(len(r.names) == 0)
			hit5 += one(r.hit5)
			hit10 += one(r.hit10)
			failed += one(r.err != nil)
			pooled += one(r.pooled > 0)
			ndcg += r.ndcg
			prec += r.prec
			stars = append(stars, r.stars...)
			took = append(took, r.took)
		}
		n := float64(len(group))
		slices.Sort(stars)
		slices.Sort(took)
		middle := 0
		if len(stars) > 0 {
			middle = stars[len(stars)/2]
		}
		fmt.Printf("%-18s n %3d  nothing %3.0f%%  nDCG@10 %.3f  hit@5 %3.0f%%  hit@8 %3.0f%%  among candidates %3.0f%%  precision %3.0f%%  median stars %6d  median time %5.1fs  failed %.0f\n",
			name, len(group), 100*empty/n, ndcg/n, 100*hit5/n, 100*hit10/n, 100*pooled/n, 100*prec/n, middle, took[len(took)/2].Seconds(), failed)
	}
}

// brief is one line per parameter set: nDCG@10 and hit@5 for each kind.
func brief(results []outcome) string {
	var b strings.Builder
	for _, kind := range []string{"need", "alternative", "keywords"} {
		var n, ndcg, hits float64
		for _, r := range results {
			if r.Kind == kind {
				n++
				ndcg += r.ndcg
				hits += one(r.hit5)
			}
		}
		if n > 0 {
			fmt.Fprintf(&b, "%s %.3f %3.0f%%   ", kind, ndcg/n, 100*hits/n)
		}
	}
	return b.String()
}

func one(yes bool) float64 {
	if yes {
		return 1
	}
	return 0
}

func apply(params *scout.Params, set string) error {
	for _, pair := range strings.Split(set, ",") {
		if pair == "" {
			continue
		}
		name, value, _ := strings.Cut(pair, "=")
		field := reflect.ValueOf(params).Elem().FieldByName(name)
		number, err := strconv.ParseFloat(value, 64)
		if !field.IsValid() || err != nil {
			return fmt.Errorf("unknown parameter %q", pair)
		}
		if field.CanInt() {
			field.SetInt(int64(number))
		} else {
			field.SetFloat(number)
		}
	}
	return nil
}

// recorder keeps GitHub's replies on disk, so that trying another set of
// parameters asks GitHub nothing new.
type recorder struct {
	dir, token   string
	mu           sync.Mutex
	sent, cached int
}

func (r *recorder) RoundTrip(req *http.Request) (*http.Response, error) {
	body, err := io.ReadAll(req.Body)
	if err != nil {
		return nil, err
	}
	sum := sha256.Sum256(body)
	path := filepath.Join(r.dir, hex.EncodeToString(sum[:12])+".json")
	if r.dir != "" {
		if saved, err := os.ReadFile(path); err == nil {
			r.count(&r.cached)
			return &http.Response{StatusCode: 200, Header: http.Header{}, Body: io.NopCloser(bytes.NewReader(saved)), Request: req}, nil
		}
	}
	var reply []byte
	var resp *http.Response
	for attempt := range 3 {
		out := req.Clone(req.Context())
		out.Body = io.NopCloser(bytes.NewReader(body))
		out.Header.Set("Authorization", "Bearer "+r.token)
		r.count(&r.sent)
		resp, err = http.DefaultTransport.RoundTrip(out)
		if err == nil {
			reply, err = io.ReadAll(resp.Body)
			resp.Body.Close()
			if err == nil && resp.StatusCode == 200 && !bytes.Contains(reply, []byte(`"data":null`)) {
				break
			}
		}
		time.Sleep(time.Duration(attempt+1) * 2 * time.Second)
	}
	if err != nil {
		return nil, err
	}
	if r.dir != "" && resp.StatusCode == 200 {
		if err := os.WriteFile(path, reply, 0o600); err != nil {
			return nil, err
		}
	}
	resp.Body = io.NopCloser(bytes.NewReader(reply))
	return resp, nil
}

func (r *recorder) count(n *int) {
	r.mu.Lock()
	*n++
	r.mu.Unlock()
}
