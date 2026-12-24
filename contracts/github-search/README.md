# GitHub search contract fixtures

P7-02 (2026-11-02): the Next.js public GitHub handlers and the repository
page's direct GitHub fallback are retired. This contract keeps all
107 cases and its existing Go behavior/version. All `next_*` rollback
expectations have been removed; historical notes below describing those
fields or the old Node handler runner refer to the pre-retirement snapshot
at parent `f86a160`. The remaining Node suite checks fixture integrity;
Go's full suite still executes every case. Rollback requires reverting
P7-02 and redeploying both projects, not changing a route switch.


**Version 6** (SCOUT-002, R-015, R-318 and R-322, 2026-12-24): 114 cases, none marked `defect`. The owner approved it as batch 1 of the usefulness plan. Go is the only implementation.

- `sort=stars` and `sort=updated`, the names the page's Sort menu sends, now sort. The two `defect` cases that pinned them as ignored became `sort-stars` and `sort-updated`.
- `pushed` filters by the last push, as a day or, for "past 24 hours", a UTC moment. Its qualifier goes after `created`. The page's Updated filter sends it instead of `created`, which stays for other callers.
- Every 200 has `incomplete_results`: `true` when GitHub said it ran out of time, so that there may be more matches than `total_count`, and otherwise `false`.
- `controls.json` is new; see [The page's menus](#the-pages-menus).

**Version 5** (BUG-039, R-016, 2026-10-29): 107 cases. Owner approved decision pack 2 option A. Go's `sort=monthly` and `sort=yearly` append `created:>` at the UTC instant 30 or 365 fixed days before `Handler.Now` (defaults to `time.Now`). Existing filters still apply and updated sorting stays. The two original period cases and five new clock/boundary cases pin exact URLs, month end, leap day, DST/offset equivalence and intersection with explicit filters. Each period fixture supplies `now`; the unchanged rollback Next.js handler's URL stays in `next_expect_upstream_url`. Other 100 existing cases remain identical. The Go runner now requires contract version 5.

**Version 4** (BUG-034, 2026-10-28): 102 cases. Go accepts four more parameters from the navbar (R-017): `license` (a lower-case license key), `created` (a date with an optional comparison, or a date range), `topic` (up to five comma-separated topic names) and `forks` (the `stars` format). Each becomes a GitHub qualifier after `language` and `stars`, in that order; a malformed one answers `invalid_parameters`; empty ones are ignored. 13 new `filter-*` cases. Go only: the Next.js handler ignores them until it is retired, so each new case carries `next_expect_upstream_url` and `next_expect`, which `scripts/contracts/github-search.test.mjs` uses.

AUTH-001 (2026-10-13): current contract version **3**. The shared
[access contract](../github-access/README.md) now governs credentials and
private response caching. In fixtures, github_token is a verified per-user
credential, never an environment-token fallback. Anonymous reads use no token.
Prior version notes below are historical.

`cases.json` is the contract for `GET /api/github/search`: what a caller sends and what it must get back. It is plain data, so every implementation is checked against the same file.

| Implementation | Check it with |
|---|---|
| Go handler, `backend/internal/githubsearch` | `go test ./...` inside `backend/` |

The Next.js runner (`scripts/contracts/github-search.test.mjs`) calls the handler directly and replaces `fetch` with a stub. It makes no network request, needs no dev server, and ignores any real `GITHUB_TOKEN`. The Go test (`contract_test.go`) runs each case twice: in memory, and over real sockets against a fake GitHub.

## File layout

| Key | Meaning |
|---|---|
| `contract_version` | Raised whenever an expectation changes. See [Versions](#versions) |
| `upstream_url_prefix` | Prepended to every `expect_upstream_url` |
| `upstream_request_headers` | Exact headers sent to GitHub, with and without a server token |
| `upstream_responses` | Named stub replies from GitHub. `raw_body` is a body sent as-is; `network_error` means the request itself fails |
| `responses` | Named replies the caller must receive: status, exact JSON body, and optionally `headers` |
| `cases` | One request each, described below |

Each case has:

- `request`: the raw query string after `?`, exactly as it arrives on the wire.
- `github_token`: when present, the server token in effect. Absent means no token.
- `upstream`: the stub reply to use, or `null` when GitHub must not be called.
- `expect_upstream_url`: the exact URL suffix sent to GitHub, or `null`.
- `expect`: the named reply the caller gets.
- `now`: optional RFC3339 clock instant for Go's monthly/yearly window. `next_expect_upstream_url` and `next_expect` preserve the rollback Next.js URL/response where Go differs.
- `disposition`: `preserve` or `defect`.

## The page's menus

`controls.json` has a row for every choice in the search page's five filter menus: the `request` the page sends for the text `react` at the moment `now`, and the `upstream` URL GitHub is asked for it. `scripts/contracts/search-controls.test.mjs` checks the page against `request`; `TestControls` in `backend/internal/githubsearch` checks Go against `upstream`. A new choice needs a row, and two choices of one menu may not ask for the same thing.

It is there because "Most stars" did nothing while the page and the API each passed their own tests (R-015): nothing followed a choice from one to the other.

## What an implementation must match

1. Status code and JSON body, compared structurally. A key absent from the expected body must be absent, and `null` is distinct from a missing key.
2. Response headers: `content-type: application/json`, no `cache-control`, and no `retry-after` unless the expected reply lists one under `headers`.
3. Exactly one upstream request with the expected URL and headers, or none.

The upstream URL is compared byte for byte. JavaScript's `encodeURIComponent` leaves `! ' ( ) *` unescaped, which differs from the default of most percent-encoding libraries.

## The rules the cases encode

**Reading the request.** The query string is parsed the way browsers parse it (the URL Standard's `application/x-www-form-urlencoded` rules): `+` is a space, a `%` that does not start a valid escape is a literal character, `;` is not a separator, and the first value wins when a name repeats.

| Parameter | Rule |
|---|---|
| `q` | Required. Missing when absent, empty, or made only of Unicode `White_Space` characters. Otherwise sent upstream untrimmed |
| `sort` | `all`, `stars`, `updated` (GitHub goes by the last push), `latest`, `monthly`, `yearly` or `featured`. Anything else, including an empty value, means `all` |
| `language` | Optional, at most 50 characters: words of `A-Z a-z 0-9 . _ + # -` separated by single spaces. Quoted upstream only when it contains a space |
| `stars` | Optional: `*`, `N`, `N..M`, `>N`, `>=N`, `<N` or `<=N` |
| `pushed` | Optional: `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM:SSZ`, after an optional `>`, `>=`, `<` or `<=`. Only the form is checked. `license`, `created`, `topic` and `forks` are described under version 4 |
| `page` | Whole number, optional minus sign then digits. Clamped to 1..1000. Missing or empty means 1 |
| `per_page` | Same form. Clamped to 1..100. Missing or empty means 30 |

A missing `q` is reported before any other invalid parameter.

**Replying.**

| GitHub answers | Caller gets |
|---|---|
| 200 with a numeric `total_count` and an `items` array | 200 `{total_count, incomplete_results, items, rate_limit}`. `incomplete_results` is `true` only when GitHub sent `true`. `rate_limit` values are header strings or `null` |
| 429, or 403 with `x-ratelimit-remaining: 0` or a non-empty `Retry-After` | 429 with the error text and `rate_limit`. `Retry-After` is forwarded unchanged when GitHub sent it |
| 422 | 400 `GitHub could not process this search` |
| Anything else: another status, a network failure, a body that is not JSON, or a 200 without the two fields | 500 `Failed to search repositories` |

The error text reaches end users: the search page shows it in a toast.

## Dispositions

`preserve` cases are the intended contract.

`defect` cases record behaviour that is probably wrong and is waiting for an owner decision. Every implementation matches them until then. To change one, edit its expectation in the same commit as the fix to **every** implementation, raise `contract_version`, and note the decision in `docs/adr/0002-go-backend.md`. Two implementations must never disagree silently.

Open `defect` cases: none since version 6.

## Versions

| Version | What changed |
|---|---|
| 1 | Behaviour of the Next.js handler at commit `42759dd`, including 13 `defect` cases |
| 2 | Owner decision, 2026-10-11: all 13 fixed. Inherited object keys are unknown sort names; `page` and `per_page` must be whole numbers and `page` is capped at 1000; a whitespace-only query is missing; `#` and single spaces are allowed in `language`; a 200 without `total_count` and `items` is a failure; rate limits answer 429 and a rejected search answers 400. Cases were also added for query-string parsing, and for the two navbar sort names above |

## Not covered

Timeouts, caching, concurrency, methods other than GET, and live GitHub behaviour. Request bytes that are not valid UTF-8 are covered: two cases added in `FIX-004` pin them, and both implementations turn each ill-formed sequence into one replacement character, as a browser does. A 403 from a secondary rate limit that carries neither `Retry-After` nor a zero remaining count is still reported as a generic failure.
