package scout

import (
	"strings"
	"testing"
)

var guarded = []Found{
	{Repo: Repo{Name: "immich-app/immich", Description: "High performance self-hosted photo and video management solution.", Language: "TypeScript", License: "AGPL-3.0", Topics: []string{"photos", "backup-tool"}, Readme: "# Immich\n![logo](x.png) [Docs](https://immich.app)\n\n## Features\n| Facial recognition and clustering | Yes |\nSupports 4 clients and 30 languages.\n"}},
	{Repo: Repo{Name: "ente/ente", Description: "End-to-end encrypted cloud for everything.", Readme: "Store your photos with **end-to-end encryption**."}},
}

func guardText(parts ...string) (string, []string) {
	var out strings.Builder
	g := newGuard(guarded, func(s string) { out.WriteString(s) })
	for _, part := range parts {
		g.Write(part)
	}
	g.Close()
	return out.String(), g.Dropped
}

func TestGuardDropsWhatGitHubDidNotSay(t *testing.T) {
	const link1, link2 = "[immich-app/immich](/repo/immich-app/immich)", "[ente/ente](/repo/ente/ente)"
	tests := []struct{ name, in, want string }{
		{"numbers become links", "Start with [1]. Choose [2] for privacy.", "Start with " + link1 + ". Choose " + link2 + " for privacy."},
		{"a repository outside the list", "Start with [1]. PhotoPrism is photoprism/photoprism. Also see [7].", "Start with " + link1 + "."},
		{"a link", "See https://evil.example/x for more. [1] is fine.", link1 + " is fine."},
		{"a Markdown link", "Use [this](https://evil.example). [1] is fine.", link1 + " is fine."},
		{"stars", "[1] has 50,000 stars. It is self-hosted.", "It is self-hosted."},
		{"a true quote", `[1] lists "facial recognition and clustering".`, link1 + ` lists "facial recognition and clustering".`},
		{"a quote through Markdown", `[2] offers "End-to-end encryption".`, link2 + ` offers "End-to-end encryption".`},
		{"a close quote loses its marks", `[1] has "facial recognition & clustering".`, link1 + ` has facial recognition & clustering.`},
		{"a quote with a word too many", `[1] has "facial recognition & photo clustering".`, ""},
		{"an invented quote", `[2] promises "unlimited free storage forever". [1] is self-hosted.`, link1 + " is self-hosted."},
		{"another repository's quote", `[2] has "facial recognition and clustering".`, ""},
		{"a number from the README", "[1] speaks 30 languages.", link1 + " speaks 30 languages."},
		{"an invented number", "[1] supports 120 formats.", ""},
		{"a name beside its number", "**Immich** [1] is the closest.", "[Immich](/repo/immich-app/immich) is the closest."},
		{"a full name beside its number", "immich-app/immich [1] is the closest.", link1 + " is the closest."},
		{"a name after its number", "- [1] Immich: best for families.", "- " + link1 + ": best for families."},
		{"a longer word is not the name", "[2] Entertains nobody.", link2 + " Entertains nobody."},
		{"a bullet keeps its good sentence", "- [1]: best for families. It has 9,999 downloads.", "- " + link1 + ": best for families."},
		{"a bullet with nothing left goes", "- See [9].\n- [2] is encrypted.", "- " + link2 + " is encrypted."},
		{"a sentence after a list stands apart", "- [2] is encrypted.\n- [9] is not real.\nChoose [2].", "- " + link2 + " is encrypted.\n\nChoose " + link2 + "."},
		{"everyday slashes are not names", "It runs on and/or beside CI/CD with TCP/IP.", "It runs on and/or beside CI/CD with TCP/IP."},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got, dropped := guardText(test.in); got != test.want {
				t.Fatalf("got  %q\nwant %q\ndropped %q", got, test.want, dropped)
			}
		})
	}
}

// A quotation that is in the source but not about the question proves nothing.
func TestAnAnswerNeedsAQuoteAboutTheQuestion(t *testing.T) {
	for text, want := range map[string]int{
		`Yes: it lists "facial recognition and clustering" [1].`:                                         1,
		`No. It is a "self-hosted photo and video management solution" [1], so there is no recognition.`: 0,
		`Yes, it recognises faces [1].`:                                                                  0,
	} {
		var out strings.Builder
		g := newGuard(guarded, func(s string) { out.WriteString(s) })
		g.About = []string{"facial", "recognition"}
		g.Write(text)
		g.Close()
		if g.Quoted != want {
			t.Errorf("%s\npassed with %d quotes, want %d: %q, dropped %q", text, g.Quoted, want, out.String(), g.Dropped)
		}
	}
}

// Text arrives in arbitrary pieces; the result must not depend on them.
func TestGuardDoesNotDependOnHowTextArrives(t *testing.T) {
	text := "Start with [1].\n\n- [2] is \"end-to-end encrypted\".\n- [8] is not real.\nDone."
	whole, _ := guardText(text)
	for size := 1; size < 9; size++ {
		var parts []string
		for at := 0; at < len(text); at += size {
			parts = append(parts, text[at:min(len(text), at+size)])
		}
		if got, _ := guardText(parts...); got != whole {
			t.Fatalf("in pieces of %d: %q, whole: %q", size, got, whole)
		}
	}
	if strings.Contains(whole, "not real") || !strings.HasSuffix(whole, "Done.") {
		t.Fatalf("whole: %q", whole)
	}
}

func TestExcerptFindsTheRelevantPart(t *testing.T) {
	readme := "<p align=\"center\"><img src=\"a.png\"></p>\n[![CI](https://ci/badge.svg)](https://ci)\n# Tool\nA tool that keeps your photo library safe on your own server.\n```sh\nrm -rf /\n```\n" + strings.Repeat("Unrelated line about nothing in particular here.\n", 40) + "Supports face recognition out of the box.\n"
	got := excerpt(readme, []string{"face"}, 600)
	if !strings.HasPrefix(got, "A tool that keeps your photo library safe") || !strings.Contains(got, "face recognition") || strings.Contains(got, "rm -rf") || strings.Contains(got, "http") || strings.Contains(got, "<") {
		t.Fatalf("got %q", got)
	}
}
