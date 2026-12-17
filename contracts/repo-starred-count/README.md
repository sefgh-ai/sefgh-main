# Starred count contract

**Version 1** (PERF-002, R-294, 2026-12-15): 9 cases, none marked `defect`. `GET /api/repo/starred/count` answers how many repositories the signed-in user has saved: the same `repo_collections` rows `GET /api/repo/starred` lists, counted in the database. Home's counter (`src/hooks/home/useHomeActivity.js`, through `src/lib/home/starredCount.js`) reads it. Before, Home fetched the whole list, which checks every row with GitHub, and kept only its length.

```text
node --test scripts/contracts/home-starred-count.test.mjs
cd backend && go test -count=1 ./internal/starred/ ./cmd/api/
```

## How it was written

By hand: there is no Next.js handler, and Go (`backend/internal/starred`, `CountHandler`) is the only implementation. A case gives `user` (what `auth.getUser()` answers), `client_fails` (no project settings), and `database`: the Data API's status and `Content-Range`. `expect.query` is the one Data API request (method and table, `select`, the user filter, `Prefer`); `expect.github` is every GitHub request and is always empty.

## Behaviour

- No session, or one Supabase refuses: 401 `Unauthorized`, and the database is not asked.
- The database is asked as the caller with their own token: `HEAD repo_collections?select=*&user_id=eq.<caller>` with `Prefer: count=exact`. No rows are sent back, only the total in `Content-Range`, which the Data API's maximum rows per request does not limit (unlike R-293's history count).
- The count is the number after the slash in `Content-Range`. A refused request, a missing header, or a total that is not a whole number (`*/*`) is 500 `Failed to count starred repositories`, never 0. Home shows that as unavailable.
- GitHub is never asked; the handler has no GitHub client.
- A success is `{"count": N}` with `Cache-Control: private, no-store`.

The count and the list can differ only for rows the list cannot read (a row that is not an object, which the list answers 500 to); the database never returns such a row.
