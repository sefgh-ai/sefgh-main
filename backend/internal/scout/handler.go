package scout

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/ailimit"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/jscompat"
	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/llm"
)

const (
	maxRequestBytes = 4 << 20
	// maxTurns is how far back a conversation is read. Only the newest
	// message is answered; the others say what "it" and "in Rust" mean.
	maxTurns = 20
)

// Handler serves POST /api/ai/scout (contracts/scout). It answers a signed-in
// user as newline-delimited JSON, one event per line, so that the page can
// show the repositories before the explanation is written.
type Handler struct {
	// SignIn says who is calling: the user's id with 200, or 401 or 503.
	SignIn func(*http.Request) (string, int)
	// Answerer is nil when the server has no GitHub token to search with.
	Answerer *Answerer
	Limiter  *ailimit.Limiter
	Now      func() time.Time
	Logger   *slog.Logger
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	r, cancel := ailimit.BoundRequest(w, r)
	defer cancel()
	// The same order and sentences as chat (contracts/ai-chat): sign-in,
	// then the allowance, then the body.
	userID, status := h.SignIn(r)
	if status != http.StatusOK {
		message := "Sign-in could not be verified"
		if status == http.StatusUnauthorized {
			message = "Sign in to use chat"
		}
		refuse(w, status, message)
		return
	}
	if h.Answerer == nil {
		// The page falls back to plain chat on this status.
		refuse(w, http.StatusServiceUnavailable, "Scout search is not set up")
		return
	}
	now := time.Now
	if h.Now != nil {
		now = h.Now
	}
	if wait := h.Limiter.Take(userID, now()); wait > 0 {
		w.Header().Set("Retry-After", strconv.Itoa(wait))
		refuse(w, http.StatusTooManyRequests, "Too many requests, please try again shortly")
		return
	}
	turns, problem, err := readRequest(http.MaxBytesReader(w, r.Body, maxRequestBytes))
	if err != nil {
		failed(h.Logger, "read_body", err)
		refuse(w, http.StatusBadRequest, "Invalid messages")
		return
	}
	if problem != "" {
		refuse(w, http.StatusBadRequest, problem)
		return
	}

	stream(w, h.Logger, func(emit func(Event)) error { return h.Answerer.Answer(r.Context(), turns, emit) })
}

// stream sends an answer one event to a line, each as soon as it is known.
func stream(w http.ResponseWriter, logger *slog.Logger, answer func(emit func(Event)) error) {
	w.Header().Set("Content-Type", "application/x-ndjson; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Accel-Buffering", "no") // ask proxies to pass lines on at once
	out := json.NewEncoder(w)
	flusher := http.NewResponseController(w)
	err := answer(func(e Event) {
		// A write fails only when the reader has gone; the context ends too.
		_ = out.Encode(e)
		_ = flusher.Flush()
	})
	if err != nil {
		failed(logger, "answer", err)
		_ = out.Encode(map[string]string{"type": "error", "error": sorry(err)})
	}
}

// sorry is what the reader is told. The cause goes to the log only.
func sorry(err error) string {
	switch {
	case errors.Is(err, ErrBusy):
		return "GitHub is limiting searches right now. Try again in a minute."
	case errors.Is(err, context.DeadlineExceeded), errors.Is(err, context.Canceled):
		return "GitHub took too long to answer. Try again."
	default:
		return "Scout could not search GitHub. Try again."
	}
}

// readRequest checks the messages by chat's rules and keeps the newest ones.
func readRequest(body io.Reader) (turns []llm.Message, problem string, err error) {
	raw, err := io.ReadAll(body)
	if err != nil {
		return nil, "", err
	}
	var request struct {
		Messages []struct{ Role, Content *string }
	}
	if err := json.Unmarshal(raw, &request); err != nil {
		return nil, "", err
	}
	if len(request.Messages) == 0 {
		return nil, "Messages array is required", nil
	}
	for _, m := range request.Messages {
		if m.Role == nil || m.Content == nil || *m.Role != "user" && *m.Role != "assistant" {
			return nil, "Invalid messages", nil
		}
		turns = append(turns, llm.Message{Role: *m.Role, Content: *m.Content})
	}
	last := turns[len(turns)-1]
	if last.Role != "user" {
		return nil, "Invalid messages", nil
	}
	if jscompat.UTF16Len(last.Content) > ailimit.ChatCharacters {
		return nil, "Message is too long", nil
	}
	return turns[max(0, len(turns)-maxTurns):], "", nil
}

func failed(logger *slog.Logger, stage string, err error) {
	if logger == nil {
		logger = slog.Default()
	}
	logger.Error("scout request failed", "stage", stage, "error", err)
}

func refuse(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}
