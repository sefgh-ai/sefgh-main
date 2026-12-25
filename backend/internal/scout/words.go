package scout

import "strings"

// The word lists below are the only hand-written knowledge in the engine.
// Everything about how useful a word is comes from GitHub's own hit counts
// (see rarity in rank.go), so a word missing here costs one weak probe, not a
// wrong answer.

func words(list string) map[string]bool {
	set := map[string]bool{}
	for _, word := range strings.Fields(list) {
		set[word] = true
	}
	return set
}

// filler says nothing about what a repository does. GitHub needs every word
// of a search to match, so one of these is enough to hide a good repository.
var filler = words(`
	a about all also am an and any anybody anyone anything are as at be because been being best better but by
	can compare compared comparing comparison could decent do does doing done each easily easy either else etc even every example examples few find
	finding for from get getting give given go goes going good got great had handle handles handling has have having hello help
	helps hey hi how i if implement implementation implementations implementing implements in instead into is it
	its itself just kind know let lets like list look looking lot lots made make makes making manage managing many
	may maybe me mean means might mine more most much must my need needed needing needs new nice no not of off on
	one ones only or other others our out over own perform performing please possible provide provides providing
	really recommend recommendation recommendations recommended same search searching see several should show
	similar so some somebody someone something sort such suggest suggestion suggestions support supporting supports
	sure take ten than thank thanks that the three two four five explain explained structured understand their them then there these they thing things this those through to too
	top try trying under up us use used useful user users uses using various very via want wanted wanting wants
	was way ways we well were what when where which while who whose why will wish with within without work working
	works would write writing written yet you your yours help's i'd i'm i've it's let's that's what's
	allow allows allowing enable enables enabling interact interacting performant basic standard including include
	includes based friendly general generic multiple different common simple-to-use vice versa vice-versa manipulate
	manipulating manipulation perform performs performed associated related regarding type types kinds set sets
	directly together across between per efficiently easily etc.`)

// phrases are ideas of two or three words of which one is thrown away when it
// stands alone: "user" and "search" are filler, "package" and "template" name a
// kind of software. Kept apart, "a template engine" found game engines and
// "help desk" found desks (R-333). They are joined with a hyphen, as topics
// are, and then count as one word. Written in the singular. A phrase whose
// other word says enough, "user authentication", is better left apart.
var phrases = func() map[string]bool {
	set := map[string]bool{}
	for _, phrase := range strings.Split(`user interface, user management,
		search engine, full text search, full-text search, semantic search, vector search, code search, file search, image search, web search, site search,
		error handling, help desk, type checker, type checking, type system,
		package manager, package management, plugin manager, plugin system, template engine, operating system, app store`, ",") {
		set[strings.Join(strings.Fields(phrase), " ")] = true
	}
	return set
}()

// weak are verbs a request often uses only as glue ("a tool to run ...").
// They become subject words when nothing better is left: "generate code".
var weak = words(`
	build building builds built create creating creates develop developing develops development discover discovery
	generate generates generating compile compiling run running runs convert converting process processing deal
	dealing access accessing operate operating organize organizing extend extending improve improving read reading`)

// slashWords are written with a slash between them in ordinary text.
var slashWords = words(`
	client server input output read write frontend backend ios android linux macos windows mac audio video light dark
	request response key value start stop pros cons true false import export upload download push pull host port
	desktop mobile web local remote public private user admin sync async image text speech front end back unit
	integration test tests data model view controller chat voice call video english spanish day night time date`)

// nouns name the kind of thing asked for, not what it is about.
var nouns = words(`
	app apps application applications bindings boilerplate client clients code codebase component components
	framework frameworks github implementation kit lib library libraries libs module modules opensource package
	packages plugin plugins program programs project projects repo repos repositories repository sdk software
	solution solutions starter system systems template templates tool toolkit toolkits tools utilities utility
	open source open-source free foss oss self hosted self-hosted selfhosted`)

// forms says which kind of software a noun asks for. "A library for building
// GUI applications" asks for a library: the first such noun decides.
var forms = map[string]string{
	"library": "library", "libraries": "library", "lib": "library", "libs": "library", "package": "library",
	"packages": "library", "module": "library", "modules": "library", "framework": "library", "frameworks": "library",
	"sdk": "library", "bindings": "library", "component": "library", "components": "library", "toolkit": "library",
	"app": "app", "apps": "app", "application": "app", "applications": "app", "software": "app", "platform": "app",
	"server": "app", "self-hosted": "app", "selfhosted": "app", "hosted": "app", "dashboard": "app",
	"template": "template", "templates": "template", "starter": "template", "boilerplate": "template",
}

// How a repository says which kind it is, in its topics or description.
var (
	libraryWords = words("library lib libraries sdk package module framework bindings binding wrapper middleware toolkit component components driver plugin crate gem primitives implementation helpers utilities parser client-library")
	appWords     = words("self-hosted selfhosted app application server platform dashboard desktop service suite saas webapp web-app webui daemon homelab player downloader viewer editor")
)

// metaTopics describe a project's circumstances, not its subject.
var metaTopics = words(`
	hacktoberfest hacktoberfest-accepted open-source opensource oss foss free free-software good-first-issue github
	golang-library go-library golang-package go-package python-library python-package python3 npm npm-package pypi
	library framework tool tools cli-app developer-tools development self-hosted selfhosted homelab docker
	docker-compose linux windows macos android ios web webapp app application software project programming coding
	code hacktoberfest2024 hacktoberfest2025 hacktoberfest2026 mit mit-license agpl`)

// pointing are words of a question that say which repository is meant or
// what is asked of it, not what the question is about.
var pointing = words(`first second third fourth fifth 1st 2nd 3rd 4th 5th one ones number option result repo repository
	project tool library app package tell explain show say says true really actually still any anyone does did
	better best compare difference between versus vs both two three top safe good bad worth`)

// anyRepository are nouns that every repository answers to.
var anyRepository = words("code github project projects repo repos repository repositories opensource open source open-source free foss oss solution solutions")

// wishes are words about quality. They order results; they never exclude one.
var wishes = words(`
	active actively beautiful blazing clean cool efficient elegant fast high-performance highly lightweight
	maintained mature minimal minimalist minimalistic modern popular powerful production production-ready
	quality quick reliable robust scalable secure simple small solid stable tiny trusted well-documented
	well-maintained widely zero-dependency underrated hidden gem gems lesser-known`)

// vagueWishes are never a subject, even alone.
var vagueWishes = words(`active actively clean cool elegant highly maintained modern popular powerful quality quick solid
	stable trusted well-documented well-maintained widely underrated hidden gem gems lesser-known production production-ready`)

// endings turn a compound into what it is about: actor-based, event-driven.
var endings = []string{"-based", "-driven", "-oriented", "-like", "-friendly", "-related", "-powered", "-style", "-focused"}

// languages maps what people write to GitHub's language names. Node.js
// projects are written in either of two languages.
var languages = map[string][]string{
	"golang": {"Go"}, "python": {"Python"}, "python3": {"Python"}, "javascript": {"JavaScript"}, "js": {"JavaScript"},
	"typescript": {"TypeScript"}, "ts": {"TypeScript"}, "node": {"JavaScript", "TypeScript"},
	"nodejs": {"JavaScript", "TypeScript"}, "node.js": {"JavaScript", "TypeScript"}, "deno": {"TypeScript"},
	"rust": {"Rust"}, "java": {"Java"}, "kotlin": {"Kotlin"}, "swift": {"Swift"}, "ruby": {"Ruby"}, "php": {"PHP"},
	"c++": {"C++"}, "cpp": {"C++"}, "c#": {"C#"}, "csharp": {"C#"}, "f#": {"F#"}, "scala": {"Scala"},
	"haskell": {"Haskell"}, "elixir": {"Elixir"}, "erlang": {"Erlang"}, "clojure": {"Clojure"}, "perl": {"Perl"},
	"lua": {"Lua"}, "ocaml": {"OCaml"}, "zig": {"Zig"}, "powershell": {"PowerShell"},
	// Ordinary English words, or letters: a language only beside a word that
	// makes them one (languageCue in need.go).
	"go": {"Go"}, "c": {"C"}, "r": {"R"}, "dart": {"Dart"}, "julia": {"Julia"}, "nim": {"Nim"}, "crystal": {"Crystal"},
	"bash": {"Shell"}, "shell": {"Shell"},
}

var ambiguousLanguages = words("go c r dart julia nim crystal bash shell")

// aliases are other names for the same thing, as repositories write them.
// The key is a word or a pair of words from the request.
var aliases = map[string][]string{
	"auth": {"authentication"}, "authentication": {"auth"}, "authorization": {"authz", "rbac"},
	"command line": {"cli", "command-line"}, "cli": {"command-line"}, "console": {"terminal", "tui"}, "terminal": {"tui", "cli"},
	"config": {"configuration"}, "configuration": {"config"}, "db": {"database"}, "k8s": {"kubernetes"},
	"kubernetes": {"k8s"}, "postgres": {"postgresql"}, "postgresql": {"postgres"}, "machine learning": {"machine-learning", "ml"},
	"ml": {"machine-learning"}, "ai": {"artificial-intelligence", "llm"}, "e-mail": {"email"}, "mail": {"email"},
	"user-interface": {"ui"}, "search-engine": {"fulltext-search", "full-text-search"}, "full-text-search": {"fulltext-search", "search-engine"},
	"semantic-search": {"vector-search"}, "vector-search": {"semantic-search"}, "error-handling": {"errors"}, "help-desk": {"helpdesk", "ticketing"},
	"package-manager": {"package-management"}, "package-management": {"package-manager"}, "type-checker": {"type-checking", "typechecker"},
	"type-checking": {"type-checker"}, "template-engine": {"templating", "template-language"}, "gui": {"desktop-app"}, "i18n": {"internationalization"}, "internationalization": {"i18n"},
	"localization": {"i18n", "l10n"}, "error": {"errors", "error-handling"}, "test": {"testing"}, "tests": {"testing"},
	"docs": {"documentation"}, "continuous integration": {"ci", "ci-cd"}, "ci": {"continuous-integration", "ci-cd"},
	"natural language": {"nlp"}, "computer vision": {"computer-vision"}, "job": {"job-queue", "task-queue"},
	"queue": {"message-queue", "job-queue"}, "browser automation": {"browser-automation", "puppeteer"},
	"rate limiter": {"rate-limiting", "rate-limiter"}, "rate limit": {"rate-limiting"}, "speech": {"speech-recognition"},
	"note": {"note-taking", "notes"}, "notes": {"note-taking"}, "photo": {"photos", "photo-gallery"}, "photos": {"photo-gallery"},
	"secure": {"security"}, "scalable": {"scalability"}, "fast": {"performance"},
	"next.js": {"nextjs"}, "nextjs": {"next.js"}, "vue.js": {"vue", "vuejs"}, "vue": {"vuejs", "vue.js"}, "react.js": {"react", "reactjs"},
	"react": {"reactjs"}, "nuxt.js": {"nuxt", "nuxtjs"}, "nuxt": {"nuxtjs"}, "three.js": {"threejs"}, "threejs": {"three.js"},
	"express.js": {"express", "expressjs"}, "express": {"expressjs"}, "d3.js": {"d3", "d3js"}, "svelte": {"sveltejs", "sveltekit"},
	"to-do": {"todo"}, "face": {"facial"}, "facial": {"face"}, "regex": {"regular-expression"}, "log": {"logging"}, "logs": {"logging", "log-management"},
	"date": {"datetime"}, "dates": {"datetime"}, "time": {"datetime"}, "orm": {"orm"}, "sql": {"sql"},
	"image": {"image-processing"}, "images": {"image-processing"}, "video": {"video-processing"}, "audio": {"audio-processing"},
	"spreadsheet": {"excel", "xlsx"}, "actor": {"actor-model"}, "workflow": {"workflow-engine", "workflows"},
	"generate code": {"code-generation", "code-generator", "codegen"}, "code generation": {"codegen", "code-generator"},
	"goroutine": {"concurrency"}, "goroutines": {"concurrency"}, "state management": {"state-management"},
}

// falseFriends have one stem and different meanings in software. Words with
// the same label belong together.
var falseFriends = map[string]string{
	"embedded": "device", "embed": "device", "embeddable": "device", "embedding": "vector", "embeddings": "vector",
	"container": "docker", "containers": "docker", "contain": "verb", "contains": "verb",
	"server": "machine", "servers": "machine", "serve": "verb", "serving": "verb",
	"notes": "text", "note": "text", "notation": "symbols", "computer": "machine", "computing": "field", "computation": "maths",
}

// permissive and copyleft are the licence families people ask for by name.
var (
	permissive = words("MIT Apache-2.0 BSD-2-Clause BSD-3-Clause ISC 0BSD Unlicense Zlib CC0-1.0 BSL-1.0 MIT-0")
	copyleft   = words("GPL-2.0 GPL-3.0 AGPL-3.0 LGPL-2.1 LGPL-3.0 MPL-2.0 EPL-2.0 EUPL-1.2 GPL-2.0-only GPL-3.0-only AGPL-3.0-only GPL-3.0-or-later AGPL-3.0-or-later")
)

// collections and lessons are lists of links and teaching material. They
// match almost any words, so they are left out unless they are what is asked.
var (
	collectionTopics = words("awesome awesome-list awesome-lists lists curated-list resources")
	lessonTopics     = words("tutorial tutorials course courses examples example-project learning-resources interview-questions cheatsheet roadmap")
	collectionWords  = words("awesome list lists curated resources tutorial tutorials course courses learn learning example examples roadmap cheatsheet")
)
