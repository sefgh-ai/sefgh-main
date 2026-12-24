package scout

import (
	"strings"
	"testing"
)

func TestShorten(t *testing.T) {
	for _, test := range []struct{ in, want string }{
		{"Short enough", "Short enough"},
		{"Bring projects together. AppFlowy is the workspace where you achieve more. The leading open source one.", "Bring projects together. AppFlowy is the workspace where you achieve more."},
		{"A single sentence that goes on and on without any full stop until it is far too long to show in a list", "A single sentence that goes on and on without any full stop until it is far too…"},
		{strings.Repeat("字", 60), strings.Repeat("字", 26) + "…"},
	} {
		if got := shorten(test.in, 80); got != test.want {
			t.Errorf("got %q, want %q", got, test.want)
		}
	}
	if got := sentence(shorten("One two three four", 9)); got != "One two…" {
		t.Errorf("got %q", got)
	}
}

// The site shows numbers in Indian units everywhere (R-053). The same cases
// as formatCompactNumber in src/lib/utils/formatters.js.
func TestCompactFollowsTheSite(t *testing.T) {
	for n, want := range map[int]string{0: "0", 999: "999", 1000: "1K", 1234: "1.2K", 99999: "99.9K", 100000: "1L", 123781: "1.2L", 12345678: "1.2Cr"} {
		if got := compact(n); got != want {
			t.Errorf("%d: got %s, want %s", n, got, want)
		}
	}
}

// Every offer to narrow a search has to be understood as one.
func TestOffersAreUnderstood(t *testing.T) {
	before := Understand("self-hosted photo backup")
	for _, offer := range []string{"Only Go projects", "Only TypeScript projects", "Only C++ projects", "Only permissive licences", "Only actively maintained ones", "Show lesser-known ones"} {
		after := before.Follow(Understand(offer))
		if strings.Join(after.Terms, " ") != "photo backup" || !after.constrained() {
			t.Errorf("%q was read as %+v", offer, Understand(offer))
		}
	}
}
