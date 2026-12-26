# Public repository page and collection enrichment (AUTH-002)

**Version 3** (BUG-R334, 2026-12-26): 27 cases. A renamed or moved repository is
found under its old name; the last section has the rule. Where the notes below
say that redirects are refused, they describe versions 1 and 2.

P7-02 (2026-11-02): the Next.js public GitHub handlers and the repository
page's direct GitHub fallback are retired. This contract keeps all
15 cases and its existing Go behavior/version. All `next_*` rollback
expectations have been removed; historical notes below describing those
fields or the old Node handler runner refer to the pre-retirement snapshot
at parent `f86a160`. The remaining Node suite executes the retained public
GitHub helper and the
repository page's mandatory Go adapter against stand-ins, plus the failure-response
and page-source guards; it is not fixture-integrity-only. Go's full suite still
executes every case. Rollback requires reverting
P7-02 and redeploying both projects, not changing a route switch.


Version 1 records the public-only boundary for `src/lib/repo/repoData.js`, used
by the repository page and `/api/repo/starred`. This implements the owner's
chosen rule: a visitor cannot borrow the server credential's private access.
These original consumers did not provide verified private GitHub credentials.
The starred implementation is now Go; earlier implementation notes below are historical.

The 15 JSON cases cover public/private/unknown visibility, upstream failures,
redirect status, and invalid identifiers. The old executable Next starred-handler
tests were removed in P7-04. Current
`scripts/contracts/public-repository-reads.test.mjs` exercises the retained helper
and page adapter, not a deleted starred handler. The helper currently has test
callers only; the page uses Go with no direct GitHub fallback.
Run `node --test scripts/contracts/public-repository-reads.test.mjs`.

Changes from the earlier implementation:

- Never send `GITHUB_TOKEN`; no fallback to another credential.
- Apply the existing repository identifier rules before any upstream request.
- Fetch with `cache: no-store`, reject redirects, and use a 10-second timeout.
- Require explicit `private: false` from a successful GitHub response.
- Repository pages receive null when public metadata cannot be verified.
- Starred requests still require Supabase authentication and select only the
  user's collection rows. Recheck every row rather than trusting `repo_data`.
  Keep collection fields and notes; replace unavailable metadata with null
  without writing anything to the database. The current UI tolerates null.
- Refresh at most four repositories concurrently; preserve collection order.
- Successful starred responses use `Cache-Control: private, no-store`.

This intentionally increases GitHub reads for populated collections and uses
anonymous GitHub quota. Capacity and deployed behavior must be measured before
release. This does not solve public summary cache retention in the separate Go
handler, remove historical database snapshots, audit all token consumers, or
enable private UI. Until version 3, renamed repositories required a canonical
name because redirects were refused. Supabase RLS definitions remain unverified; no database
migration is authorized by these tests. STAR-001 (2026-10-15) added a Go port of the starred
route, `backend/internal/starred`. Its GitHub read, `publicRepo`, passes these 15 cases
(`TestPublicRepositoryReads`). The route itself is pinned by `contracts/repo-starred`.

REPO-PAGE-001 (2026-10-27) moved that read to `backend/internal/publicrepo` as `Read`,
which the starred port now calls, and serves it as `GET /api/github/public-repo/{owner}/{repo}`
for the repository page: 200 with the repository where these cases expect one, otherwise no
200 (404 `null` when GitHub was asked). `TestRouteAnswersTheContract` runs the 15 cases
through the route. After P7-02, `fetchRepoForPage` always calls Go when its
origin is set and returns null when it is absent. Node checks this adapter
against a stand-in; the direct helper is retained only for starred until
P7-04. The cases are unchanged; version1.

REVIEW-006 (Claude Code, 2026-10-13) added `error-status-with-public-body`: an
error status is not a public repository even when its body says
`private: false`. The starred test gained a stored name with three parts,
which is not a repository name and gets no metadata. Fourteen deliberate
changes were tried on `repoData.js` and the starred route. Twelve were noticed
before these two additions and all fourteen after.

## Version 2 (BUG-075, Claude Code, 2026-11-29; owner approved option A for R-229)

The repository page showed "not found" whenever GitHub could not be read, a
rate limit included (bug register R-229). Each case now also has `route`, the
page route's answer, and may have `headers`, GitHub's reply headers:

- `200` with the repository, as before.
- `404` with `null` when the repository is missing for a public visitor:
  GitHub's 404, a redirect, a private, unknown-visibility or unreadable reply,
  a plain 403, or an invalid name (GitHub is not asked).
- `503` with `null` and `Retry-After` when GitHub is unavailable: 429, 403
  with `x-ratelimit-remaining: 0` or `Retry-After`, 401 (the server's read
  token was refused), any 5xx, or a network failure or timeout. GitHub's
  `Retry-After` is passed on when it is 1 to 3600 seconds, otherwise `60`.

`expect`, the result of `Read` and of the retained Node helper, is unchanged:
nothing on any failure, so the starred route and `contracts/repo-starred` are
unaffected. Three cases were added: `forbidden-not-rate-limited`,
`secondary-rate-limit-429` and `server-error-502`. Go's `Lookup` gives the
outcome and `Read` wraps it. `fetchRepoForPage` returns `{status: 'ok', repo}`,
`{status: 'missing'}` or `{status: 'busy', retryAfter}`, and the page shows a
Retry state (`RepoBusy`) for busy.

## Version 3 (BUG-R334, Claude Code, 2026-12-26; owner approved option 1 for R-334)

A repository that was renamed or moved on GitHub was "not found" under its old
name, and lost its details on Starred (bug register R-334). GitHub answers an
old name with a redirect to the repository's number,
`https://api.github.com/repositories/<id>`. Versions 1 and 2 refused it.

- `Read` and the route follow a redirect only on the scheme, host and port that
  was asked, with no user in the address, at most twice, inside the same 10
  seconds. Any other redirect is refused as before: no repository, and `404`.
- What it leads to is judged like any reply: only an explicit `private: false`
  is public, 404 is missing, a limit or a 5xx is `503`.
- Nothing of the caller's and no `GITHUB_TOKEN` is sent to either address. The
  public read token is added to each request on its own, for the GitHub API
  origin only (`internal/publictoken`), so a redirect cannot carry it elsewhere.
- The route answers with the repository as GitHub sends it now, so `full_name`
  can differ from the name that was asked. `fetchRepoForPage` returns
  `{status: 'moved', fullName}` when it is a valid name that differs by more than
  capitals, and the page sends the visitor to `/repo/<full_name>`. Votes,
  ratings, comments and saves are kept by name, so they belong on that page. The
  redirect is temporary: GitHub lets a new project take an old name.

In a case, `then` lists GitHub's next replies, one for each redirect that is
followed, and `page.moved_to` says where the page sends the visitor. Nine cases
were added. `redirect-denied` is now called `redirect-without-address`; its
answer and the other 17 cases are unchanged. `fetchRepoFromGitHub`, which the app
no longer calls, keeps the older rule and stops at every redirect.
