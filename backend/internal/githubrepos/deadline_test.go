package githubrepos

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// The detail route asks GitHub for the repository, then for its languages and
// README together. These tests give it a GitHub that never answers one of them,
// and check that the whole route still finishes on its own deadline.

// hangingOn never answers a request whose path ends in one of the given
// endings; it returns only when it is cancelled. Others are answered.
func hangingOn(calls *atomic.Int32, endings ...string) *http.Client {
	return &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		for _, ending := range endings {
			if strings.HasSuffix(r.URL.RequestURI(), ending) {
				<-r.Context().Done()
				return nil, r.Context().Err()
			}
		}
		body := `{"languages_url":"https://api.github.com/repos/octo/demo/languages","id":1,"name":"demo","full_name":"octo/demo","owner":{"login":"octo"},"html_url":"https://github.com/octo/demo"}`
		return &http.Response{StatusCode: 200, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	})}
}

func detailWithDeadline(client *http.Client, deadline time.Duration) (*httptest.ResponseRecorder, time.Duration) {
	h := New(client, defaultBaseURL, "")
	h.detailTimeout = deadline
	mux := http.NewServeMux()
	h.Register(mux)
	rec := httptest.NewRecorder()
	start := time.Now()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/github/repo/octo/demo", nil))
	return rec, time.Since(start)
}

func TestDetailStopsWaitingForAHungReadme(t *testing.T) {
	var calls atomic.Int32
	rec, took := detailWithDeadline(hangingOn(&calls, "/readme"), 60*time.Millisecond)

	// A README that cannot be fetched is not an error: the reply says null.
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || rec.Code != http.StatusOK {
		t.Fatalf("got %d %s, want 200 with JSON", rec.Code, rec.Body)
	}
	if readme, present := body["readme"]; !present || readme != nil {
		t.Errorf("readme = %v, want null", readme)
	}
	if took > 2*time.Second {
		t.Errorf("took %v; the route's own deadline was 60ms", took)
	}
	if calls.Load() != 3 {
		t.Errorf("calls = %d, want 3", calls.Load())
	}
}

func TestDetailStopsWaitingForAHungRepositoryCall(t *testing.T) {
	var calls atomic.Int32
	rec, took := detailWithDeadline(hangingOn(&calls, "/octo/demo"), 60*time.Millisecond)

	if rec.Code != http.StatusBadGateway {
		t.Errorf("status = %d, want 502", rec.Code)
	}
	if took > 2*time.Second {
		t.Errorf("took %v; the route's own deadline was 60ms", took)
	}
}

// R-295: the languages and the README are asked for together, once the
// repository has answered. Each is held here until the other has arrived, so a
// route that asks for one after the other never gets either.
func TestDetailAsksForLanguagesAndReadmeTogether(t *testing.T) {
	var answered atomic.Bool
	arrived := map[string]chan struct{}{"/languages": make(chan struct{}), "/readme": make(chan struct{})}
	client := &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		reply := func(body string) (*http.Response, error) {
			return &http.Response{StatusCode: 200, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
		}
		mine, other, body := "/languages", "/readme", `{"Go":1}`
		switch {
		case strings.HasSuffix(r.URL.RequestURI(), "/octo/demo"):
			defer answered.Store(true)
			return reply(`{"languages_url":"https://api.github.com/repos/octo/demo/languages","id":1,"name":"demo","full_name":"octo/demo","owner":{"login":"octo"},"html_url":"https://github.com/octo/demo"}`)
		case strings.HasSuffix(r.URL.RequestURI(), "/readme"):
			mine, other, body = "/readme", "/languages", "# Demo"
		}
		if !answered.Load() {
			t.Errorf("%s was asked for before the repository answered", mine)
		}
		close(arrived[mine])
		select {
		case <-arrived[other]:
			return reply(body)
		case <-r.Context().Done():
			return nil, r.Context().Err()
		}
	})}
	rec, _ := detailWithDeadline(client, 2*time.Second)
	var body struct {
		Languages map[string]int `json:"languages"`
		Readme    string         `json:"readme"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || rec.Code != http.StatusOK || body.Languages["Go"] != 1 || body.Readme != "# Demo" {
		t.Fatalf("got %d %s", rec.Code, rec.Body)
	}
}

// When the languages fail the answer is a 502 whatever the README says, so the
// route does not wait for it, and leaves no request behind.
func TestDetailDropsTheReadmeWhenLanguagesFail(t *testing.T) {
	reading, dropped := make(chan struct{}), make(chan struct{})
	client := &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		body := `{"languages_url":"https://api.github.com/repos/octo/demo/languages","id":1,"name":"demo","full_name":"octo/demo","owner":{"login":"octo"},"html_url":"https://github.com/octo/demo"}`
		switch {
		case strings.HasSuffix(r.URL.RequestURI(), "/readme"):
			close(reading)
			<-r.Context().Done()
			close(dropped)
			return nil, r.Context().Err()
		case strings.HasSuffix(r.URL.RequestURI(), "/languages"):
			<-reading
			body = "not json"
		}
		return &http.Response{StatusCode: 200, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	})}
	rec, took := detailWithDeadline(client, 5*time.Second)
	if rec.Code != http.StatusBadGateway {
		t.Errorf("status = %d, want 502", rec.Code)
	}
	if took > 2*time.Second {
		t.Errorf("took %v; it waited for the README", took)
	}
	select {
	case <-dropped:
	default:
		t.Error("the README request outlived the reply")
	}
}

func TestDetailStopsWaitingForAHungLanguagesCall(t *testing.T) {
	var calls atomic.Int32
	rec, took := detailWithDeadline(hangingOn(&calls, "/languages"), 60*time.Millisecond)

	// Unlike the README, a transport failure during languages is a 502.
	if rec.Code != http.StatusBadGateway {
		t.Errorf("status = %d, want 502", rec.Code)
	}
	if took > 2*time.Second {
		t.Errorf("took %v; the route's own deadline was 60ms", took)
	}
}

// With the real settings the whole route is bounded by DetailTimeout, not by
// three separate call timeouts added together.
func TestDetailDeadlineIsShorterThanThreeCallTimeouts(t *testing.T) {
	if DetailTimeout >= 3*upstreamTimeout {
		t.Errorf("DetailTimeout %v does not shorten three calls of %v", DetailTimeout, upstreamTimeout)
	}
	if DetailTimeout <= upstreamTimeout {
		t.Errorf("DetailTimeout %v leaves no room for a second call of %v", DetailTimeout, upstreamTimeout)
	}
	if got := New(nil, "", "").detailTimeout; got != DetailTimeout {
		t.Errorf("New sets detailTimeout to %v, want DetailTimeout", got)
	}
}
