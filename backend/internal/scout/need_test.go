package scout

import (
	"reflect"
	"testing"
)

func TestUnderstand(t *testing.T) {
	tests := []struct {
		text string
		want Need
	}{
		{"Go library for building actor-based programs", Need{Kind: Find, Terms: []string{"actor"}, Form: "library", Languages: []string{"Go"}}},
		{"I need a rate limiter for Express with Redis support", Need{Kind: Find, Terms: []string{"rate", "limiter", "express", "redis"}}},
		{"a full-stack Next.js starter with auth", Need{Kind: Find, Terms: []string{"full-stack", "next.js", "auth"}, Form: "template"}},
		{"lightweight alternative to Redis for embedded Go apps", Need{Kind: Alternative, Anchor: "Redis", Terms: []string{"embedded"}, Form: "app", Languages: []string{"Go"}, Wishes: []string{"lightweight"}}},
		{"open source alternative to Google Photos that works offline", Need{Kind: Alternative, Anchor: "Google Photos", Terms: []string{"offline"}}},
		{"notion alternative, self-hosted", Need{Kind: Alternative, Anchor: "notion", Form: "app"}},
		{"something like Postman but not Electron", Need{Kind: Alternative, Anchor: "Postman", Avoid: []string{"electron"}}},
		{"python pdf parser, MIT licensed, at least 1k stars", Need{Kind: Find, Terms: []string{"pdf", "parser"}, Languages: []string{"Python"}, License: "MIT", MinStars: 1000}},
		{"actively maintained kanban board without GPL", Need{Kind: Find, Terms: []string{"kanban", "board"}, NotLicense: "copyleft", Maintained: true, Wishes: []string{"actively", "maintained"}}},
		{"hidden gems for terminal productivity", Need{Kind: Find, Terms: []string{"terminal", "productivity"}, Gems: true, Wishes: []string{"hidden", "gems"}}},
		{"Go library to help make your application more secure", Need{Kind: Find, Terms: []string{"secure"}, Form: "library", Languages: []string{"Go"}, Wishes: []string{"secure"}}},
		{"a game engine built with C++ and Lua", Need{Kind: Find, Terms: []string{"game", "engine"}, Languages: []string{"C++", "Lua"}}},
		{"a Go parser written in Go", Need{Kind: Find, Terms: []string{"parser"}, Languages: []string{"Go"}}},
		// Phrases that lose a word when they are taken apart (R-333).
		{"user interface library for Python", Need{Kind: Find, Terms: []string{"user-interface"}, Form: "library", Languages: []string{"Python"}}},
		{"search engine for documents", Need{Kind: Find, Terms: []string{"search-engine", "documents"}}},
		{"full text search for Postgres", Need{Kind: Find, Terms: []string{"full-text-search", "postgres"}}},
		{"full-text search", Need{Kind: Find, Terms: []string{"full-text-search"}}},
		{"error handling library for Go", Need{Kind: Find, Terms: []string{"error-handling"}, Form: "library", Languages: []string{"Go"}}},
		{"package managers for C++", Need{Kind: Find, Terms: []string{"package-manager"}, Languages: []string{"C++"}}},
		{"template engine for Rust", Need{Kind: Find, Terms: []string{"template-engine"}, Languages: []string{"Rust"}}},
		{"help desk software", Need{Kind: Find, Terms: []string{"help-desk"}, Form: "app"}},
		// The same words, where they are only glue, or the other word is enough.
		{"user authentication for Express", Need{Kind: Find, Terms: []string{"authentication", "express"}}},
		{"search for a photo gallery users can manage", Need{Kind: Find, Terms: []string{"photo", "gallery"}}},
		{"a package for reading csv files", Need{Kind: Find, Terms: []string{"csv", "files"}, Form: "library"}},
		{"popular Rust projects", Need{Kind: Find, Languages: []string{"Rust"}, Wishes: []string{"popular"}}},
		// Words that are also languages, and are not here.
		{"tools to go through log files", Need{Kind: Find, Terms: []string{"log", "files"}}},
		{"a swift way to deploy containers", Need{Kind: Find, Terms: []string{"deploy", "containers"}, Languages: []string{"Swift"}}},
		// Named repositories.
		{"is immich-app/immich safe to use?", Need{Kind: About, Names: []string{"immich-app/immich"}}},
		{"https://github.com/pallets/flask/ what licence", Need{Kind: About, Names: []string{"pallets/flask"}}},
		{"compare zod and yup", Need{Kind: Compare, Names: []string{"zod", "yup"}}},
		{"redux vs zustand vs jotai", Need{Kind: Compare, Names: []string{"redux", "zustand", "jotai"}}},
		{"facebook/react or vuejs/core?", Need{Kind: Compare, Names: []string{"facebook/react", "vuejs/core"}}},
		{"a client/server chat app", Need{Kind: Find, Terms: []string{"server", "chat"}, Form: "app"}},
		{"compare two state-management libraries", Need{Kind: Find, Terms: []string{"state-management"}, Form: "library"}},
		{"explain how a repository is structured", Need{Kind: Which}},
		{"explain how facebook/react is structured", Need{Kind: About, Names: []string{"facebook/react"}}},
		// Not a search.
		{"hi", Need{Kind: Talk}},
		{"thanks!", Need{Kind: Talk}},
		{"what is a monad?", Need{Kind: Talk, Terms: []string{"monad"}}},
		{"", Need{Kind: Talk}},
	}
	for _, test := range tests {
		t.Run(test.text, func(t *testing.T) {
			got := Understand(test.text)
			test.want.Text, test.want.Pairs = got.Text, got.Pairs
			if !reflect.DeepEqual(got, test.want) {
				t.Fatalf("\ngot  %+v\nwant %+v", got, test.want)
			}
		})
	}
}

func TestFollowKeepsTheSubject(t *testing.T) {
	first := Understand("self-hosted photo backup")
	for _, test := range []struct {
		say   string
		check func(Need) bool
	}{
		{"in Rust instead", func(n Need) bool { return reflect.DeepEqual(n.Languages, []string{"Rust"}) }},
		{"only MIT", func(n Need) bool { return n.License == "MIT" }},
		{"something more popular, over 5k stars", func(n Need) bool { return n.MinStars == 5000 }},
		{"without docker", func(n Need) bool { return reflect.DeepEqual(n.Avoid, []string{"docker"}) }},
	} {
		got := first.Follow(Understand(test.say))
		if !reflect.DeepEqual(got.Terms, first.Terms) || !test.check(got) {
			t.Errorf("%q: got %+v", test.say, got)
		}
	}
	if got := first.Follow(Understand("a markdown editor for React")); reflect.DeepEqual(got.Terms, first.Terms) {
		t.Errorf("a new subject must stand alone: %+v", got)
	}
}

func TestSameWord(t *testing.T) {
	for _, pair := range [][2]string{{"parser", "parsing"}, {"visualizing", "visualization"}, {"serialize", "serialization"}, {"monitoring", "monitor"}, {"logging", "log"}, {"databases", "database"}, {"configure", "configuration"}, {"images", "image"}, {"processes", "process"}, {"scheduler", "schedule"}} {
		if !sameWord(pair[0], pair[1]) {
			t.Errorf("%s and %s are one word (%s, %s)", pair[0], pair[1], stem(pair[0]), stem(pair[1]))
		}
	}
	for _, pair := range [][2]string{{"react", "redis"}, {"server", "service"}, {"form", "format"}, {"test", "text"}, {"class", "classic"}, {"app", "apple"}, {"embedded", "embedding"}} {
		if sameWord(pair[0], pair[1]) {
			t.Errorf("%s and %s are different words", pair[0], pair[1])
		}
	}
}

// A request made only of general words is still a search; a follow-up made of
// the same words is still a follow-up.
func TestGeneralWordsAreBetterThanNoSearch(t *testing.T) {
	for text, want := range map[string]string{"rust utilities": "utilities", "node.js command-line apps": "command-line", "python packages": "packages"} {
		if got := Understand(text); got.Kind != Find || len(got.Terms) == 0 || got.Terms[0] != want {
			t.Errorf("%q: %+v", text, got)
		}
	}
	for _, text := range []string{"Only Go projects", "only MIT", "Only actively maintained ones", "only Python libraries", "in Rust", "just TypeScript apps"} {
		if after := Understand("photo backup").Follow(Understand(text)); after.Terms[0] != "photo" {
			t.Errorf("%q lost the subject: %+v", text, after)
		}
	}
}
