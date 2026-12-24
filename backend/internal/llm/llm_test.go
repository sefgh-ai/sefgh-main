package llm

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// provider is a stand-in chat-completions service. Each model name has its
// own behaviour; calls are recorded as "model" or "model+settings".
type provider struct {
	mu    sync.Mutex
	calls []string
	reply map[string]func(w http.ResponseWriter, body map[string]any)
}

func (p *provider) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	raw, _ := io.ReadAll(r.Body)
	var body map[string]any
	json.Unmarshal(raw, &body)
	name, _ := body["model"].(string)
	call := name
	if body["reasoning_effort"] != nil || body["response_format"] != nil {
		call += "+settings"
	}
	p.mu.Lock()
	p.calls = append(p.calls, call)
	p.mu.Unlock()
	p.reply[name](w, body)
}

func (p *provider) take() string {
	p.mu.Lock()
	defer p.mu.Unlock()
	out := strings.Join(p.calls, " ")
	p.calls = nil
	return out
}

func says(text string) func(http.ResponseWriter, map[string]any) {
	return func(w http.ResponseWriter, _ map[string]any) {
		json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]any{"content": text}}}})
	}
}

func answers(status int, headers ...string) func(http.ResponseWriter, map[string]any) {
	return func(w http.ResponseWriter, _ map[string]any) {
		for i := 0; i+1 < len(headers); i += 2 {
			w.Header().Set(headers[i], headers[i+1])
		}
		w.WriteHeader(status)
	}
}

func ladder(t *testing.T, p *provider, names ...string) (*Ladder, *time.Time) {
	t.Helper()
	server := httptest.NewServer(p)
	t.Cleanup(server.Close)
	clock := time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)
	l := &Ladder{Now: func() time.Time { return clock }}
	for _, name := range names {
		l.Models = append(l.Models, Model{Endpoint: server.URL, Key: "k", Name: name, Reasoning: "none"})
	}
	return l, &clock
}

var hello = Request{Messages: []Message{{Role: "user", Content: "hello"}}}

// The three failures seen on 2026-12-24, in one ladder.
func TestABusyAGoneAndAStubbornModelStillGetAnAnswer(t *testing.T) {
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){
		"busy": answers(429), "gone": answers(404),
		"stubborn": func(w http.ResponseWriter, body map[string]any) {
			if body["reasoning_effort"] != nil {
				w.WriteHeader(400)
				return
			}
			says("fine")(w, body)
		},
	}}
	l, clock := ladder(t, p, "busy", "gone", "stubborn")
	reply, err := l.Ask(context.Background(), hello)
	if err != nil || reply.Text != "fine" || reply.Model != "stubborn" {
		t.Fatalf("got %+v, %v", reply, err)
	}
	if got := p.take(); got != "busy+settings gone+settings stubborn+settings stubborn" {
		t.Fatalf("calls: %s", got)
	}
	// What was learned is kept: the failing models rest, and the stubborn
	// one is asked plainly from the start.
	if _, err := l.Ask(context.Background(), hello); err != nil {
		t.Fatal(err)
	}
	if got := p.take(); got != "stubborn" {
		t.Fatalf("second time: %s", got)
	}
	// A busy model is tried again after a minute, a gone one after fifteen.
	*clock = clock.Add(61 * time.Second)
	l.Ask(context.Background(), hello)
	if got := p.take(); got != "busy+settings stubborn" {
		t.Fatalf("after a minute: %s", got)
	}
	*clock = clock.Add(15 * time.Minute)
	l.Ask(context.Background(), hello)
	if got := p.take(); got != "busy+settings gone+settings stubborn" {
		t.Fatalf("after fifteen: %s", got)
	}
}

func TestAnUnacceptableReplyMovesOn(t *testing.T) {
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){"chatty": says("Sure! Here you go"), "exact": says(`{"ok":true}`), "empty": says("  ")}}
	l, _ := ladder(t, p, "empty", "chatty", "exact")
	req := hello
	req.Accept = func(text string) error {
		if !json.Valid([]byte(text)) {
			return errors.New("not JSON")
		}
		return nil
	}
	reply, err := l.Ask(context.Background(), req)
	if err != nil || reply.Model != "exact" {
		t.Fatalf("got %+v, %v", reply, err)
	}
}

// Found in a browser on 2026-12-24: a plan that was not usable, or came too
// late, put the only model to rest, and the answer went out without it.
func TestTheOnlyModelStaysAfterABadOrLateReply(t *testing.T) {
	// The provider is still busy with the late reply when the test goes on.
	var slow atomic.Bool
	slow.Store(true)
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){"only": func(w http.ResponseWriter, body map[string]any) {
		if slow.Load() {
			time.Sleep(150 * time.Millisecond)
		}
		says("plain words")(w, body)
	}}}
	l, _ := ladder(t, p, "only")
	late := hello
	late.Patience = 20 * time.Millisecond
	if _, err := l.Ask(context.Background(), late); !errors.Is(err, ErrNoModel) || !l.Available() {
		t.Fatalf("after a late reply: %v, available %t", err, l.Available())
	}
	slow.Store(false)
	picky := hello
	picky.Accept = func(string) error { return errors.New("not a plan") }
	if _, err := l.Ask(context.Background(), picky); !errors.Is(err, ErrNoModel) || !l.Available() {
		t.Fatalf("after an unusable reply: %v, available %t", err, l.Available())
	}
	if reply, err := l.Ask(context.Background(), hello); err != nil || reply.Text != "plain words" {
		t.Fatalf("got %+v, %v", reply, err)
	}
}

func TestWhenEveryModelFailsTheCallerIsTold(t *testing.T) {
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){"a": answers(500), "b": answers(401)}}
	l, _ := ladder(t, p, "a", "b")
	if _, err := l.Ask(context.Background(), hello); !errors.Is(err, ErrNoModel) {
		t.Fatalf("got %v", err)
	}
	if l.Available() {
		t.Fatal("both models should be resting")
	}
	if _, err := (*Ladder)(nil).Ask(context.Background(), hello); !errors.Is(err, ErrNoModel) {
		t.Fatalf("no ladder: %v", err)
	}
}

func TestASlowModelIsPassedOver(t *testing.T) {
	release := make(chan struct{})
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){
		"slow": func(http.ResponseWriter, map[string]any) { <-release }, "quick": says("here"),
	}}
	l, _ := ladder(t, p, "slow", "quick")
	t.Cleanup(func() { close(release) })
	req := hello
	req.Patience = 50 * time.Millisecond
	reply, err := l.Ask(context.Background(), req)
	if err != nil || reply.Model != "quick" {
		t.Fatalf("got %+v, %v", reply, err)
	}
}

func stream(parts ...string) func(http.ResponseWriter, map[string]any) {
	return func(w http.ResponseWriter, _ map[string]any) {
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, ": PROCESSING\n\n")
		for _, part := range parts {
			if part == "!" {
				io.WriteString(w, "data: {\"error\":{\"code\":502}}\n\n")
				return
			}
			raw, _ := json.Marshal(map[string]any{"choices": []any{map[string]any{"delta": map[string]any{"content": part}}}})
			io.WriteString(w, "data: "+string(raw)+"\n\n")
		}
		io.WriteString(w, "data: [DONE]\n\n")
	}
}

func TestStreamPassesTextOnAsItArrives(t *testing.T) {
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){"gone": answers(404), "talks": stream("one ", "two")}}
	l, _ := ladder(t, p, "gone", "talks")
	var heard []string
	reply, err := l.Stream(context.Background(), hello, func(text string) { heard = append(heard, text) })
	if err != nil || reply.Text != "one two" || strings.Join(heard, "|") != "one |two" {
		t.Fatalf("got %+v %q, %v", reply, heard, err)
	}
}

// A second model must not start over after the first has been heard.
func TestAStreamThatBreaksIsNotRestarted(t *testing.T) {
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){"breaks": stream("one ", "!"), "other": stream("uno")}}
	l, _ := ladder(t, p, "breaks", "other")
	var heard string
	reply, err := l.Stream(context.Background(), hello, func(text string) { heard += text })
	if err == nil || heard != "one " || reply.Text != "one " {
		t.Fatalf("got %+v, heard %q, %v", reply, heard, err)
	}
}

func TestTheKeyDoesNotFollowARedirect(t *testing.T) {
	var leaked bool
	elsewhere := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { leaked = true }))
	defer elsewhere.Close()
	p := &provider{reply: map[string]func(http.ResponseWriter, map[string]any){"moved": answers(307, "Location", elsewhere.URL)}}
	l, _ := ladder(t, p, "moved")
	if _, err := l.Ask(context.Background(), hello); err == nil || leaked {
		t.Fatalf("err %v, leaked %t", err, leaked)
	}
}
