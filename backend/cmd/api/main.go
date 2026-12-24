// Command api runs the SEFGH Go backend: the API routes that have moved out
// of Next.js. See backend/README.md for configuration and the opt-in switch.
package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/activity"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/aichat"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/aienhance"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/ailimit"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/aiprovider"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/aisuggestions"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/avatar"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/collect"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/comments"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/commentvote"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/dataproxy"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubaccess"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubdevelopers"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githublanguages"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubrepos"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubsearch"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/githubtrending"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/llm"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/onboarding"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/publicrepo"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/publictoken"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/rating"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/scout"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/searchhistory"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/shares"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/sharetoken"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/starred"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/supabaserest"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/trendingtopics"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/videos"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/vote"
)

// writeTimeout is how long the server allows for writing one response. Every
// handler must finish inside it; githubrepos.DetailTimeout is the longest.
const writeTimeout = 30 * time.Second

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(logger); err != nil {
		logger.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

// defaultAddr keeps the server reachable from this machine only. Whoever
// runs it for the public says so through SEFGH_API_ADDR or PORT.
const defaultAddr = "127.0.0.1:8787"

// listenAddr decides where the server listens. SEFGH_API_ADDR wins when it
// is set. Otherwise a hosting platform that hands the process a port in PORT
// gets that port on every network interface, which is what platforms expect.
// getenv is os.Getenv in the server and a stand-in in tests.
func listenAddr(getenv func(string) string) (string, error) {
	if addr := getenv("SEFGH_API_ADDR"); addr != "" {
		return addr, nil
	}
	port := getenv("PORT")
	if port == "" {
		return defaultAddr, nil
	}
	n, err := strconv.Atoi(port)
	if err != nil || n < 1 || n > 65535 {
		return "", fmt.Errorf("PORT must be a number from 1 to 65535, got %q", port)
	}
	return ":" + strconv.Itoa(n), nil
}

func run(logger *slog.Logger) error {
	addr, err := listenAddr(os.Getenv)
	if err != nil {
		return err
	}

	srv := &http.Server{
		Addr: addr, Handler: newHandler(logger), ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout: writeTimeout, IdleTimeout: 60 * time.Second,
	}
	return serve(logger, srv, addr)
}

// newHandler builds everything the server serves, from the environment. The
// tests call it too, so the wiring they check is the wiring that runs:
// handlers for callers without credentials get no token at all, and a
// verified caller's handlers get only that caller's own token.
func newHandler(logger *slog.Logger) http.Handler {
	verifier := githubaccess.Verifier{
		SupabaseURL: os.Getenv("NEXT_PUBLIC_SUPABASE_URL"),
		SupabaseKey: os.Getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
		GitHubURL:   envOr("GITHUB_API_URL", githubsearch.DefaultBaseURL),
		// R-042: a session Supabase confirmed is not checked again for
		// githubaccess.MemoryFor.
		Memory: githubaccess.NewMemory(),
	}
	// Signed-out reads may use the server's public read token (QUOTA-001),
	// once GitHub has confirmed it can read only public data. A verified
	// caller's handlers never see it: they get the plain transport.
	public := &publictoken.Transport{
		Token:  os.Getenv("GITHUB_PUBLIC_READ_TOKEN"),
		Origin: publictoken.Origin(envOr("GITHUB_API_URL", githubsearch.DefaultBaseURL)),
		Logger: logger,
	}
	github := verifier.Wrap(githubMux(logger, "", public), func(token string) http.Handler { return githubMux(logger, token, nil) })
	// The AI routes have their own rules about who may call them, so they sit
	// beside the GitHub access check, not behind it.
	top := http.NewServeMux()
	// API-key bearers must never enter the ordinary GitHub session verifier.
	// The separate runtime is disabled unless explicitly configured.
	top.Handle("/api/v1/", keysMux(logger))
	top.Handle("/api/ai/", aiMux(logger, verifier))
	scoutRoutes := scoutMux(logger, verifier)
	top.Handle("/api/ai/scout", scoutRoutes)
	top.Handle("/api/search/scout", scoutRoutes)
	top.Handle("/api/activity", activityMux(logger, verifier))
	starredRoutes := starredMux(logger, verifier, public)
	top.Handle("/api/repo/starred", starredRoutes)
	top.Handle("/api/repo/starred/count", starredRoutes)
	top.Handle("/api/trending/topics", topicsMux(logger, public))
	top.Handle("/api/github/public-repo/", publicRepoMux(public))
	history := historyMux(logger, verifier)
	top.Handle("/api/search-history", history)
	top.Handle("/api/search-history/", history)
	top.Handle("/api/onboarding", onboardingMux(logger, verifier))
	top.Handle("/api/data/", dataMux(logger, verifier))
	top.Handle("/api/share/", shareMux(logger, verifier))
	top.Handle("/api/conversations/", conversationsMux(logger, verifier))
	top.Handle("/api/repo/collect", collectMux(logger, verifier))
	top.Handle("/api/repo/vote", voteMux(logger, verifier))
	top.Handle("/api/repo/rating", ratingMux(logger, verifier))
	top.Handle("/api/repo/comments/vote", commentVoteMux(logger, verifier))
	top.Handle("/api/repo/comments", commentsMux(logger, verifier))
	top.Handle("/api/repo/videos", videosMux(logger, verifier))
	top.Handle("/api/upload-avatar", avatarMux(logger, verifier))
	top.Handle("/", github)
	return markBackend(top)
}

func avatarMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("POST /api/upload-avatar", &avatar.Handler{
		User: verifier.User, HTTP: &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL, SupabaseKey: verifier.SupabaseKey, Logger: logger,
	})
	return mux
}

// activityMux serves the caller's own activity. It asks the Supabase Data
// API as the caller, with their own token and the public key: no server
// credential is involved, so row-level security decides, as it does for
// the Next.js handler. GitHub credentials play no part, so it too sits
// beside the GitHub access check.
func activityMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("GET /api/activity", &activity.Handler{
		User:        verifier.User,
		Client:      &http.Client{Timeout: activity.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	})
	return mux
}

// aiMux serves the AI routes. aiprovider.FromEnv chooses the provider: by
// default GitHub Models with GITHUB_TOKEN, as in src/lib/ai/github.js, or a
// free-tier one such as Gemini (AI-PROVIDER-001). Its key is sent to its own
// endpoint and never to a GitHub API route: githubMux above still gets no
// token for callers without credentials. verifier is used only for its
// Supabase half, to say who is calling chat.
func aiMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	provider, err := aiprovider.FromEnv(os.Getenv)
	if err != nil {
		// A half-configured provider is reported, not guessed at. Without a
		// key the AI routes answer with their fallbacks.
		logger.Error("ai_provider", "error", err)
		provider = aiprovider.Provider{}
	} else if provider.Key != "" {
		logger.Info("ai_provider", "name", provider.Name, "model", provider.Model, "reasoning_effort", provider.Reasoning)
	}
	models := &aiprovider.Client{
		HTTP:      &http.Client{Timeout: aiprovider.Timeout},
		Endpoint:  envOr("SEFGH_AI_MODELS_URL", provider.Endpoint),
		Token:     provider.Key,
		Model:     provider.Model,
		Reasoning: provider.Reasoning,
	}
	// Without a paid key, the query helper asks the same provider as chat,
	// with the same reasoning effort (R-214). A paid key gets neither.
	enhanceKey, enhanceURL, enhanceModel, enhanceReasoning := os.Getenv("OPENAI_API_KEY"), envOr("SEFGH_OPENAI_URL", aienhance.DefaultOpenAIURL), "", ""
	if enhanceKey == "" && os.Getenv("ANTHROPIC_API_KEY") == "" && provider.Key != "" {
		enhanceKey, enhanceURL, enhanceModel, enhanceReasoning = provider.Key, models.Endpoint, provider.Model, provider.Reasoning
	}
	// One allowance per address, shared by the two search-box helpers.
	searchAllowance := ailimit.New(ailimit.Requests, ailimit.Window)
	mux.Handle("POST /api/ai/suggestions", &aisuggestions.Handler{
		Generate: func(ctx context.Context, messages []aiprovider.Message) (any, error) {
			return models.Generate(ctx, messages, aiprovider.Options{})
		},
		Limiter: searchAllowance,
		Logger:  logger,
	})
	mux.Handle("POST /api/ai/enhance-query", &aienhance.Handler{
		Client:          &http.Client{Timeout: aienhance.Timeout},
		OpenAIKey:       enhanceKey,
		AnthropicKey:    os.Getenv("ANTHROPIC_API_KEY"),
		OpenAIURL:       enhanceURL,
		OpenAIModel:     enhanceModel,
		OpenAIReasoning: enhanceReasoning,
		AnthropicURL:    envOr("SEFGH_ANTHROPIC_URL", aienhance.DefaultAnthropicURL),
		Limiter:         searchAllowance,
		Logger:          logger,
	})
	// Chat is for signed-in users only: a Supabase bearer verified online,
	// and an allowance per user that is separate from the search helpers'.
	mux.Handle("POST /api/ai/chat", &aichat.Handler{
		SignIn:  verifier.SignedInUser,
		Models:  models,
		Limiter: ailimit.New(ailimit.Requests, ailimit.Window),
		Logger:  logger,
	})
	return mux
}

// scoutMux serves the grounded chat and Scout's list on the search page
// (SCOUT-001). Chat's rules about who may call hold for the first; the second
// is open to visitors, as exact search is, and never asks a model.
//
// Both search GitHub with the server's public read token, on a transport of
// their own: GraphQL needs a token for any read, and no other handler may
// post with it. Without that token they answer 503, and the pages go on with
// /api/ai/chat and exact search. The models are optional: without one, Scout
// still finds repositories and says what GitHub says about them.
func scoutMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	handler := &scout.Handler{SignIn: verifier.SignedInUser, Limiter: ailimit.New(ailimit.Requests, ailimit.Window), Logger: logger}
	mux.Handle("POST /api/ai/scout", handler)
	finder := &scout.Finder{Limiter: ailimit.New(ailimit.Requests, ailimit.Window), Logger: logger}
	mux.Handle("GET /api/search/scout", finder)

	base, token := strings.TrimRight(envOr("GITHUB_API_URL", githubsearch.DefaultBaseURL), "/"), os.Getenv("GITHUB_PUBLIC_READ_TOKEN")
	if token == "" {
		return mux
	}
	github := &scout.GitHub{URL: base + "/graphql", HTTP: &http.Client{Timeout: scoutSearchTimeout, Transport: &publictoken.Transport{
		Token: token, Origin: publictoken.Origin(base), Queries: true, Logger: logger,
	}}}
	index := &scout.Cache{Index: github, For: 10 * time.Minute, Most: 5000}
	finder.Answerer, finder.Points = &scout.Answerer{Engine: &scout.Engine{Index: index}}, github.Points
	engine := &scout.Engine{Index: index}
	handler.Answerer = &scout.Answerer{Engine: engine, OnDropped: func(why []string) {
		// Only the reasons: the sentences themselves answer a person.
		reasons := map[string]int{}
		for _, line := range why {
			reason, _, _ := strings.Cut(line, ": ")
			reasons[reason]++
		}
		logger.Info("scout_guard", "dropped", reasons)
	}}

	rungs, err := aiprovider.Ladder(os.Getenv)
	if err != nil {
		logger.Error("scout_models", "error", err)
		return mux
	}
	models := &llm.Ladder{HTTP: &http.Client{}, OnFailure: func(m llm.Model, err error) {
		logger.Warn("scout_model", "provider", m.Provider, "model", m.Name, "error", err)
	}}
	for _, r := range rungs {
		models.Models = append(models.Models, llm.Model{Provider: r.Name, Endpoint: r.Endpoint, Key: r.Key, Name: r.Model, Reasoning: r.Reasoning})
	}
	logger.Info("scout_models", "count", len(models.Models))
	if len(models.Models) > 0 {
		handler.Answerer.Models = models
		engine.Plan, engine.PlanWait = scout.Planner(models, scoutPlanPatience), scoutPlanWait
	}
	return mux
}

const (
	scoutSearchTimeout = 10 * time.Second
	// A plan is asked for when the search starts and is worth waiting for
	// only a little once the first results are in.
	scoutPlanPatience = 6 * time.Second
	scoutPlanWait     = 3 * time.Second
)

// dataMux carries the browser's own database calls for the areas in
// dataproxy's policy (DATA-PROXY-001): each request is checked against the
// area's rules and forwarded with the caller's own token.
func dataMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	(&dataproxy.Handler{
		Policy:      dataproxy.DefaultPolicy(),
		Client:      &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}).Register(mux)
	return mux
}

// onboardingMux serves the browser's onboarding (DATA-002). Only a signed-in
// caller reaches the database, with their own token; each endpoint answers
// the database call's own result, { data, error }.
func onboardingMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	(&onboarding.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}).Register(mux)
	return mux
}

// historyMux serves the browser's search history (DATA-001b), the first
// area of the browser's own database calls to move behind Go. Only a
// signed-in caller reaches the database, with their own token.
func historyMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	(&searchhistory.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}).Register(mux)
	return mux
}

// topicsMux serves the trending topics (TREND-001a; R-077, option A): public
// GitHub searches only, with the public read token when one is set and never
// a caller's credential, so one answer can be cached for everyone.
func topicsMux(logger *slog.Logger, public http.RoundTripper) *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("GET /api/trending/topics", &trendingtopics.Handler{
		Client:  &http.Client{Timeout: githubtrending.Timeout, Transport: public},
		BaseURL: envOr("GITHUB_API_URL", trendingtopics.DefaultBaseURL),
		Logger:  logger,
	})
	return mux
}

// publicRepoMux serves the repository page's read of the repository it shows
// (REPO-PAGE-001). It is public data only: no caller's credential is read or
// sent, so it sits beside the GitHub access check, and GitHub is asked through
// the transport of signed-out reads, as for the starred route.
func publicRepoMux(public http.RoundTripper) *http.ServeMux {
	mux := http.NewServeMux()
	(&publicrepo.Handler{
		Client:  &http.Client{Timeout: publicrepo.Timeout, Transport: public},
		BaseURL: envOr("GITHUB_API_URL", publicrepo.DefaultBaseURL),
	}).Register(mux)
	return mux
}

// starredMux serves the caller's starred repositories. The database is asked
// as the caller, like activity. GitHub is asked through the transport of
// signed-out reads: no credential of the caller's and never GITHUB_TOKEN,
// only the public read token when one is set, which can read only public data.
func starredMux(logger *slog.Logger, verifier githubaccess.Verifier, public http.RoundTripper) *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("GET /api/repo/starred", &starred.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		GitHub:      &http.Client{Transport: public},
		GitHubURL:   envOr("GITHUB_API_URL", starred.DefaultGitHubURL),
		Logger:      logger,
	})
	// Home's count of the same rows (PERF-002): the database only, no GitHub.
	mux.Handle("GET /api/repo/starred/count", &starred.CountHandler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	})
	return mux
}

// shareMux serves a shared conversation to anyone with its link. The
// database is asked with the visitor's own token when there is one and with
// the public key otherwise, so row-level security decides, as it does for
// the Next.js handler. Forking a share into one's own conversations needs a
// signed-in caller, whose token every request of the fork carries.
func shareMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("GET /api/share/{token}", &sharetoken.Handler{
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	})
	mux.Handle("POST /api/share/{token}/fork", &shares.Fork{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	})
	return mux
}

// conversationsMux serves the share link of the caller's own conversation.
// Only a signed-in caller reaches the database, with their own token. The
// link starts with NEXT_PUBLIC_SITE_URL; without it, with the request's
// origin as a proxy forwards it (see shares.Conversation.origin).
func conversationsMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &shares.Conversation{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		SiteURL:     os.Getenv("NEXT_PUBLIC_SITE_URL"),
		Logger:      logger,
	}
	mux.Handle("POST /api/conversations/{id}/share", h)
	mux.Handle("DELETE /api/conversations/{id}/share", h)
	return mux
}

// collectMux serves saving, removing and counting a repository in the
// caller's collections, the first route that writes to the database. Every
// read and write goes as the caller with their own token, or the public key
// when signed out, so row-level security decides, as it does for the
// Next.js handlers.
func collectMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &collect.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}
	for _, method := range []string{"GET", "POST", "DELETE"} {
		mux.Handle(method+" /api/repo/collect", h)
	}
	return mux
}

// voteMux serves votes on a repository. Like collect, every read and write
// goes as the caller with their own token, or the public key when signed
// out, so row-level security decides.
func voteMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &vote.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}
	mux.Handle("GET /api/repo/vote", h)
	mux.Handle("POST /api/repo/vote", h)
	return mux
}

// ratingMux serves ratings of a repository. Like collect and vote, every
// read and write goes as the caller with their own token, or the public key
// when signed out, so row-level security decides.
func ratingMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &rating.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}
	for _, method := range []string{"GET", "POST", "DELETE"} {
		mux.Handle(method+" /api/repo/rating", h)
	}
	return mux
}

// commentVoteMux serves votes on comments. Only a signed-in caller reaches
// the database, with their own token, so row-level security decides.
func commentVoteMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &commentvote.Handler{
		User:        verifier.User,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}
	mux.Handle("GET /api/repo/comments/vote", h)
	mux.Handle("POST /api/repo/comments/vote", h)
	return mux
}

// commentsMux serves a repository's comments. Every read and write goes as
// the caller with their own token, or the public key when signed out, so
// row-level security decides. The admin lookup it copies from Next.js goes
// with the public key and is refused (bug register R-040).
func commentsMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &comments.Handler{
		User:        verifier.UserEmail,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}
	for _, method := range []string{"GET", "POST", "PATCH", "DELETE"} {
		mux.Handle(method+" /api/repo/comments", h)
	}
	return mux
}

// videosMux serves a repository's videos. Every read and write goes as the
// caller with their own token, or the public key when signed out, so
// row-level security decides. The uploader lookup it copies from Next.js
// goes with the public key and is refused (bug register R-040).
func videosMux(logger *slog.Logger, verifier githubaccess.Verifier) *http.ServeMux {
	mux := http.NewServeMux()
	h := &videos.Handler{
		User:        verifier.UserEmail,
		Database:    &http.Client{Timeout: supabaserest.Timeout},
		SupabaseURL: verifier.SupabaseURL,
		SupabaseKey: verifier.SupabaseKey,
		Logger:      logger,
	}
	for _, method := range []string{"GET", "POST", "DELETE"} {
		mux.Handle(method+" /api/repo/videos", h)
	}
	return mux
}

// Public settings never use GITHUB_TOKEN. Private muxes live for one request.
// transport carries every GitHub request; nil means Go's default. Only the
// public mux is given the public read token's transport.
func githubMux(logger *slog.Logger, token string, transport http.RoundTripper) *http.ServeMux {
	mux := http.NewServeMux()
	client := &http.Client{Timeout: githubsearch.DefaultTimeout, Transport: transport}
	if token != "" {
		client.CheckRedirect = func(*http.Request, []*http.Request) error { return errors.New("authenticated redirect refused") }
	}
	githublanguages.Register(mux)
	mux.Handle("GET /api/github/trending-developers", &githubdevelopers.Handler{
		Client:  &http.Client{Timeout: githubsearch.DefaultTimeout, Transport: transport},
		BaseURL: envOr("GITHUB_API_URL", githubdevelopers.DefaultBaseURL),
		Logger:  logger,
	})
	// Trending remains public-only, like its Next.js implementation. Never
	// pass the verified caller token or GITHUB_TOKEN to it. The public read
	// token, which can read only public data, may reach it through transport.
	mux.Handle("GET /api/github/trending", &githubtrending.Handler{
		Client:  &http.Client{Timeout: githubtrending.Timeout, Transport: transport},
		BaseURL: envOr("GITHUB_API_URL", githubtrending.DefaultBaseURL),
		Logger:  logger,
	})
	repositories := githubrepos.New(client,
		envOr("GITHUB_API_URL", githubsearch.DefaultBaseURL), token)
	repositories.Logger = logger
	repositories.Register(mux)
	mux.Handle("GET /api/github/search", &githubsearch.Handler{
		Client:  client,
		BaseURL: envOr("GITHUB_API_URL", githubsearch.DefaultBaseURL),
		Token:   token,
		Logger:  logger,
	})
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"status":"ok"}`)
	})

	return mux
}

func serve(logger *slog.Logger, srv *http.Server, addr string) error {
	// Stop cleanly on Ctrl+C or a termination signal from the host.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	serveErr := make(chan error, 1)
	go func() {
		logger.Info("listening", "addr", addr)
		serveErr <- srv.ListenAndServe()
	}()

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}

	logger.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		return err
	}
	if err := <-serveErr; !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// securityHeaders are the headers next.config.mjs adds to every Next.js
// response. Next.js does not add them to responses it forwards here, so Go
// sends them itself. TestSecurityHeadersMatchNextConfig catches drift.
var securityHeaders = map[string]string{
	"Content-Security-Policy":   "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.github.com https://vitals.vercel-insights.com https:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
	"Referrer-Policy":           "strict-origin-when-cross-origin",
	"X-Content-Type-Options":    "nosniff",
	"X-Frame-Options":           "DENY",
	"Permissions-Policy":        "camera=(), microphone=(), geolocation=()",
	"Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
}

// markBackend adds the security headers and labels every response, so
// anyone can check which backend served a request while routes move
// between Next.js and Go.
func markBackend(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		for name, value := range securityHeaders {
			w.Header().Set(name, value)
		}
		w.Header().Set("X-Sefgh-Backend", "go")
		next.ServeHTTP(w, r)
	})
}

func envOr(name, fallback string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return fallback
}
