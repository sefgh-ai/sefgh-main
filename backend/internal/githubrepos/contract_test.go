package githubrepos

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"strings"
	"sync"
	"testing"
)

type fixtureCall struct {
	URL             string            `json:"wire_url"`
	Headers         map[string]string `json:"headers"`
	Status          int               `json:"status"`
	ResponseHeaders map[string]string `json:"response_headers"`
	Body            json.RawMessage   `json:"body"`
	RawBody         *string           `json:"raw_body"`
	RawBodyBase64   *string           `json:"raw_body_base64"`
	NetworkError    bool              `json:"network_error"`
}
type fixture struct {
	ID      string        `json:"id"`
	Route   string        `json:"route"`
	Request string        `json:"request"`
	Token   string        `json:"github_token"`
	Calls   []fixtureCall `json:"calls"`
	GoCalls []fixtureCall `json:"go_calls"`
	Expect  struct {
		Status     int             `json:"status"`
		Body       json.RawMessage `json:"body"`
		RetryAfter string          `json:"retry_after"`
	} `json:"expect"`
}

// replyBody returns the stub reply's bytes. raw_body_base64 carries bytes
// that are not valid UTF-8 and so cannot be written as a JSON string.
func (c fixtureCall) replyBody(t *testing.T) string {
	t.Helper()
	switch {
	case c.RawBodyBase64 != nil:
		decoded, err := base64.StdEncoding.DecodeString(*c.RawBodyBase64)
		if err != nil {
			t.Fatalf("raw_body_base64: %v", err)
		}
		return string(decoded)
	case c.RawBody != nil:
		return *c.RawBody
	}
	return string(c.Body)
}

// expectedCalls matches upstream requests to a fixture's calls. The first
// request must be the first call. The detail route then asks for the languages
// and the README together (R-295), so those two may arrive in either order. When
// the languages fail, the README may have been asked for already: that request,
// and no other, may come without being listed.
type expectedCalls struct {
	mu   sync.Mutex
	left []fixtureCall
	seen int
	// readme is the one request that may come unlisted, or empty.
	readme string
}

func expectCalls(tc fixture) *expectedCalls {
	e := &expectedCalls{left: append([]fixtureCall(nil), tc.Calls...)}
	if tc.Route == "detail" && len(tc.Calls) == 2 && strings.HasSuffix(tc.Calls[1].URL, "/languages") {
		e.readme = tc.Calls[0].URL + "/readme"
	}
	return e
}

// next returns the call for a request. optional means that it is the README of
// a detail whose languages fail, which has no recorded reply.
func (e *expectedCalls) next(t *testing.T, wireURL string) (call fixtureCall, optional, ok bool) {
	t.Helper()
	e.mu.Lock()
	defer e.mu.Unlock()
	e.seen++
	for i, call := range e.left {
		if call.URL == wireURL && (i == 0 || e.seen > 1) {
			e.left = append(e.left[:i:i], e.left[i+1:]...)
			return call, false, true
		}
	}
	if e.readme != "" && wireURL == e.readme && e.seen > 1 {
		e.readme = ""
		return fixtureCall{}, true, true
	}
	t.Errorf("unexpected upstream request %q; still expected: %d", wireURL, len(e.left))
	return fixtureCall{}, false, false
}

func (e *expectedCalls) done(t *testing.T) {
	t.Helper()
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, call := range e.left {
		t.Errorf("no upstream request for %q", call.URL)
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func loadFixtures(t *testing.T) []fixture {
	t.Helper()
	b, err := os.ReadFile("../../../contracts/github-repositories/cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var data struct {
		Version int       `json:"contract_version"`
		Cases   []fixture `json:"cases"`
	}
	if err = json.Unmarshal(b, &data); err != nil {
		t.Fatal(err)
	}
	if data.Version != 6 || len(data.Cases) == 0 {
		t.Fatal("no fixtures")
	}
	for index := range data.Cases {
		if data.Cases[index].GoCalls != nil {
			data.Cases[index].Calls = data.Cases[index].GoCalls
		}
	}
	return data.Cases
}

func TestContracts(t *testing.T) {
	for _, tc := range loadFixtures(t) {
		t.Run(tc.ID, func(t *testing.T) {
			calls := expectCalls(tc)
			transport := roundTripFunc(func(req *http.Request) (*http.Response, error) {
				want, optional, ok := calls.next(t, req.URL.Scheme+"://"+req.URL.Host+req.URL.RequestURI())
				if !ok || optional {
					return nil, errors.New("no recorded reply")
				}
				gotHeaders := map[string]string{}
				for k := range req.Header {
					gotHeaders[k] = req.Header.Get(k)
				}
				if !reflect.DeepEqual(gotHeaders, want.Headers) {
					t.Errorf("headers %v want %v", gotHeaders, want.Headers)
				}
				if want.NetworkError {
					return nil, errors.New("stub connection failed")
				}
				header := http.Header{}
				for k, v := range want.ResponseHeaders {
					header.Set(k, v)
				}
				body := want.replyBody(t)
				return &http.Response{StatusCode: want.Status, Header: header, Body: io.NopCloser(strings.NewReader(body)), Request: req}, nil
			})
			h := New(&http.Client{Transport: transport}, "https://api.github.com", tc.Token)
			mux := http.NewServeMux()
			h.Register(mux)
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, httptest.NewRequest("GET", tc.Request, nil))
			calls.done(t)
			if rec.Code != tc.Expect.Status {
				t.Errorf("status %d want %d", rec.Code, tc.Expect.Status)
			}
			var got, want any
			if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
				t.Fatalf("response %q: %v", rec.Body.String(), err)
			}
			if err := json.Unmarshal(tc.Expect.Body, &want); err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(got, want) {
				t.Errorf("body %s want %s", rec.Body.String(), tc.Expect.Body)
			}
			for k, v := range map[string]string{"Content-Type": "application/json", "Cache-Control": "", "Retry-After": tc.Expect.RetryAfter} {
				if rec.Header().Get(k) != v {
					t.Errorf("header %s = %q", k, rec.Header().Get(k))
				}
			}
		})
	}
}
