# Scout contract

**Version 1** (SCOUT-001, 2026-12-24; the `pushed` filter from SCOUT-002; `nothing-fits` from SCOUT-WEAK-001): 44 cases, none marked `defect`. Two routes find repositories by what they do, and say how they were found:

| Route | For | Who may ask | AI model |
|---|---|---|---|
| `POST /api/ai/scout` | the chat (29 cases) | a signed-in user, by bearer token, as `/api/ai/chat` | explains, if one answers |
| `GET /api/search/scout` | the search page (15 cases) | anyone, as exact search | never |

```text
node --test scripts/contracts/scout-chat.test.mjs scripts/contracts/scout-search.test.mjs
cd backend && go test -count=1 ./internal/scout/ ./cmd/api/
```

## How it was written

By hand: there is no Next.js handler, and Go (`backend/internal/scout`) is the only implementation. The inputs were written first. The expected streams were recorded from the handlers and then read through. After a deliberate change, record them again and read the difference before keeping it:

```text
cd backend && SCOUT_RECORD=1 go test -count=1 -run TestContract ./internal/scout
```

`repositories` is all of GitHub for these cases, and `now` is the clock. A case with `messages` goes to the chat route, one with `search` (a query string) to the search route. `session` is `null`, `"unknown"` or `"outage"` when it is not a good one; `used` is how much of the allowance is gone; `points_left` is GitHub's count for the hour; `model` is the pieces a model sends, or `"fails"`; `github: "busy"` is GitHub's rate limit; `configured: false` is a server without the public read token.

The pages are tested on the same recorded streams, cut into pieces of 1, 7 and 4,096 bytes, so the server and the readers cannot drift apart.

## The stream

A success is `200`, `application/x-ndjson`, `no-store`: one JSON event on a line, sent as soon as it is known.

| `type` | Holds | When |
|---|---|---|
| `step` | `step.stage`: `understood`, `words`, `search`, `learn`, `read`; with the searches made and repositories seen so far. The first also has `need`, what was understood | while it works |
| `repos` | `repos`: at most 8 cards | once, before any text about them |
| `text` | `text`: the next part of the answer, Markdown | chat only |
| `done` | `trail`: every search with its number of matches, how many repositories were compared, and `weak` when nothing fits well. In the chat also `content`, the whole answer as it is saved, `model` when one wrote it, and `narrow`, ways to go on | last |
| `error` | `error`: a sentence to show | last, instead of `done` |

The first six fields of a card are the ones chat has always stored, so old pages and shared chats read a Scout answer unchanged. A checked card adds `license`, `pushed_at`, `why`, `checks` (each `pass`, `fail` or `unknown`) and `checked_at`.

## Behaviour both pages rely on

- **Facts come from GitHub, never from a model.** Stars, licence, language and last push are what GitHub said a moment ago.
- **A model can only point.** It refers to repositories by number, and the server writes their names. A sentence is dropped when it has a repository that is not in the list, a link, a star, fork or download count, or a number or quotation that is not in the repositories' own texts. If nothing is left, an answer made from the facts takes its place.
- **The words are a colleague's, not a form's** (SCOUT-WORDS-001). The model is asked for whole sentences, and for a gap only when it is something the person asked for. Tone is an instruction, not a promise: no test runs a model.
- **Silence is said out loud.** When nothing in a repository's description, topics or README is about the question, the answer says so and no model is asked.
- **When nothing fits, that comes first** (SCOUT-WEAK-001). If none of the first three repositories shows more than half of the words asked for, `weak` is set and the chat's answer begins by saying so and naming the words none of them mentions. The server writes that, not a model. It notices that nothing of the kind exists; it does not notice a wrong answer that uses the right words. Measured in `../../docs/research/scout-2026/nothing-fits.md`.
- **An archived repository is never suggested.** No recognised licence is `unknown`, not a failure, and is shown as something to check.
- **A slow or missing part makes a thinner answer, not an error.** Only GitHub refusing the search altogether ends in `error`.

## Refusals

| Status | Chat | Search page |
|---|---|---|
| 400 | `Messages array is required`, `Invalid messages`, `Message is too long` (over 8,000 characters) | `Search query is required`, `Search query is too long` (over 500), `Invalid search parameters` |
| 401 | `Sign in to use chat` | never |
| 429 with `Retry-After` | 30 messages in 5 minutes for each user | 30 searches in 5 minutes for each address, or fewer than 1,500 GitHub points left this hour |
| 503 | `Sign-in could not be verified`, or `Scout search is not set up` without `GITHUB_PUBLIC_READ_TOKEN` | `Scout search is not set up` |

On 503, and on 404 where the site does not forward the route, the pages carry on without Scout: the chat asks `/api/ai/chat`, and the search page shows the exact matches. They try again after ten minutes.

The search page stops at 1,500 points so that visitors cannot use up what signed-in chat needs. A search takes about 33 of the token's 5,000 an hour, one for each request to GitHub, and nothing when the answers are still remembered.

## The search page's filters

`q` with `language`, `license`, `stars` (`>N` or `>=N`) and `pushed` (`>=` and a UTC moment, the page's Updated filter), as `GET /api/github/search` has them. A filter that was picked wins over what the text says. A `pushed` in another form, or on a day that does not exist, answers 400. The page does not ask Scout while a topic or fork filter is on, because Scout has no counterpart for them.
