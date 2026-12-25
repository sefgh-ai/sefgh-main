# Scout: what was planned, researched, created and implemented

Task SCOUT-001, 2026-12-24. This is the short version, written so that you can decide what to keep and where to improve it. All measurements and sources are in [report.md](report.md).

**In one paragraph.** SEFGH's search page asks for a description, but GitHub only returns repositories that contain every word, so descriptions find nothing useful. The chat answers from an AI model's memory and invents repositories. Scout is a new search that sends GitHub many small questions, reads the READMEs of the best candidates, and shows only what GitHub confirms. It works without AI and gets better with it. **It is off until you switch it on.**

## 1. What you asked, and how it was taken

You asked to name every bottleneck, research intensively, and develop a new algorithm with new AI features. That was taken as a go-ahead to write code. It was not one, and the plan below should have come to you first. Treat the code as a proposal: you can change it, keep parts of it, or drop it. Nothing on the live site depends on it.

## 2. What was planned

| Step | Result |
|---|---|
| Read how search and chat work today | Both send the text on unchanged: one to GitHub, one to a model |
| Try the live site as a visitor | 5 of 12 plain requests found nothing |
| Read the research, and SEFGH's two earlier studies | Section 3 |
| Design a search that needs no AI and no index of its own | Section 4 |
| Add AI where it cannot do harm | Section 4 |
| Connect it to the chat, then to the search page | Section 5. The search page was added late, when it turned out to be the first thing a visitor tries |
| Measure on searches that were never used for tuning | Section 6 |

The rules it was built by:

1. Facts come from GitHub only. A model may point and phrase, never supply a fact.
2. It has to work when no AI model answers.
3. No money, no new dependency, no database change.
4. Off by default, with a switch for each page.

## 3. What was researched

**The product.** 24 everyday needs through today's search: a project any developer would expect was in the first five for 4 of them. Nine answers from today's chat prompt: 13 of 34 repositories did not exist, and 15 of 20 star counts were wrong by more than a tenth. Thirteen bottlenecks came out of this; [the report lists them](report.md#the-bottlenecks) with evidence and what is solved.

**The papers.** Nine read in full or large part, about 35 as abstracts. The ones that shaped the design most:

| Finding | What it became |
|---|---|
| eBay rescued searches that found nothing by dropping the right words (Singh and others, 2012; Tan and others) | Many small searches; the word that says least goes first |
| Merging many searches finds more, but the gain is lost when the list is cut (Medrano and others, 2026) | Merging only picks candidates. What a repository says about itself decides |
| AI models invent package names, 5% to 22% of the time (Spracklen and others, 2024) | No name is shown unless GitHub knows it |
| Only half the sentences in AI search answers were fully supported (Liu and others, 2023) | Every sentence passes a check before it is shown |
| Developers weigh maturity, documentation, licence and upkeep above popularity (Larios-Vargas and others, 2020) | Stars are at most half of a repository's quality |

**Tried and dropped**, so that nobody has to try it again:

| Idea | Why not |
|---|---|
| Let GitHub search inside READMEs (`in:readme`) | It wants every word there too: it brought in 1 to 4 of 36 missing projects |
| Add the 100 best-known repositories of a language to every search | It brought in 8 of 36, and each such search took about 3 seconds |
| Read 24 READMEs instead of 16, or look closer at 120 candidates instead of 80 | No change in the score |
| Ask for topics inside each search | A search took 5.5 s instead of 1.7 s |
| Take the model's own list of repositories | 32 of 70 names were wrong |
| Show a confidence score | Scout's own score had no useful relation to being right |

## 4. What was created

### The algorithm: probe and prove

1. **Understand** the request by rules: subject, language, licence, "alternative to X", what to avoid.
2. **Weigh the words.** GitHub reports how many repositories match a word. Rare words say more. Words that people also use as topics are subjects; the rest are mostly glue.
3. **Probe** with up to ten small searches at once.
4. **Look closer** at the 80 best candidates, and learn which topics the good ones share. Search again with those.
5. **Read** the READMEs of the best 16.
6. **Rank** by evidence first, then by quality. Eight results, at most two from one owner.
7. **Say why**: where the evidence is, what is missing, licence, upkeep, and every search that was made.

### The AI features

- **Search plan:** a model suggests words, topics and names while the first searches run. GitHub has to confirm each.
- **Name repair:** a right project under an invented owner (`pypa/poetry`) is found under its real one.
- **Explained choice:** which one, for whom, and one limit each, with short quotations from the README.
- **The guard:** drops sentences with unknown repositories, links, star counts, or numbers and quotations that are not in the source.
- **Several models, one after another:** a busy or removed model costs seconds, not the answer. When none replies, Scout writes a short answer itself.
- **Compare** repositories, **ask about one**, and **follow up** ("only Go projects", "compare the first two").

## 5. What was implemented

### New

| Where | What | Lines |
|---|---|---|
| `backend/internal/scout/` | The algorithm, the guard, the answers, two routes | 4,350, and 1,130 of tests |
| `backend/internal/llm/`, `backend/internal/aiprovider/ladder.go` | Asking several models in turn | 400 |
| `backend/cmd/scoutbench/`, `scripts/scout-benchmark.mjs` | Measuring a change to the algorithm | 810 |
| `contracts/scout/` | 39 recorded cases both pages and the server are tested on | |
| `src/lib/search/scout-search.js`, `src/hooks/search/useScoutPicks.js`, `src/components/search-page/ScoutPicks.jsx` | Scout's list on the search page | 180 |
| `src/lib/ai/scout-request.js`, `src/lib/chat/pending-answer.js`, `src/components/FoundBy.jsx` | Reading the stream, the steps, "How Scout found these" | 160 |

### Changed

| File | Why |
|---|---|
| `backend/cmd/api/main.go`, `next.config.mjs` | Connect the two routes, `ai-scout` and `search-scout` |
| `backend/internal/publictoken/transport.go` | Lets Scout, and nothing else, use the public token for GitHub's GraphQL |
| `src/hooks/chat/useChatMessages.js`, `ChatMessages.jsx`, `ChatView.jsx`, `chat-view.js`, `conversations.js` | Ask Scout first; show steps, facts and warnings; save how an answer was found |
| `src/hooks/search/useGitHubSearch.js`, `SearchView.jsx`, `SearchResultsViews.jsx`, `restore.js` | Ask Scout beside exact search from three words on; keep its list when you go back |
| `src/lib/parse-repos.js` | A bug found on the way: every answer asked GitHub again for repositories it already held (R-314) |

### How a search travels

```text
"a game engine built with C++ and Lua"
  search page ── exact search ──────────────► GitHub, every word must match
       └─ three words or more ─► /api/search/scout ─► need.go   what is asked
                                                     probe.go  small searches
                                                     github.go GitHub, about 33 requests
                                                     rank.go   evidence, then quality
                                                     check.go  licence, upkeep
  the list appears above the exact matches ◄──────── one line of JSON for each step
```

## 6. Does it work

| A right project in the first five | Today | Scout, without AI |
|---|---|---|
| 24 everyday needs | 4 | 23 |
| 55 written needs, never used for tuning | 5% | 76% |
| 8 "alternative to X", never used for tuning | 50% | 75% |
| 68 short keyword searches, never used for tuning | 47% | 54% |

Checked: all Go tests, 890 contract tests, lint, the production build, and both pages in a browser at desktop and phone width.

Not checked: anything on Vercel, a real signed-in account, many users at once. The AI part ran on free models with an earlier build of the same day.

## 7. Where to improve the code

Real weak spots, most useful first. Each was seen, not guessed.

| What | Where | What happens now |
|---|---|---|
| It cannot tell when it is wrong | `isWeak` in `scout.go` | Better since SCOUT-WEAK-001: it says that nothing fits when nothing of the kind exists ([nothing-fits.md](nothing-fits.md)). A wrong answer that uses the right words still goes unnoticed |
| Two-word ideas lose a word | `filler`, `nouns` and `phrases` in `words.go` | Better since BUG-R333: the common ones ("user interface", "search engine", "help desk") are kept whole. "Package and dependency management" still becomes "dependency management" |
| Only English | `Understand` in `need.go` | "gestor de contraseñas para servidor" is searched word by word, "de" and "para" included |
| How much fame counts | `quality` in `rank.go` | Stars are half. More weight on recent work would favour smaller, active projects |
| It misses what projects do not say | `Plan` in `scoutMux`, `backend/cmd/api/main.go` | The search page uses no AI, so "library for building RESTful APIs" does not find FastAPI. Giving `finder`'s engine the same `Plan` as the chat's would help, and spend AI allowance on visitors |
| Speed | `Params` in `rank.go` | 6.5 s for a new search. Fewer candidates and READMEs are faster and worse |
| Memory is lost between servers | `cache.go` | Each server copy remembers for ten minutes, on its own |

Try a change like this, from `backend/` (it needs `GITHUB_PUBLIC_READ_TOKEN`, a token without scopes):

```text
node ../scripts/scout-benchmark.mjs --out=/tmp/scout
go run ./cmd/scoutbench -queries /tmp/scout/queries.json -answers /tmp/scout/answers.gob
go run ./cmd/scoutbench -queries /tmp/scout/queries.json -ask "a terminal file manager"
go test ./internal/scout
```

The second command prints the score, the third shows the ranking for one request and why. When a change alters recorded answers on purpose, record them again with `SCOUT_RECORD=1 go test -count=1 -run TestContract ./internal/scout` and read the difference.

## 8. Switching it on, or removing it

- **On:** deploy the Go service, then add `search-scout`, and later `ai-scout`, to `SEFGH_GO_ROUTES` on the website. The steps and what to check are in [cutover.md](../../cutover.md#switching-scout-on).
- **Off:** remove the name and redeploy. Both pages then work as they do today.
- **Gone for good:** revert the pull request. There is no database change and no stored data to clean up. Saved chats stay readable.
