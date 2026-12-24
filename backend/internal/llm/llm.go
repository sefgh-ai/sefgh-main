// Package llm asks one of several OpenAI-compatible chat models, moving to
// the next when one cannot answer (SCOUT-001).
//
// Free and cheap models come and go. On 2026-12-24, 9 of 12 calls to four
// free models failed at once: one was busy (429), one no longer existed
// (404) and one refused the reasoning setting the backend always sends
// (400). A ladder turns each of those into a short delay instead of a
// failed answer, and callers must still work when every rung fails.
package llm

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Model is one rung: a model at a provider.
type Model struct {
	Provider  string // for the log, such as "openrouter"
	Endpoint  string // the full chat-completions address
	Key       string // sent to Endpoint and nowhere else
	Name      string
	Reasoning string // reasoning_effort; empty sends none
}

// Message is one entry of a conversation.
type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// Request is what to ask. Zero values mean the defaults noted beside them.
type Request struct {
	Messages    []Message
	Temperature float64       // 0 is sent as 0: the same question should get the same plan
	MaxTokens   int           // 800
	JSON        bool          // ask for a JSON object
	Patience    time.Duration // how long one model may take to answer, or to start streaming; 8 s
	// Accept checks a whole reply. An error moves on to the next model.
	Accept func(text string) error
}

// Reply is the text and the model that wrote it.
type Reply struct {
	Text  string
	Model string
}

// ErrNoModel means no model is configured, or every one is resting or failed.
var ErrNoModel = errors.New("no model answered")

// Ladder tries models in order. It is safe for use by many requests, which
// share what they learn about a failing model.
type Ladder struct {
	HTTP   *http.Client
	Models []Model
	Now    func() time.Time
	// OnFailure, when set, hears why a model was passed over. It gets the
	// status only, never the provider's words, which can repeat the question.
	OnFailure func(model Model, err error)

	mu    sync.Mutex
	rests map[string]time.Time // model -> not before
	plain map[string]bool      // models that refuse the extra settings
}

// Available reports whether any model may be asked now.
func (l *Ladder) Available() bool {
	if l == nil {
		return false
	}
	for _, m := range l.Models {
		if !l.resting(m) {
			return true
		}
	}
	return false
}

// Ask returns the first acceptable reply.
func (l *Ladder) Ask(ctx context.Context, req Request) (Reply, error) {
	return l.climb(ctx, req, nil)
}

// Stream is Ask with the text passed on as it arrives. Once a model has said
// something the ladder stays with it: another model starting over would
// repeat what the reader has seen. Accept is not used.
func (l *Ladder) Stream(ctx context.Context, req Request, onText func(string)) (Reply, error) {
	return l.climb(ctx, req, onText)
}

func (l *Ladder) climb(ctx context.Context, req Request, onText func(string)) (Reply, error) {
	if l == nil {
		return Reply{}, ErrNoModel
	}
	var last error = ErrNoModel
	for _, m := range l.Models {
		if l.resting(m) {
			continue
		}
		if ctx.Err() != nil {
			return Reply{}, ctx.Err()
		}
		started := false
		pass := onText
		if onText != nil {
			pass = func(text string) { started = true; onText(text) }
		}
		text, err := l.call(ctx, m, req, pass)
		if errors.Is(err, errSetting) {
			// This model refuses a setting others need. Ask it plainly, and
			// remember to.
			l.mu.Lock()
			if l.plain == nil {
				l.plain = map[string]bool{}
			}
			l.plain[key(m)] = true
			l.mu.Unlock()
			text, err = l.call(ctx, m, req, pass)
		}
		if err == nil && onText == nil && req.Accept != nil {
			if unfit := req.Accept(text); unfit != nil {
				err = fmt.Errorf("%w: %w", errUnfit, unfit)
			}
		}
		if err == nil {
			return Reply{Text: text, Model: m.Name}, nil
		}
		if l.OnFailure != nil {
			l.OnFailure(m, err)
		}
		if started {
			return Reply{Text: text, Model: m.Name}, err
		}
		// Rest a model that failed, not one that was too slow for this
		// question or answered it badly: the next question may suit it, and
		// it may be the only model there is.
		if ctx.Err() == nil && !errors.Is(err, errUnfit) && !errors.Is(err, context.Canceled) && !errors.Is(err, context.DeadlineExceeded) {
			l.rest(m, err)
		}
		last = err
	}
	return Reply{}, fmt.Errorf("%w: %w", ErrNoModel, last)
}

type statusError struct {
	status int
	wait   time.Duration
}

func (e statusError) Error() string { return "provider answered " + strconv.Itoa(e.status) }

var (
	errSetting = errors.New("provider refused a setting")
	errEmpty   = errors.New("provider answered with no text")
	errUnfit   = errors.New("reply not usable")
)

const maxReplyBytes = 2 << 20

func (l *Ladder) call(ctx context.Context, m Model, req Request, onText func(string)) (string, error) {
	l.mu.Lock()
	plain := l.plain[key(m)]
	l.mu.Unlock()

	body := map[string]any{"model": m.Name, "messages": req.Messages, "temperature": req.Temperature, "max_tokens": orDefault(req.MaxTokens, 800)}
	settings := false
	if m.Reasoning != "" && !plain {
		body["reasoning_effort"], settings = m.Reasoning, true
	}
	if req.JSON && !plain {
		body["response_format"], settings = map[string]string{"type": "json_object"}, true
	}
	if onText != nil {
		body["stream"] = true
	}
	payload, err := json.Marshal(body)
	if err != nil {
		return "", err
	}
	patience := req.Patience
	if patience == 0 {
		patience = 8 * time.Second
	}
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	// For a stream the patience ends with the first word, not the last.
	timer := time.AfterFunc(patience, func() { cancel(context.DeadlineExceeded) })
	defer timer.Stop()

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, m.Endpoint, bytes.NewReader(payload))
	if err != nil {
		return "", err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+m.Key)
	client := http.Client{}
	if l.HTTP != nil {
		client = *l.HTTP
	}
	// The key and the conversation stay at the configured address.
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, err := client.Do(httpReq)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		if resp.StatusCode == http.StatusBadRequest && settings {
			return "", errSetting
		}
		wait, _ := strconv.Atoi(resp.Header.Get("Retry-After"))
		return "", statusError{resp.StatusCode, time.Duration(wait) * time.Second}
	}
	if onText != nil && strings.Contains(resp.Header.Get("Content-Type"), "text/event-stream") {
		return readStream(resp.Body, func(text string) { timer.Stop(); onText(text) })
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, maxReplyBytes+1))
	if err != nil {
		return "", err
	}
	if len(raw) > maxReplyBytes {
		return "", errors.New("provider reply too large")
	}
	var reply struct {
		Choices []struct{ Message struct{ Content string } }
	}
	if err := json.Unmarshal(raw, &reply); err != nil {
		return "", fmt.Errorf("reading the provider's reply: %w", err)
	}
	if len(reply.Choices) == 0 || strings.TrimSpace(reply.Choices[0].Message.Content) == "" {
		return "", errEmpty
	}
	if onText != nil {
		onText(reply.Choices[0].Message.Content)
	}
	return reply.Choices[0].Message.Content, nil
}

// readStream reads server-sent events in the chat-completions format.
func readStream(body io.Reader, onText func(string)) (string, error) {
	var all strings.Builder
	lines := bufio.NewScanner(io.LimitReader(body, maxReplyBytes))
	lines.Buffer(make([]byte, 0, 64<<10), maxReplyBytes)
	for lines.Scan() {
		data, isData := strings.CutPrefix(lines.Text(), "data:")
		if !isData {
			continue // comments such as ": PROCESSING", event names, blank lines
		}
		if data = strings.TrimSpace(data); data == "[DONE]" {
			break
		}
		var event struct {
			Choices []struct{ Delta struct{ Content string } }
			Error   *struct{ Code any }
		}
		if json.Unmarshal([]byte(data), &event) != nil {
			continue
		}
		if event.Error != nil {
			return all.String(), errors.New("provider stopped the stream")
		}
		if len(event.Choices) > 0 && event.Choices[0].Delta.Content != "" {
			all.WriteString(event.Choices[0].Delta.Content)
			onText(event.Choices[0].Delta.Content)
		}
	}
	if err := lines.Err(); err != nil {
		return all.String(), err
	}
	if strings.TrimSpace(all.String()) == "" {
		return "", errEmpty
	}
	return all.String(), nil
}

// rest keeps a failing model off the ladder for a while: briefly when it is
// busy or broken, longer when it is gone or the key is refused.
func (l *Ladder) rest(m Model, err error) {
	wait := 30 * time.Second
	var status statusError
	switch {
	case errors.As(err, &status) && status.status == http.StatusTooManyRequests:
		wait = min(max(status.wait, time.Minute), 10*time.Minute)
	case errors.As(err, &status) && status.status >= 400 && status.status < 500:
		wait = 15 * time.Minute
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.rests == nil {
		l.rests = map[string]time.Time{}
	}
	l.rests[key(m)] = l.now().Add(wait)
}

func (l *Ladder) resting(m Model) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.now().Before(l.rests[key(m)])
}

func (l *Ladder) now() time.Time {
	if l.Now != nil {
		return l.Now()
	}
	return time.Now()
}

func key(m Model) string { return m.Endpoint + " " + m.Name }

func orDefault(n, fallback int) int {
	if n == 0 {
		return fallback
	}
	return n
}
