# SEFGH Go backend

**Current boundary inventory (P7-10a, 2026-11-03):** [Next.js, Go and managed-service responsibilities](../docs/migration-boundaries.md). It supersedes earlier dated switch/fallback descriptions below. P7-07 and the AI part of P7-09 remain gated by R-038/R-213; Phase 7 stays open. Removing a retired route name cannot restore a deleted handler: rollback requires reverting the relevant commit and redeploying.

P7-09a (2026-11-03): the trending-topics and playground-keys-v1 names are
removed from SEFGH_GO_ROUTES selection. `/api/trending/topics` always forwards
when SEFGH_GO_API_URL is configured. V1 `/api/v1/keys`, its selector child,
and `/api/v1/search` forward with the Go origin and exact
NEXT_PUBLIC_SEFGH_KEYS_V1=1, independent of route names. That UI flag is retained;
Go SEFGH_KEYS_V1, accountant credentials and approved-policy checks are unchanged.
The legacy `/api/playground/keys` handler remains; no keys activation, signing,
SQL or hosted acceptance is performed. Only the3AI names still use
SEFGH_GO_ROUTES; their handlers/switches stay until P7-07/R-038/R-213.
Without the origin there are no Go rewrites. Without the UI flag, v1 is not
forwarded. A disabled Go v1 runtime still returns404/no-store; missing runtime
configuration/policy fails closed503. This is limited P7-09a, not full P7-09
or Phase7 completion. Rollback: revert this step and redeploy the website.
[Read-only production preflight](../docs/verification/p7-09a-routing-2026-11-03.json)
observed topics200/Go, website v1 paths404 without the Go marker, direct Go
v1 paths404/no-store. No deployment or hosted mutation is implied.


P7-03 (2026-11-02): the Next.js handlers for `/api/share/[token]`,
`/api/share/[token]/fork` and `/api/conversations/[id]/share` are retired.
The shared page and ShareDialog keep their session-aware URLs; Go keeps
all behavior/authorization and92contract cases. Rewrites are unconditional
when SEFGH_GO_API_URL is configured; old share-token/share-fork/conversation-share
switch names are ignored. Without a Go origin these API paths are404.
Local development needs a local Go server or https://sefgh-api.vercel.app.
The unused browser shares module and legacy Next share recorders/fixture
runner are removed; shared session/server helpers remain in use.
[Production prerequisite receipt](../docs/verification/p7-03-shares-2026-11-02.json)
uses a missing-share GET and wrong-method GETs only, with Go markers.
No live share writes, deployment or signed-in browser acceptance were done.
Rollback: revert the P7-03 commit and redeploy both projects. Earlier Next
share handler/switch/recorder descriptions below are historical.


P7-02 (2026-11-02): seven public GitHub Next.js handlers are retired:
search, languages, trending, trending developers, repository summary/details
and contents. Their URLs still reach the retained Go implementations through
unconditional rewrites whenever `SEFGH_GO_API_URL` is configured. Without that
origin these URLs are404; local development must point it at a local Go
server or `https://sefgh-api.vercel.app`. The repository page and metadata
also require the Go origin and no longer fall back to GitHub. Their old
`github-public-repo` switch is ignored. The direct GitHub helper stays only
for the Next starred handler until P7-04; shared issuer/public-token/identifier
helpers remain where still used. All408Go contract cases remain; Next-only
fields/runners and orphan language catalog/trending measure code are removed.
[Production routing prerequisite](../docs/verification/p7-02-public-reads-2026-11-02.json):
all seven website paths answered from Go; server-only public-repo was checked
on sefgh-api. This is not deployment or browser acceptance. Rollback: revert
the P7-02 commit and redeploy both projects. Earlier public-route switch,
rollback-handler and duplicated-implementation notes below are historical.


P7-01 (2026-11-02): `/api/github/contributions` is retired from both Next.js
and Go under R-032's owner-approved decision. The caller audit found no app
caller; the pre-removal website GET returned400 with `X-Sefgh-Backend: go`.
The handler, Go package, switch, endpoint contract and endpoint-specific tests
are removed. Retirement guards cover404 in Go and ignored stale switch names
in Next.js. [Production prerequisite receipt](../docs/verification/p7-01-contributions-2026-11-02.json).
Local retirement requires deployment before it changes the live endpoint.
Earlier contribution implementation/contract references below are historical;
use Git history at parent `2cd3404` to inspect the removed files.

This endpoint has no rewrite, with or without `SEFGH_GO_API_URL`, and is404
locally after retirement; it does not need an unconditional rewrite. A stale
`github-contributions` entry in deployed `SEFGH_GO_ROUTES` is ignored after
rebuilding. Other route switches remain for their later steps. For future
Go-only routes, without `SEFGH_GO_API_URL` the website path is404; local
development must point that setting at a local Go server or `sefgh-api`.
Rollback for P7-01: `git revert <P7-01-commit>` and redeploy both projects;
the old switch alone cannot restore deleted implementations.

BUG-048 (R-033, 2026-10-30): contribution contract v3 uses one UTC clock for
the query range and a today/yesterday-anchored streak, and structured user
NOT_FOUND errors become404. Rollback Next.js responses/date variables remain
recorded. Other error/shape policies, R-207 and route retirement gates remain.

BUG-047 (R-030, 2026-10-30): repository contract v6 validates minimum consumer
shapes in `internal/githubrepos/shapes.go`, returns502for unusable successes and
filters malformed directory entries/topics/language counts. Legitimate nulls,
valid empty lists/maps, BOM JSON, cache/credential rules and optional HTTP
fallbacks remain. Next.js rollback answers/calls retained; deployment pending.

BUG-046 (R-029, 2026-10-30): repository contract v5 classifies required primary
lookup failures as missing404, rate-limit429with wait metadata, or fixed502.
Required transport failures use502; optional enrichment HTTP fallbacks, caching
and credential boundaries remain. Rollback Next.js expectations retained.

BUG-045 (R-027, 2026-10-30): developer contract v6 skips malformed users and
invalid/non-text logins before any repository request. Up to twenty valid users
retain their search order with consecutive ranks. Rollback Next.js expectations
and original upstream inputs remain recorded; deployment pending.

BUG-044 (R-025, 2026-10-30): developer contract v5 keeps the list when a
repository lookup fails and displays a fixed unavailable card for that user.
Empty lists remain distinct. Full-request cancellation and credential isolation
remain; initial-search rate limits still follow R-023. Deployment pending.

BUG-043 (R-024, 2026-10-30): trending contract v8 returns only known colour-map values or the fallback string. Shared topics items use the same formatter. C++ query encoding was already correct after R-068 and is now explicitly pinned. Rollback Next.js answers remain characterized; deployment pending.

KEYS-WIRING-001 (2026-10-30) connects the reviewed hashed-key adapters to the
production mux at `/api/v1/keys`, its selector child and `/api/v1/search`.
They stay disabled unless `SEFGH_KEYS_V1=1`; disabled paths return 404/no-store
outside the GitHub session verifier. Enabled startup requires the existing
Supabase URL/public key, separately provisioned `SEFGH_KEYS_ACCOUNTANT_JWT`,
and the restricted RPC's enabled approved policy. Missing/invalid configuration
or policy installs a fixed 503/no-store handler. No quota defaults or privileged
fallback are provided. Runtime, SQL, signing, policy, cutover and deployment
gates remain. [Completion review](../docs/plans/route-completion-review.md).

Next.js forwards these paths only with the Go origin,
`NEXT_PUBLIC_SEFGH_KEYS_V1=1` and the Go origin together (P7-09a removes the route-name gate).
The old `/api/playground/keys` path is not rewritten. The production localhost
forwarding probe is `node scripts/keys-routing-probe.mjs <compiled-api>`;
its secret-free receipt distinguishes local stand-ins from live evidence.

KEYS-DB-001 adds unregistered `internal/apikey` RPC adapters: a verified user
manager and separate server accountant. That original foundation had no SQL
apply. KEYS-STAGE-001 subsequently applied the exact owner-approved additive
SQL to the isolated development project only, with catalog/definition checks
passing. No runtime switch, policy seed or production SQL apply is included.
See [SQL review](../docs/database/keys-001-review.md),
[RPC protocol](../contracts/api-key-rpc/README.md) and
[verification](../docs/verification/keys-db.md). The accountant never replaces
the user's bearer for ordinary CRUD.

KEYS-RECOVERY-001 adds unregistered `apikey.RecoverCompletionPage`: explicit
row/time limits, full-page validation and exact saved-completion retry, with
partial progress/cursors. Missing outcomes remain pending. No scheduler,
provider replay, retention or runtime registration. [Staging gates](../docs/database/keys-staging.md)
include verified recovery startup while admissions are disabled.

KEYS-RECOVERY-002 adds `RPCClient.OpenRecovery`: it validates a pending read
independently of admission policy and returns a separate Pending/Complete-only
Go type. It does not mint or restrict the underlying role token, register a
route, start a worker or change SQL. Hosted credentials and operational proof
remain gated. The provider-free [hosted acceptance setup](../docs/database/keys-hosted-acceptance.md)
uses supplied sessions/accountant credentials and an explicitly approved test
policy; ordinary CI runs only synthetic runner regressions.

API routes that have moved out of Next.js. The plan and its rules are in `../docs/adr/0002-go-backend.md`. This file covers running, testing and switching.

It uses only Go's standard library: there are no third-party dependencies.

BUG-039 (R-016, 2026-10-29): search's monthly/yearly options add creation
cutoffs 30/365 fixed UTC days before the handler's clock. Contract version 5
pins clock and boundary cases; rollback Next.js URLs remain characterized
separately. This local fix requires deployment before it changes live results.

## Unregistered key HTTP adapters

KEYS-HTTP-001 adds `internal/apikey.NewHTTP` for bearer-only key management
and API-key public search. These adapters are not registered in `cmd/api` or
Next.js. Session verification must return a management capability bound to the
verified user's token; accounting/recovery require separate server capabilities.
Public search owns its client/transport and sends no incoming credential,
cookie jar, ambient transport or proxy callback. Success is buffered until
accounting is confirmed, with a final cancellation check. See the
[proposed HTTP contract](../contracts/api-key-http/README.md) and
[key plan](../docs/plans/playground-keys.md). Actual DB adapters, reviewed SQL,
rollout policy/recovery, UI and activation remain gates; route count stays23/25.

## Offline worker migration check

`cmd/searchparity` compares frozen local retrieval runs before a Python worker is replaced. It is not an HTTP endpoint and has no model/database client. See [the evidence format](../contracts/semantic-search/README.md) and [worker plan](../docs/plans/analysis-search-workers.md). From `backend/`:

```powershell
go run ./cmd/searchparity -baseline ../contracts/semantic-search/example-baseline.json -candidate ../contracts/semantic-search/example-candidate.json -k 3
```

The example is synthetic. Passing it verifies the checker, not a production corpus or worker. Mismatched model/corpus/preparation/RPC/request identities are rejected; matching lists alone do not establish relevance. Production worker selection and live parity remain gated.

## Unwired API-key lifecycle core

`internal/apikey` implements credential generation/verifiers, one-time reveal, explicit lifecycle policy, separate management/accounting capabilities and reservation-before-upstream execution. It has **no production store or HTTP registration**. Tests include a test-only shared atomic memory model and proposed [core fixtures](../contracts/api-key-lifecycle/README.md); those do not establish live RLS, grants or distributed transaction behavior. Production schema/adapter, approved policy, recovery/retention and public-endpoint/UI acceptance remain gated. [Key plan](../docs/plans/playground-keys.md).

The current Next playground key route has its own [version2 contract](../contracts/playground-keys/README.md), adding no-store and secret-free error logging while retaining the existing data/status behavior. It has not been ported or enabled in Go.

## Routes

| Route | Package | Contract |
|---|---|---|
| `GET /api/github/search` | `internal/githubsearch` | `../contracts/github-search/` |
| `GET /api/github/trending-developers` | `internal/githubdevelopers` | `../contracts/github-trending-developers/` |
| `GET /api/github/trending` | `internal/githubtrending` | `../contracts/github-trending/` |
| `GET /api/github/languages` | `internal/githublanguages` | `../contracts/github-languages/` |
| `GET /api/github/repo` | `internal/githubrepos` | `../contracts/github-repositories/` |
| `GET /api/github/repo/{owner}/{repo}` | `internal/githubrepos` | `../contracts/github-repositories/` |
| `GET /api/github/contents/{owner}/{repo}` | `internal/githubrepos` | `../contracts/github-repositories/` |
| `POST /api/ai/suggestions` | `internal/aisuggestions` | `../contracts/ai-suggestions/` |
| `POST /api/ai/enhance-query` | `internal/aienhance` | `../contracts/ai-enhance-query/` |
| `POST /api/ai/chat` | `internal/aichat` | `../contracts/ai-chat/` |
| `POST /api/ai/scout`, `GET /api/search/scout` | `internal/scout` | `../contracts/scout/` (Go only) |
| `GET /api/activity` | `internal/activity` | `../contracts/activity/` |
| `GET /api/repo/starred` | `internal/starred` | `../contracts/repo-starred/`, `../contracts/public-repository-reads/` |
| `GET /api/repo/starred/count` | `internal/starred` (`CountHandler`) | `../contracts/repo-starred-count/` |
| `GET /api/share/{token}` | `internal/sharetoken` | `../contracts/share-token/` |
| `GET`, `POST`, `DELETE /api/repo/collect` | `internal/collect` | `../contracts/repo-collect/` |
| `GET`, `POST /api/repo/vote` | `internal/vote` | `../contracts/repo-vote/` |
| `GET`, `POST`, `DELETE /api/repo/rating` | `internal/rating` | `../contracts/repo-rating/` |
| `GET`, `POST /api/repo/comments/vote` | `internal/commentvote` | `../contracts/comment-vote/` |
| `GET`, `POST`, `PATCH`, `DELETE /api/repo/comments` | `internal/comments` | `../contracts/repo-comments/` |
| `GET`, `POST`, `DELETE /api/repo/videos` | `internal/videos` | `../contracts/repo-videos/` |
| `POST`, `DELETE /api/conversations/{id}/share` | `internal/shares` | `../contracts/conversation-share/` |
| `POST /api/share/{token}/fork` | `internal/shares` | `../contracts/share-fork/` |
| `GET /api/trending/topics` | `internal/trendingtopics` | `../contracts/trending-topics/` (Go only) |
| `GET /api/github/public-repo/{owner}/{repo}` | `internal/publicrepo` | `../contracts/public-repository-reads/` (asked by the repository page's server render) |
| `POST`, `GET`, `DELETE /api/search-history`, `DELETE /api/search-history/{id}`, `GET /api/search-history/count` | `internal/searchhistory` | `../contracts/search-history/` (browser module) |
| `GET`, `POST`, `PATCH /api/onboarding` | `internal/onboarding` | `../contracts/onboarding/` (browser module) |
| any method on `/api/data/{area}/rest/v1/{table or rpc/name}` | `internal/dataproxy` | `policy.json` and its tests |
| `POST /api/upload-avatar` | `internal/avatar` | `../contracts/upload-avatar/` |
| `GET /healthz` | `cmd/api` | Answers `{"status":"ok"}` |

Every response carries `X-Sefgh-Backend: go`, plus the same security headers `next.config.mjs` sets.

## Run it

Needs Go 1.27.2 or later, the version named in `go.mod`.

```
cd backend
go run ./cmd/api
```

| Variable | Default | Meaning |
|---|---|---|
| `SEFGH_API_ADDR` | `127.0.0.1:8787` | Address to listen on. Wins over `PORT` |
| `PORT` | none | Set by a hosting platform. When `SEFGH_API_ADDR` is not set, the server listens on this port on every network interface. A value that is not a number from 1 to 65535 stops the server at start-up |
| `SEFGH_AI_PROVIDER` | chosen by key | The AI routes' provider (AI-PROVIDER-001): `github`, `gemini`, `groq`, `openrouter` or `custom`. Unset, the first of `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` that is set decides, then a complete `custom` service, and last `GITHUB_TOKEN`: GitHub Models ended on 2026-07-30 (R-220), so it must not win over a service that answers (R-325). All speak OpenAI's chat-completions format. Each key goes only to its own provider's address. A half-configured choice is logged as `ai_provider` and the routes answer with their fallbacks |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | none | Free-tier provider keys. Default models: `gemini-3.5-flash-lite` and Groq's `openai/gpt-oss-120b`; OpenRouter has none. Chosen from the providers' own pages on 2026-12-24 (R-325), not yet tried with a key |
| `SEFGH_AI_MODEL` | the provider's default | Replaces the model name; required for OpenRouter and `custom`. Free model names change, so this needs no code change |
| `SEFGH_AI_REASONING_EFFORT` | `none` for OpenRouter, `low` for Groq, unset otherwise | Sent as OpenAI's `reasoning_effort` on the AI routes' provider calls (BUG-071, R-214): `none`, `minimal`, `low`, `medium`, `high` or `xhigh`; `default` sends no field. A reasoning model counts its hidden thinking in `max_tokens`, and enhance-query allows 100, so without `none` a model such as `nvidia/nemotron-3-ultra-550b-a55b:free` answers `null` and the helper falls back. Not sent to a paid `OPENAI_API_KEY`. Do not set it for GitHub Models' `gpt-4o`, which does not reason. Any other value is logged as `ai_provider` and the routes use their fallbacks |
| `SEFGH_AI_URL`, `SEFGH_AI_KEY` | none | Any other OpenAI-compatible service (`custom`): its full chat-completions address and key |
| `SEFGH_AI_LADDER` | the provider above, then every other one that has a key and a default model | Models Scout tries one after another, as `provider:model, provider:model`. For Scout only. Each provider named needs its key; a mistake is logged as `scout_models` and Scout then answers without a model. `github` is ignored, since GitHub Models is gone (R-220) |
| `GITHUB_TOKEN` | none | The credential for GitHub Models, used by the AI routes only, as in `src/lib/ai/github.js`. It is never sent to a GitHub API route: those get no token for callers without credentials, and a test fails if that changes |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | none | Keys for enhance-query. OpenAI is used when its key is set, otherwise Anthropic, otherwise the AI routes' provider when it has a key (AI-PROVIDER-001), otherwise the built-in word lists and no provider |
| `SEFGH_AI_MODELS_URL`, `SEFGH_OPENAI_URL`, `SEFGH_ANTHROPIC_URL` | the providers' real addresses | For pointing the three AI providers at a stub in tests and in the forwarding probe |
| `NEXT_PUBLIC_SUPABASE_URL` | none | Project URL for online identity verification, for private GitHub reads and for chat. Without it chat answers 503 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | none | Public anon key; no service-role key needed |
| `NEXT_PUBLIC_SITE_URL` | none | The start of a conversation's share link, as in Next.js. Set it wherever this server runs behind a proxy: without it the link starts with the forwarded host and scheme (`X-Forwarded-Host`, `X-Forwarded-Proto`), and Next.js's own proxy forwards only the host |
| `GITHUB_API_URL` | `https://api.github.com` | GitHub API origin, for pointing at a stub |
| `GITHUB_PUBLIC_READ_TOKEN` | none | Token for GitHub reads made for signed-out callers, and for all of Scout's. Optional for the first; without it Scout answers 503. Used only if GitHub confirms it is a classic token with no scopes; see "Public read token" below |

Go does not read `.env.local`. Set variables in the shell that starts the server.

With neither address variable set, the server is reachable from this machine only. No Go deployment has been verified; `PORT` support is preparation for hosting, described in `../docs/adr/0002-go-backend.md`.

## Test it

```
cd backend
go test -count=1 ./...
go vet ./...
gofmt -l .
```

`gofmt -l .` prints nothing when every file is formatted.

Use `-count=1` after editing fixtures: they live outside this Go module and
cached results must not be used as evidence for changed data. Repository
fixtures run in memory and over sockets. Other tests cover cache freshness,
refresh recovery, coalescing, cancellation, memory bounds, timeouts and body
limits. `go test -race -count=1 ./...` needs cgo and a supported C compiler.

The summary cache shares failures with callers already waiting, but stores
only status-200 replies for later calls. A cancelled leader lets surviving
waiters retry. Loader panic cleanup releases waiters and preserves stale data.
The repository handlers use the server's `slog` logger for upstream failure
stages and HTTP status failures, without logging URLs, tokens or reply bodies.

`internal/githubsearch` runs every case in `../contracts/github-search/cases.json` twice: once in memory, checking the exact upstream URL and headers, and once over real sockets, checking the bytes on the wire. The Next.js handler and its Node runner were retired in P7-02; the Go suite still executes the cases, while `npm run test:contracts` checks the retained Node suites and retirement/routing guards. These fixture tests use stand-ins and do not contact GitHub.

## Send traffic to it

Set the Go origin on the website when building Next.js (or before starting dev):

```text
SEFGH_GO_API_URL=http://127.0.0.1:8787
```

The fixed retired API routes and eleven migrated data areas then use Go. Only
`ai-suggestions`, `ai-enhance-query` and `ai-chat` still use the comma-separated
`SEFGH_GO_ROUTES` opt-ins; keep those selections unchanged until P7-07/R-038/R-213
clears. The repository page uses the Go origin directly without a selector. Keys
v1 forwarding additionally requires exact `NEXT_PUBLIC_SEFGH_KEYS_V1=1`; Go's
runtime/accountant/policy gates are independent. Legacy keys stays in Next.js.

Without the origin, retired website API paths return 404, server data-proxy calls
return503 and repository-page enrichment follows the not-found path. There is no
direct Supabase/GitHub fallback for these retired paths. Old route names do nothing.
To roll back a retirement, revert its bounded commit, restore any required prior
selection and redeploy affected projects. Removing a name or the origin cannot
restore deleted source. See the [full boundary and gate table](../docs/migration-boundaries.md).

For a read-only local forwarding check, request an invalid search without calling
GitHub and inspect the backend marker:

```text
curl.exe -i "http://localhost:3000/api/github/search?q=%20"
```

`x-sefgh-backend: go` means Go answered. An absent marker alone does not identify
which component answered; inspect the status and body as well.

### On Vercel (OPS-002)

The hosted setup is a second Vercel project whose Root Directory is `backend/`, following `../docs/hosting-setup.md`. `vercel.json` here selects Vercel's Go preset, which builds `cmd/api` and starts it with `PORT` set. Files outside `backend/` are not available to that build, and the server needs none. The Next.js project then points `SEFGH_GO_API_URL` at the Go project's production address, because preview addresses sit behind Vercel's sign-in. To check a deployment from outside, with no credentials, run this from the repository root:

```
node scripts/check-go-deployment.mjs https://<go project>.vercel.app
```

To compare it with the website on the public GitHub routes of cutover step 1, before or after a switch: `node scripts/compare-deployments.mjs https://<website> https://<go project> [--switched=name,name]` ([results of 2026-10-24](../docs/verification/cutover-step1.md)).

The in-memory parts of the server (the summary cache and the AI allowances) belong to one running copy, and Vercel may run several copies at once. Each copy counts and caches on its own.

## Historical port notes and later corrections

**The route-by-route implementation notes below describe original ports and their
later dated corrections. Undated selector, fallback, recorder and rollback-handler
instructions in these notes are historical and must not be used for current
routing or rollback.** In particular, the old repository-page selector, public/
share/activity opt-ins and direct data-area fallbacks are gone. Use "Send traffic
to it" above and the [current boundary inventory](../docs/migration-boundaries.md)
for current operation. Recorded contract behavior and subsequent corrections keep
their attributed scope; current source/contracts decide which details still apply.

## Where it differs from the Next.js handler on purpose

- **Timeout.** A call to GitHub is abandoned after 10 seconds and answered as a generic failure. The repository detail route, which makes three calls, is bounded to 25 seconds in total. The Next.js handlers have no timeout.
- **Body limit.** A GitHub reply over 16 MB is treated as a failure.
- **Marker header.** `X-Sefgh-Backend: go`.
- **Other methods.** Anything but GET or HEAD gets Go's standard 405.
- **Contributions only.** A count or total from GitHub that is not a JSON number is passed through as it is; JavaScript would convert it. A GitHub status that cannot carry a body, such as 304, answers 500.

Everything the contract fixtures cover is identical.

## Adding a route

1. Record its contract under `../contracts/` and make it pass against the Next.js handler.
2. Add a package under `internal/` and a contract test like `internal/githubsearch/contract_test.go`.
3. Register it in `cmd/api/main.go` and add its name to `goBackendRoutes` in `../next.config.mjs`.

Use `internal/jscompat` to read query strings and to percent-encode. Go's `net/url` parses and encodes differently from the JavaScript the contracts were recorded from.

## API access and CI (AUTH-001 / CI-001)

The five dynamic GitHub routes verify private requests with Supabase and GitHub
online, including direct requests to Go. Supply a Supabase bearer token and
a matching X-GitHub-Token. Private summaries bypass the shared cache; private
responses carry Cache-Control: private, no-store. Public summaries retain their
cache. See [the access contract](../contracts/github-access/README.md) for errors,
tests and the separate private-UI integration still needed.

`newHandler` in `cmd/api/main.go` builds everything the server serves, and the
tests call that same function, so they check the wiring that runs. Handlers
for callers without credentials are built with no token; `wiring_test.go`
fails if the server's own `GITHUB_TOKEN` ever reaches GitHub.

.github/workflows/backend-verification.yml runs Linux contracts, the race detector,
vet/formatting and production forwarding. It has read-only
permissions and no deployment credentials. Its presence is not evidence of a
successful hosted run.

## Trending (GO-006b)

BUG-040 (R-021, contract version 5): all embedded catalog names, including
C# and multiword names, are accepted case-insensitively; names with spaces
are quoted before encoding. 51 fixtures retain separate rollback Next.js
expectations. The public catalog response itself is unchanged.

Enable only with `SEFGH_GO_ROUTES=github-trending` and the Go origin. Off by
default. Public-only: supplied authorization headers are ignored, and no
caller or server token is sent upstream; the public read token of QUOTA-001
may be, when one is set. 59 shared fixtures (contract version 7) pin the
date and query rules and the replies, including remaining recorded defects. The
handler has a 10-second upstream timeout and a 16 MiB body limit, and honors
cancellation. No private data, database access or shared cache.

Version 3 (BUG-007, R-068) fixed the GitHub query here only: the search terms
are separated by spaces. The Next.js handler joined them with `+`, which
GitHub refused, so trending never worked live. Trending is the first route
planned to switch to Go; until then the Next.js handler keeps the old query.

Version 4 (BUG-024, R-203, owner-approved 2026-10-28) starts the search at a
UTC time (`created:>2026-10-26T04:30:00Z`) instead of a date, which GitHub read
as "after that whole day": "daily" is now the last 24 hours. Go only, as for
version 3.

## Developers (GO-007b)

BUG-042 (R-023): `internal/githublimit` shares the existing search policy with
both trending searches. GitHub 429 or a rate-related 403 becomes 429 with a
fixed message, nullable remaining/reset fields and Retry-After when supplied.
Ordinary 403 stays a generic failure. Current contracts: repository v7 (59
cases), developer v4 (68 cases). Repository-enrichment failures remain R-025;
browser wait-time rendering remains R-205. Deployment pending.

BUG-041 (R-022): both trending endpoints use fixed elapsed UTC days (1, 7,
30); developer contract v3 has 63 cases and includes full timestamp cutoffs.
Repository trending is v6. Month overflow and DST fixtures are corrected;
rollback Next.js answers remain recorded separately. Deployment pending.

Opt-in name: `github-trending-developers`, off by default. Public-only; no token
is forwarded. Shared v1 fixtures preserve status/body/date/URL behavior and
known defects. Up to 20 enrichments run with four concurrent slots, 10-second
per-call timeout and one 25-second request deadline; replies are capped at 2 MiB
each. Workers are joined before responding and result order follows search order.
These bounds deliberately differ from the unbounded Next Promise.all.
Since BUG-R300 the CDN keeps a whole list for an hour, an empty or incomplete
one for five minutes, and a failure not at all (`CacheComplete`, `CachePartial`).

Trending and trending developers read GitHub's replies with `jscompat.DecodeJSON`
and write one log record for a failed request: the stage and the cause, without
the address. Two deliberate differences from the Next.js developers handler are
listed in the ADR and pinned by `TestRecordedDifferencesFromNextJS`.

## AI search helpers (AI-002b)

Opt-in names: `ai-suggestions` and `ai-enhance-query`, off by default. Both
are open to everyone. An address may make 30 AI calls in five minutes across
the two; past that the built-in answers are used and no provider is called.
The count is kept in this process (`internal/ailimit`), so several instances
each count separately. The caller's address is the first entry of
`X-Forwarded-For`, which is only right behind a proxy that sets it.

These routes are served beside the GitHub access check, not behind it. A
request body is limited to 1 MiB, a provider reply to 4 MiB and a provider
call to 25 seconds; the Next.js handlers set none of these. On failure the
log gets the stage and the provider's status, never the query or the
provider's words.

`internal/aiprovider/prompt.go`, `internal/aienhance/prompts.go` and
`internal/aisuggestions/terms.go` are copied from the contracts and from
the Next.js source, so their text is not a retyped copy. The contract cases
compare every provider request in full and fail if either side drifts. There
is no generator script; the files' headers used to name one (bug register
R-047). To change a prompt, change the Next.js source and re-record the
contract, then the Go constant; the contract tests confirm the three agree.

## AI chat (AI-002c)

Opt-in name: `ai-chat`, off by default. Signed-in users only: the request
must carry `Authorization: Bearer <Supabase access token>`, which
`githubaccess.Verifier.SignedInUser` checks online with Supabase Auth. Go
does not read the Next.js session cookie, so the browser sends the bearer
(`../src/lib/ai/chat-request.js`); enable this route only with a frontend
that does. An anonymous Supabase account is refused.

Each user may make 30 requests in five minutes, title requests included, in
an allowance separate from the search helpers'. The count is per process, as
for the helpers. At most the 20 most recent messages and 8,000 characters
are forwarded; older messages are dropped, not refused.

A request body may be up to 4 MiB, because the browser sends the whole
conversation every time. The sign-in check (4 seconds) and one provider call
(25 seconds) fit inside the 30-second write timeout, and a test in `cmd/api`
keeps it so. The fallback title is cut at 30 UTF-16 units as JavaScript cuts
it, which can leave half an emoji; `jscompat.UTF16` writes that half as
JavaScript does.

## Scout (SCOUT-001)

The search page and the chat have it without a setting since SCOUT-ON-001 and
-002. Scout finds repositories for a need written in
plain words. The method and its measurements are in
`../docs/research/scout-2026/report.md`, the promise to the pages in
`../contracts/scout/README.md`.

| File in `internal/scout` | What it does |
|---|---|
| `need.go`, `words.go` | Read the request by rules: subject, language, licence, "alternative to X", what to avoid |
| `probe.go` | The small searches, and what a hit count says about a word |
| `scout.go` | The search itself: probe, look closer, learn, probe again, read, rank |
| `rank.go` | Evidence and quality; every number is in `Params` |
| `check.go` | Pass, fail or unknown for licence, upkeep, language and stars |
| `plan.go`, `guard.go`, `answer.go`, `plain.go` | What a model may add, what it may not say, and the answer without one |
| `finder.go`, `handler.go` | The two routes |
| `github.go`, `cache.go` | GitHub's GraphQL API, and ten minutes of its answers |

Good to know before changing it:

- **No model is needed.** Without one Scout finds and explains from GitHub's
  facts alone. A model adds leads, which GitHub has to confirm, and words,
  which the guard checks. The search page's route never asks one.
- **GitHub's points are the budget**: one for each request, 5,000 an hour for
  the token. The search page stops at 1,500 left. GitHub keeps more than one
  count for a token, so `GitHub.Points` remembers the lowest it was told.
- **GraphQL reads use `GITHUB_PUBLIC_READ_TOKEN`** on a transport of their own
  (`publictoken.Transport` with `Queries`), so no other handler can post with
  the token. `cmd/api/scout_wiring_test.go` checks which credential goes where.
- **Late replies are asked for twice** (after 1.8 s) and given up after 5 s. A
  stage without an answer is skipped, not failed.

`cmd/scoutbench` runs the same engine on lists other people curate:

```
GITHUB_PUBLIC_READ_TOKEN=... node ../scripts/scout-benchmark.mjs --out=/tmp/scout --baseline
GITHUB_PUBLIC_READ_TOKEN=... go run ./cmd/scoutbench -queries /tmp/scout/queries.json -answers /tmp/scout/answers.gob
GITHUB_PUBLIC_READ_TOKEN=... go run ./cmd/scoutbench -queries /tmp/scout/queries.json -ask "a terminal file manager"
```

It uses the `tune` half unless told otherwise. Change a number in `Params` by
looking at that half only; the `test` half is for one look at the end.

## Avatar upload (AVATAR-001a/b)

`internal/avatar` matches the 45 version-1 fixtures. Retired from Next.js in
P7-06: Go only, no switch (was `upload-avatar`). The browser sends its bearer with multipart data;
Storage upload/list/remove, Auth update and profile PATCH all carry that
same user's token and the public project key, never a privileged credential.

The file limit remains five MiB. Go bounds the whole request to six MiB,
reads multipart parts without temporary files, refuses upstream redirects,
bounds replies to eight MiB, and shares one 24-second deadline across identity,
inbound reading and all calls. A connection read deadline interrupts slow
uploads. Each upstream call also has a ten-second limit.

Cleanup is best-effort and noncritical, as before, but finishes within a
three-second child budget before Go returns. This avoids a detached goroutine
being abandoned after a serverless response. The file-selection defects and
partial-write behavior are preserved (R-094 to R-096). Full Storage policy and
deployment-size checks, independent review and owner approval remain before
cutover. Since P7-06 there is no Next.js handler: rollback
is reverting the P7-06 commit and redeploying both projects.

## Data proxy (DATA-PROXY-001)

Since P7-08b the website's browser and server clients always send these areas here; `NEXT_PUBLIC_SEFGH_GO_DATA`, mentioned below, is no longer read.

The rest of the browser's own database calls: notifications, profile, user stats, home (projects and categories), submissions, search statistics, conversations, the repository page's reads and the activity log. With an area in the website's `NEXT_PUBLIC_SEFGH_GO_DATA`, the browser's Supabase client (`src/lib/supabase/data-routing.js`) sends that area's Data API requests to `/api/data/{area}/rest/v1/...`, and `next.config.mjs` rewrites them here.

- **Checked, then passed on unchanged:** `policy.json` (embedded) lists each area's tables and functions, their methods and the fields a write may set. Anything else is refused with a 403 in the Data API's own error shape, so supabase-js reports it as the database's error. An allowed request goes on with the caller's own token, the server's public key and the headers the Data API reads; its reply comes back with its status, body and `Content-Range`.
- **Destination and schema (BUG-011):** redirects are refused on a copy of the HTTP client; a redirect answers a Data API-shaped 502. Both profile headers must be absent or `public`, and the outgoing method explicitly selects `public` regardless of deployment defaults. Every repeated header value is checked.
- **No extra Auth call:** the Data API checks the token, as before. Without a bearer the request goes with the public key, as a signed-out browser's does.
- **Bounds:** 20 seconds for the body and the reply together (`dataproxy.Budget`), 4 MiB bodies, 16 MiB replies; logs name the area, the table and the status only.
- **Closes a gap through Go:** `user_stats` is read-only (R-103): the server creates and changes every row, and since 2026-10-28 the database refuses users' writes too.
- **Without the rewrite** the browser gets a 404 that Go did not mark, and sends the request to Supabase directly, as before.

## Onboarding (DATA-002)

BUG-011: `supabaserest.BoundRequest` begins a 24-second context and connection read deadline before identity verification. It covers identity, incoming JSON and database I/O together and keeps the deadline during server body draining.

The second browser data area, switched like search history by `onboarding` in `NEXT_PUBLIC_SEFGH_GO_DATA`. Its three endpoints answer each database call's own result, `{ data, error }`, as supabase-js gives it (`supabaserest.Result`, new). The module branches on the error's code, so only the calls changed. It passes all 34 cases of `contracts/onboarding`, whose expected answers come from the real postgrest-js.

- **Signed-in only, as the caller;** the browser's user id is a checked filter. Another user's id gets row-level security's own error (`PGRST116` or `42501`) without a request.
- **Only the onboarding's fields can change:** `onboarding.Writable` lists the fourteen; anything else, `user_id` included, is refused with `42501`.
- **The insert is a list** with postgrest-js's `columns` parameter (`supabaserest.InsertListReturning`, new).
- **Differs from the browser:** signed out is 401; fields outside the list are refused by Go; timestamps still come from the browser's clock, as before.

## Search history (DATA-001b)

BUG-011: the same 24-second whole-request context and connection read deadline starts before identity verification. Per-call database timeouts cannot extend it.

The first area of the browser's own database calls served by Go (`../docs/plans/browser-data.md`). It is switched by the website's build setting `NEXT_PUBLIC_SEFGH_GO_DATA`, not `SEFGH_GO_ROUTES`: with `search-history` listed, `src/lib/supabase/search-history.js` asks these endpoints, and `next.config.mjs` adds their rewrite when `SEFGH_GO_API_URL` is set. Without the rewrite the module gets a 404 and uses Supabase directly, as before. It passes the 30 cases of `contracts/search-history` that reach Go.

- **Five endpoints, one per browser function**, each answering exactly what the function returns. Only a signed-in caller reaches the database, with their own token; signed out is 401.
- **The browser's user id is only a filter:** it must be the verified caller's, or the answer is what row-level security gave for another user's id (nothing), without asking the database. `TestAnotherUsersIDReachesNothing` is the ADR's two-user isolation check.
- **Counts in the database (BUG-R293, R-293):** `/count` sends three `HEAD` requests at once with `Prefer: count=exact` (all, `search`, `chat`), so the Data API's maximum rows per request cannot cut a long history short. Any failed part answers zeros.
- **Copied as it is:** the search counter is never increased (R-102); fixed once here after the area is switched on.
- **Differs from the browser:** a null count reply gives zeros where the browser threw; a signed-out item delete gives `false` where the browser said `true` and deleted nothing; replies are `private, no-store`; saved searches are limited to 64 KiB.

## RepoSync worker (REPOSYNC-001)

`internal/reposync` and `cmd/reposync` port RepoSync, the Python GitHub ingester in `D:/SEFGH/RepoSync` (commit `056d339`): pending topics from `topic_list`, GitHub GraphQL search by stars, new rows in `repositories`, and the monitoring tables. It is a worker, not an API route, and is not registered in `cmd/api`. Its behaviour, defects included (R-118, R-189 to R-198), is pinned by [`../contracts/reposync`](../contracts/reposync/README.md), recorded from the Python original against local fakes.

**Gated.** `cmd/reposync` refuses to start unless `REPOSYNC_ENABLED=1`. Running it writes with a privileged database key and spends GitHub allowance, and worker execution waits for the owner's approval of a deployment (ADR, 2026-10-20). Its settings are its own, separate from the website's:

| Setting | Meaning |
|---|---|
| `REPOSYNC_ENABLED` | `1` only after the owner approves a deployment |
| `REPOSYNC_SUPABASE_URL`, `REPOSYNC_SUPABASE_SERVICE_KEY` | The ingestion database and its worker key; never the website's |
| `REPOSYNC_GITHUB_KEYS`, `REPOSYNC_GITHUB_KEY_NAMES` | Comma-separated GitHub tokens used in turn, and optional names for logs |
| `REPOSYNC_COST_PER_POINT_USD` | Optional; unused in practice, as the queries never ask for cost (R-192) |

`-once` runs one cycle; otherwise it polls every five minutes like the original. Ctrl+C or SIGTERM finishes the current topic, then stops.

## Repository page read (REPO-PAGE-001)

Opt-in name: `github-public-repo` in `SEFGH_GO_ROUTES`, off by default. The repository page (`src/app/repo/[owner]/[repo-name]/page.js`) reads the repository it shows on the server, through `fetchRepoForPage` in `src/lib/repo/repoData.js`. With the name listed and `SEFGH_GO_API_URL` set, it asks `GET /api/github/public-repo/{owner}/{repo}` instead of GitHub; there is no website rewrite, since no browser calls it. The route answers 200 with GitHub's fields as sent, or 404 `null` wherever `fetchRepoFromGitHub` returns null, with `Cache-Control: private, no-store`. It reads no caller credential and uses the transport of signed-out reads, so it sits beside the GitHub access check. The old name of a renamed or moved repository gets the repository it leads to now (contract version 3, BUG-R334): a redirect is followed only on the scheme, host and port that was asked, at most twice, and the page then sends the visitor to the current name. `Read` moved here from `internal/starred`, which now calls it; both pass the 15 cases of `contracts/public-repository-reads`, and `TestRouteAnswersTheContract` runs them through the route. Lesson 47.

## Trending topics (TREND-001a)

P7-09a: `GET /api/trending/topics` has no route-name switch or Next.js handler; without the Go origin the website path is404. It replaces the stored `trending_repos` table and its refresh route, which could not write the table (R-077); the owner chose this design on 2026-10-19 (`../docs/plans/trending-refresh.md`, option A). It passes the 11 hand-written cases of `contracts/trending-topics`.

TREND-001c (2026-10-30): the owner approved a narrow Phase 6 gate exception to
remove only the unused Next.js `/api/trending/refresh` handler. That deletion is
applied locally. The legacy helper, table and stored data are retained; external
schedulers/live traffic and deployment are unverified. No general Phase 7
retirement or SQL cleanup is authorized by this exception.

- **Six public searches**, two at a time within `trendingtopics.Budget` (20 seconds), each with the public read token when one is set and never a caller's credential. The topic words are searched as text joined by `OR`: GitHub refuses `OR` between `topic:` qualifiers (R-101).
- **Partial answers:** a topic whose search fails is answered empty with `complete: false`; only when every search fails is the answer 502.
- **Cached by the CDN:** `s-maxage` of six hours (with an hour of `stale-while-revalidate`) when complete, five minutes when partial, `no-store` on failure. How Vercel caches it is to be verified before the switch is turned on.
- **One mapping:** repositories are mapped by `githubtrending.Item`, now exported, so the topic sections look like the main list.

## Shares (SHARE-002)

Opt-in names: `conversation-share` (`POST` and `DELETE /api/conversations/{id}/share`) and `share-fork` (`POST /api/share/{token}/fork`), both off by default. They pass the 45 cases of `contracts/conversation-share` and the 23 of `contracts/share-fork`, recorded with the shared runner, which now hands a handler its path parameters (`params`) and sets `NEXT_PUBLIC_SITE_URL` per case.

- **Only a signed-in caller reaches the database**, always with their own token: the conversation read, `upsert_shared_conversation`, the share lookup, the `deleted_at` update and the fork's insert (`supabaserest.InsertSelect`, new).
- **Error text sent as it is** (R-089): `supabaserest.ErrorMessage` (new) gives supabase-js's `error.message` for each kind of reply, checked against postgrest-js 2.78; `supabaserest.MissingSettings` is the client library's message, moved here from `sharetoken`; a thrown `TypeError`'s text is copied. A JSON parse error's text comes from the JavaScript engine and changes between Node versions, so Go writes `jscompat.JSONParseMessage`'s (V8's own for an empty body) and those cases are compared without their text (`engine_message`).
- **JavaScript's defaults kept:** `isPublic = true` only when missing, `title || conv.title` left out of the call when both are missing, `summary || null`, `slice(-50)` for the snapshot, and `/s/undefined` for a share without a token.
- **A removal that fails reports success** (R-090), copied: the lookup's failure answers `{ ok: true }`.
- **Differs from Next.js:** a bearer instead of the session cookie (the share dialog and the fork button now use `fetchWithSession`); the link's start comes from `NEXT_PUBLIC_SITE_URL` in this server's environment, or the forwarded host and scheme; Go's own text for a body that is not JSON; 1 MiB bodies. No budget is needed: each method makes at most two database calls after the sign-in check, inside the write timeout.

## Videos (VIDEOS-001)

Retired from Next.js in P7-05: Go only, no switch (was `repo-videos`). `GET`, `POST` and `DELETE /api/repo/videos`. It passes the 57 cases (version 2: only `https` addresses on YouTube's or GitHub's exact hosts, R-088; version 3: uploaders from `profiles.full_name, avatar_url`, no admin lookup, R-040 and R-075) of `contracts/repo-videos`, recorded with the shared runner.

- **Uploader details from the public profile (version 3):** the profile read asks for `full_name,avatar_url`, and there is no admin lookup, so `uploader_email` is null for listed videos (R-040, R-075; version 1 copied the failing `username` read and the refused admin call). `supabaserest.AdminUser` and `AdminUserEmail` were removed with it (BUG-028b). A video without `uploaded_by` is answered as it is.
- **The YouTube pattern matches what JavaScript matches:** `jscompat.JSSpace` and `jscompat.JSDot` stand in for Go's `\s` and `.`, which match different characters, and `jscompat.FindSubmatchUTF16` runs the pattern over UTF-16 units, so the id's `{11}` counts an emoji as two and can end in half of one. The thumbnail is written from those units (`jscompat.UTF16`), so the half survives as JavaScript writes it.
- **`includes` on text and on a list:** a `videoUrl` that is a list is searched for an equal item, as `Array.prototype.includes` does; one that finds YouTube then throws (a list has no `match()`), and a number or an object throws at once: 500.
- **Concurrency and budgets:** each video's uploader is read for at most four videos at once within `videos.DetailsBudget` (16 seconds); the first rejection (a null row, an uploader id that is not a lower-case UUID, an admin reply of `null`) answers 500 and cancels the rest. A POST's two calls share `videos.WriteBudget` (20 seconds).
- **Differs from Next.js:** a bearer instead of the session cookie (the video tab now uses `fetchWithSession` for all three calls), the two budgets, the four-at-once limit, cancelling the rest after a rejection, and 1 MiB bodies. Any text is still accepted as an address (R-088), and deleting someone else's video still answers success (R-087).

## Comments (COMMENTS-001)

Retired from Next.js in P7-05: Go only, no switch (was `repo-comments`). `GET`, `POST`, `PATCH` and `DELETE /api/repo/comments`. It passes the 52 cases (version 2: a page holds at most `comments.MaxLimit`, 50, R-086; version 3: authors from `profiles.full_name, avatar_url`, no admin lookup, R-040 and R-075) of `contracts/repo-comments`, recorded with the shared runner (`scripts/contracts/route-db-fixture.mjs`, which now hands supabase-js the session the way the cookie client does, answers by route, and sends PATCH bodies).

- **Author details copied as they fail:** the profile read asks for `username`, which does not exist (R-075), and the admin lookup (`supabaserest.AdminUser`, new) goes with the public key and is refused (R-040). Names never show, as today. The lookup is kept so the two can be compared; the fix lands here after cutover.
- **Concurrency:** each comment's profile, admin lookup and reply count (`supabaserest.Count`, a `HEAD` with `Prefer: count=exact`) run for at most four comments at once, all within `comments.DetailsBudget` (16 seconds) after the list's own read. A comment that makes `Promise.all` reject (null, or an author id that is not a lower-case UUID) answers 500 and cancels the rest.
- **Writes go as the caller:** `supabaserest.InsertReturning` (insert and return the row) and `Update` (PATCH, with or without the row back), within `comments.WriteBudget` (20 seconds) for a POST's three calls. The reply's `user_email` comes from `githubaccess.Verifier.UserEmail`.
- **JavaScript's rules kept:** `parseInt` for `limit` and `offset` (`jscompat.ParseInt`), `trim()` for the text (`jscompat.Trim`), and `{...comment, user_name, ...}` for each row (`jscompat.Spread`, `Assign`).
- **Differs from Next.js:** a bearer instead of the session cookie (the comment form, edit and delete now use `fetchWithSession`), the two budgets, the four-at-once limit, cancelling the rest after a rejection, and 1 MiB bodies.

## Comment votes (CVOTE-001)

Retired from Next.js in P7-05: Go only, no switch (was `comment-vote`). `POST` and `GET /api/repo/comments/vote`: voting on a comment, and the caller's own vote. It passes the 25 cases of `contracts/comment-vote`, recorded with the shared runner (`scripts/contracts/route-db-fixture.mjs`). Only a signed-in caller reaches the database, with their own token: a signed-out GET answers `{"userVote":null}` without a request. Writes use `supabaserest.Upsert` (`on_conflict=user_id,comment_id`) and `Delete`. The counts after a vote are read as one row and written with `jscompat.FieldOr` (`comment?.upvotes || 0`), now shared with vote. Differs from Next.js as vote does: a bearer instead of the session cookie (the comment arrows use `fetchWithSession`), a 1 MiB body limit, Go's 405 for other methods.

## Rating (RATING-001)

Retired from Next.js in P7-05: Go only, no switch (was `repo-rating`). `POST`, `DELETE` and `GET /api/repo/rating`: rating a repository, removing the rating, and every rating with the total and average. It passes the 52 cases of `contracts/repo-rating`, recorded from the Next.js handlers with the shared runner (`scripts/contracts/route-db-fixture.mjs`).

- **JavaScript's loose rules, copied:** the check (`rating < 1 || rating > 5`) turns the rating into a number with `jscompat.Number`, so `"5"`, `" 5 "`, `"0x5"` and `[3]` pass and `"great"` (NaN) passes every comparison. The average adds with `jscompat.Add`, which joins text, and rounds with `jscompat.MathRound`; NaN is written `null` (`jscompat.NumberJSON`). These are bug R-085, kept so the two can be compared; the fix comes after cutover.
- **Writes go as the caller** (`supabaserest.Upsert`, `Delete`), with `updated_at` from `Handler.Now`.
- **Shared helpers:** `jscompat.LengthOrZero` (`x?.length || 0`, moved out of collect) and `supabaserest.DataJSON` (the data supabase-js hands over, moved out of vote) now serve all three routes.
- **Differs from Next.js:** a bearer instead of the session cookie (the rating form now uses `fetchWithSession`); a POST body over 1 MiB is answered as unreadable; other methods get Go's 405.

## Vote (VOTE-001)

Retired from Next.js in P7-05: Go only, no switch (was `repo-vote`). `POST` and `GET /api/repo/vote`: upvoting, downvoting or removing a vote, and the counts. It passes the 37 cases of `contracts/repo-vote`, recorded from the Next.js handlers with the real supabase-js and a fixed clock (`scripts/contracts/route-db-fixture.mjs`).

- **Writes go as the caller:** `supabaserest.Upsert` (new: `on_conflict` and `Prefer: resolution=merge-duplicates`) and `Delete`, with the caller's own token. `updated_at` comes from `Handler.Now`, written by `jscompat.ISOString` as `toISOString()` writes it.
- **Counts (BUG-037, R-076):** Go reads votes directly after a successful write. Contract version 2 removes the missing `get_repo_vote_stats` call from Go; `next_expect` keeps the rollback Next.js handler characterized. Failed counts retain zeros.
- **Shared helpers:** `jscompat.RequestFields` (the body read like `const { a, b } = await request.json()`) and `jscompat.TruthyJSON` moved out of collect, which uses them too. `jscompat.Truthy` is the rule `supabaserest.Truthy` now calls.
- **Differs from Next.js:** a bearer instead of the session cookie (the vote arrows now use `fetchWithSession`). A POST body over 1 MiB is answered as unreadable. The write and count retain one 24-second budget (`vote.Budget`), originally added when the missing stats call meant three calls after sign-in. `TestHandlersFinishInsideTheWriteTimeout` guards the overall bound. A call cut short reads as a failed one.

## Collect (COLLECT-001)

Retired from Next.js in P7-05: Go only, no switch (was `repo-collect`). `POST`, `DELETE` and `GET /api/repo/collect`: saving a repository to the caller's collection, removing it, and asking whether it is saved and how many saves it has. It is the first Go route that writes to the database. It passes the 49 cases of `contracts/repo-collect`, recorded from the Next.js handlers by `scripts/contracts/record-repo-collect.mjs` with the real supabase-js around a stand-in Data API.

- **Writes go as the caller.** `supabaserest.Insert` and `supabaserest.Delete` send the caller's own token with the public key, with the headers postgrest-js sends (`Content-Profile: public`, a JSON `Content-Type`). The row names the user id that Supabase Auth gave for that token, and the table's own rule checks it again: a user may add, change or remove only rows whose `user_id` is their own (`../docs/database/user-db.md`). No service key exists.
- **Reads** go with the caller's bearer, or the public key when signed out. For `GET`, Supabase Auth is asked only for whether the row is the caller's; a token it refuses still goes to the database, as the cookie client sends the session it has.
- **The header** is read by `githubaccess.SessionToken`, now exported, which share uses too. So every route reads a bearer by the same rules.
- **JavaScript's rules kept:** `||` defaults, a repeated name's last value, `String(value)` for a filter (`jscompat.String`), `saves?.length || 0`, and `some()` that throws on a null row.
- **Defects kept** so the two can be compared: the save count reads as the caller and so counts only the caller's own rows (R-083). POST and DELETE answer 401 when Supabase Auth cannot be reached (R-084). Both are fixed here after cutover.
- **Differs from Next.js:** a bearer instead of the session cookie (the three browser callers now use `fetchWithSession`); a POST body over 1 MiB (`collect.MaxBodyBytes`) is answered as unreadable, 500; methods other than GET, HEAD, POST and DELETE get Go's 405. Sign-in, a write and a count take at most 24 seconds together, inside the 30-second write timeout (checked in `cmd/api`).

## Share (SHARE-001)

Opt-in name: `share-token`, off by default. One shared conversation, by the token in its link, for anyone who has the link. It passes the 17 cases of `contracts/share-token`, recorded from the Next.js handler by `scripts/contracts/record-share-token.mjs` with the real supabase-js around a stand-in Data API. The live rules it relies on were read on 2026-10-15 (`../docs/database/user-db.md`).

- **The database** is asked through `internal/supabaserest.SelectObject`, which asks for one row as an object, as `.single()` does. Signed in, the visitor's bearer is sent; signed out, the project's public key, as supabase-js does. Row-level security decides: public shares that are not deleted for anyone, and a user's own shares for that user. Supabase Auth is not asked: the handler needs no user id, and the Data API refuses a token it does not accept.
- **The URL** is the one supabase-js sends, byte for byte. `supabaserest.Param` now encodes with `jscompat.FormEncode` (URLSearchParams), not `url.QueryEscape`; the two differ on `*` and `~`, among others. Activity and starred send the same filters as before, now written as the browser writes them.
- **Defects kept** so the two can be compared: every database failure answers 404 `Not found` (R-082), and missing settings answer 500 with the library's own message (R-081). Both are fixed here after cutover.
- **Differs from Next.js:** a bearer instead of the session cookie (the share page now uses `fetchWithSession`); a header in any other form counts as signed out. Only `GET /api/share/{token}` is served; the fork route under it stays in Next.js.

## Starred (STAR-001)

Retired from Next.js in P7-04: Go only, no switch (was `repo-starred`). The caller's saved repositories, each checked again with GitHub. It passes the 14 cases of `contracts/repo-starred` (recorded from the Next.js handler by `scripts/contracts/record-repo-starred.mjs`) and the 15 of `contracts/public-repository-reads`. Phase 3's database gate for it was met on 2026-10-15: `repo_collections` lets a user read only their own rows (`../docs/database/user-db.md`). Turning it on still waits for review.

- **The database** is asked as the caller with their own bearer, through `internal/supabaserest`, which activity now uses too: `Select` sends the request, `ReadResult` reads the reply as supabase-js does.
- **GitHub** is asked through the transport of signed-out reads: no credential of the caller's, never `GITHUB_TOKEN`, only the public read token when one is set. A name must pass `githubrepos.ValidOwner` and `ValidRepoName` (the same rules, now exported) before it reaches a URL. A redirect is followed only on the GitHub API, so a renamed or moved repository keeps its details (BUG-R334); each read has 10 seconds, at most four run at once, and a repository counts as public only with an explicit `private: false`.
- **Values pass through** as written: `jscompat.ObjectFields` reads a row's fields in order with each value's own JSON text, using JavaScript's rule for a repeated name (first place, last value). A column added to the table reaches the browser without a code change, and very large numbers are not rounded.
- **Differs from Next.js:** a Supabase bearer instead of the session cookie (the starred page now uses `fetchWithSession`). All GitHub reads of one request share a 14-second budget; a row not checked in time gets null metadata, as a failed read does. The Next.js handler has no bound. A test in `cmd/api` keeps sign-in, the database and this budget inside the 30-second write timeout. Rows that are not objects are spread as `{...repo}` spreads them; the expected answers were produced by the Next.js handler.

**Count (PERF-002, R-294).** `GET /api/repo/starred/count` answers `{"count": N}` for the same rows, with one `HEAD` and `Prefer: count=exact` to the Data API as the caller, and no GitHub client at all. Home reads it instead of the list. A missing or unreadable count is 500, which Home shows as unavailable. Contract: `contracts/repo-starred-count` (9 cases, written by hand; Go is the only implementation).

## Activity (ACT-002)

Opt-in name: `activity`, off by default. This is the first route in Go that
reads the database. It answers the caller's own activity over the last year,
as the Next.js handler does, the two recorded defects included (bug
register R-059). Phase 3's database gate for it was met on 2026-10-15:
`activity_logs` lets a user read only their own rows
(`../docs/database/user-db.md`). Turning it on still needs review and the
owner's go-ahead.

The caller sends `Authorization: Bearer <Supabase access token>`, which
`githubaccess.Verifier.User` checks online with Supabase Auth. An anonymous
account counts as a user, as it does for `supabase.auth.getUser()`. The
browser sends the bearer through `../src/lib/supabase/session-fetch.js`.

The database is asked as the caller: paged `GET /rest/v1/activity_logs` reads to
the Supabase Data API with the caller's own token and the project's public
key. BUG-038 (R-064, contract version 3) keeps the user/date filters and adds
1000-row pages, offsets and stable date/type ordering until a short page. No service key is
used, so the table's row-level security decides which rows come back, as
it does now.

Where Go differs, all outside the contract's cases:

- **Cookie.** Next.js reads its session cookie; Go reads the bearer only.
- **Bounds.** All database pages share one 10-second deadline, and a reply
  over 8 MiB is refused, both answered `Failed to fetch activity data`;
  redirects are not followed. Next.js sets none of these.
- **Odd rows.** A count that is truthy but not a number, which JavaScript
  would add as text, is answered 500 `Internal server error`. A Supabase
  Auth reply whose `id` is not text is refused with 401.
- **Auth outages (BUG-036, R-063).** Go answers 503 `Sign-in could not be verified`;
  refused sessions stay 401. Missing
  Supabase settings are 500 `Internal server error`, the contract's
  `client-fails` case. supabase-js's reading of odd Data API replies, such
  as an empty 404 meaning "no rows", is copied (`readResult`).

`internal/activity/node_test.go` also compares every answer, on 400 generated
inputs, with the independent JavaScript reference in
`../scripts/contracts/activity-run.mjs` (`activity-model.mjs`). Since P7-04 the
reference no longer runs the retired Next.js handler; it needs only Node, and
without it the test skips.

## Public read token (QUOTA-001)

`GITHUB_PUBLIC_READ_TOKEN` lets signed-out reads of search, repository
summary, detail, contents, trending and trending developers use a server
token instead of sharing GitHub's 60 requests an hour per address. Unset, it
changes nothing for them. Scout (SCOUT-001) reads through it for everyone,
because GitHub's GraphQL API answers nobody without a token.

It must be a classic personal access token with no scopes selected.
`internal/publictoken` asks GitHub (`GET /user`) before using it and uses it
only if the `X-OAuth-Scopes` header comes back empty; any scope, or a
fine-grained token, which sends no such header, is refused. A pass counts for
ten minutes, a refusal for one. A reply that shows scopes or a 401 is thrown
away and the request is sent again without the token. The rules are the
contract in `../contracts/public-read-token/`, which the Next.js side passes
too.

It is an `http.RoundTripper` given only to the clients of the signed-out
handlers in `cmd/api/main.go`; a verified caller's handlers use the default
transport. `cmd/api/publictoken_wiring_test.go` checks every route. Contributions
is not covered: without a caller's token it answers 500 before calling GitHub.

BUG-049 (R-059,2026-10-30): Sunday-to-Saturday weeks, averages/totalDays count only dated squares, yesterday carries an empty today’s streak. Go loops over UTC days; padding is display-only. Independent JavaScript reference covers400generated inputs, including leap years and numeric edge cases. Local validation only; deployment pending.

BUG-050 (R-084,2026-10-30): Auth outages now return 503 with fixed text Sign-in could not be verified before any database request in collect, vote, rating, comment votes, comment writes and video writes. Refused sessions retain their existing policy. Local validation only; deployment pending.

BUG-051 (R-085,2026-10-30): Rating writes accept only JSON numbers that are whole values 1 through 5. Text, booleans, lists, objects and fractions return 400 before any database write. Existing stored-rating summaries remain characterized. Local validation only; deployment pending.

BUG-052 (R-087,2026-10-30): Comment edits/deletions and video deletions return404 for zero visible matches, covering missing and unowned items without revealing ownership. Deletes request their row in the same owner-filtered mutation. Other database errors, including multiple-row single-object errors, retain fixed500 responses. Local validation only; deployment pending.

BUG-053 (R-081,2026-10-30): Public share settings failures return fixed Internal server error text with500. Library configuration messages no longer reach visitors; sanitized stage logging remains. Local validation only; deployment pending.

BUG-054 (R-082,2026-10-30): Public share reads return404 only for a zero-row result or empty/null success. Network, HTTP, parse and invalid non-object results return503 with fixed Share could not be loaded text. Explicit private links retain403, public replies and caller credentials remain unchanged. Local validation only; deployment pending.

BUG-055 (R-089,2026-10-30): Creating, removing and forking a share now return fixed failure text: Share operation failed for existing400 responses and Internal server error for500. Status codes, authorization and not-found replies stay pinned. No database, library, transport or parser details are sent to visitors. Local validation only; deployment pending.

BUG-056 (R-094,2026-10-30): Avatar uploads detect PNG, JPEG, GIF87a/GIF89a and WebP signatures from bytes, reject empty/unsupported/truncated signatures, and derive MIME and stored extension from the detected format. User filenames and MIME labels cannot choose the stored suffix. The 5MiB bound, caller token, existing metadata/error/cleanup policies remain; full image decoding is outside this signature check. Local validation only; deployment pending.

BUG-057/R-096: A failed Auth metadata or profile write returns500 and attempts to delete exactly the newly uploaded object with the caller token. Compensation has a separate three-second bound and still runs after request cancellation. Rollback refusal stays a failure and is logged without details. These separate services are not made atomic; cleanup success is not promised when Storage refuses it.

BUG-058/R-097: Avatar500 responses carry only their fixed public error field; Storage/Auth/database/library and runtime diagnostic details are omitted. Sanitized stage logging and status codes stay unchanged. Next rollback replies retain their original details.

BUG-059/R-095: Avatar replacement uses an exclusive own-folder Storage insert across participating Go instances, unique random filenames and non-overwriting uploads. Cleanup snapshots all pages before deleting in batches, traverses explicit legacy folders, and preserves the current file, lock and newer timestamps. A failed page causes no partial-snapshot deletion. Lock release is bounded. Crash/uncertain-acquisition recovery is intentionally manual (R-209); hosted acceptance and all-writers protocol are rollout gates.

BUG-060/R-010: The React chat hook guards assistant replies for send, edit and regeneration. Non-text or blank responses show The assistant sent an empty answer and are never stored as assistant text; the conversation/user message stays, and regeneration preserves the prior answer. API non-text replies remain characterized unchanged.

BUG-061/R-012: Fallback chat titles cap the first four words at30 Unicode code points and append dots only when longer. Emoji scalar values remain intact; existing UTF-16 helper behavior elsewhere and rollback Next titles remain pinned.

BUG-062/R-013: Fallback titles collapse ECMAScript whitespace before selecting four words. A title emptied by quote stripping uses that fallback. The first message is JSON-escaped inside the title prompt, including quotes, backslashes and controls. The30-code-point cap remains.

BUG-063/R-035: Enhance-query falls back to its built-in enhancement after provider errors or blank replies, including refused redirects and bounded oversized replies. JSON null is400 Query is required, with no provider call. Query/key isolation, provider read bounds and allowance behavior remain.

BUG-064/R-036: Built-in enhancement matches whole Unicode words, adds only words not already present, and trims surrounding whitespace. Operator/quoted queries retain their contents after trimming. Anthropic query text is JSON-escaped inside the prompt. Repeated basic enhancement is idempotent.

BUG-065/R-037: Suggestions reject present non-text queries with400, trim before every length check and provider prompt, filter blank/non-text items and deduplicate before taking three AI results. Built-in results are suppressed only by selected AI items; final output remains capped atfive. Missing queries retain the empty-list response. Local validation, deployment pending.

BUG-067/R-207 enforces the existing39-character contributions login limit with an explicit length guard before the handler token check or GraphQL request. Interleaved hyphens cannot admit40/77-character names; valid39-character names still pass. Invalid400 text is unchanged, and Next rollback replies/calls are preserved.

BUG-068/R-090, 2026-10-31: R-090 now updates all active shares matching both caller and conversation, then verifies an empty active-share list before reporting ok. Failed writes return the existing fixed400 error; failed, malformed or nonempty verification returns fixed500. No lookup failure can silently report deletion. Zero existing shares remain idempotent. Credentials/RLS scope stay user-bound. Local fix, deployment pending.

BUG-069/R-077, 2026-10-31: owner-approved replacement/retirement is observed at the website. GET /api/trending/topics returns200 from Go with6 populated topics/30 repository entries; GET /api/trending/refresh returns404. No deployment was performed by this task. Helpers/table/data retained; external scheduler inventory and general Phase7 cleanup remain separate gates.


## Discover foundation (REPOSYNC-002a/b)

REPOSYNC-002a/b (2026-11-01): accepted HLD discovery direction now has a pure offline Go search-slice planner. Counts above1000 split inclusive UTC date ranges, then bounded star ranges; incomplete/invalid counts fail, one-day unbounded stars request a verified bound, unsplittable crowded slices block. Enumerate means paging eligibility, never completion. No worker/network/runtime/legacy-contract changes. Metadata-only corpus preflight prepared, not executed.

`internal/discover.Plan` is not registered in the API or worker command. It accepts an observed count and inclusive date/star bounds; query construction, paging, durable state and fencing remain future work. See [readiness sequence](../docs/plans/reposync-discover-readiness.md), [inventory](../supabase/checks/corpus_001_inventory.sql). Existing RepoSync v1 characterization stays intact.


## Corpus target update2026-11-01

DB-CONSOLIDATE-001 owner update2026-11-01: Repo-DB application objects/data are to consolidate into corpus schema inside User-DB while preserving existing app behavior/data. This supersedes separate-project assumptions. Worker needs corpus-only capability, never User-DB service-role key. Live identity/inventory, backup/restore, reviewed additive scripts, reconciliation and rollback remain required; no transfer or cleanup executed. See docs/plans/database-consolidation.md. The legacy reposync command remains gated; its historical separate worker key settings are not a deployment plan for the consolidated target.


DB-CONSOLIDATE-003 (2026-11-01): User-DB now has an empty restricted corpus schema, migration corpus_001_restricted_namespace/version20261031233939. Ownerpostgres; anon/authenticated/service_role have no USAGE/CREATE; no API exposure change. Six before/after app catalog fingerprints match. Existing tables/data/policies/roles unchanged. Repo-DB now healthy and metadata/count inventory saved; source transfer not performed. R-210 source public-write grants recorded; separate reviewed containment proposal awaiting owner decision. No Go runtime/credential change; worker execution remains disabled.


BUG-070/R-210 (2026-11-01): exact owner-approved source Repo-DB write/admin grants revoked for PUBLIC/anon/authenticated on9non-RLS tables. All9effective table/column denial checks pass; current reads and service-roleCRUD preserved. Ten source counts and excluded researchACL unchanged. Migration20261031234604; receipt/verify/rollback versioned. No data copied/deleted or User-DB table changed; source read/RPC audit and transfer remain separate.
