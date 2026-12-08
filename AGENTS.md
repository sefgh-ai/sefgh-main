# SEFGH shared agent instructions

These instructions are shared by Codex and Claude Code. User instructions take precedence.

## Read before working

The project's documents are far larger than a session can hold (`docs/coordination.md` alone is over 800 KB). Do not read them whole. Read what the task needs:

**Every task**

1. `node scripts/agent-handoff.mjs --status`, `git status --short` and the current commit.
2. `npm run brief`: prints "Current state" and the two newest records of `docs/coordination.md`. `npm run brief -- <task ID>` prints one record, `npm run brief -- --list` the headings. Older records are history; search them (`rg -n "<task ID>" docs/coordination.md`), do not load them.

**Then by task, searching for the section you need rather than reading the file**

| Task | Read |
|---|---|
| A bug or UI fix | The entry's row in `docs/bug-register.md` (`rg -n "^| R-123 " docs/bug-register.md`); `docs/next-agent-briefing.md` sections 5 (the fix recipe) and 7 (traps) |
| A Go route, a port or a contract | `docs/adr/0002-go-backend.md` (the phase and gate you are in, and the decisions log); `backend/README.md`; the route's `contracts/<name>/README.md`; the route's part of `docs/backend-map.md` |
| Retiring old logic (Phase 7) | `docs/migration-boundaries.md`, `docs/plans/phase7-retirement.md` |
| Database or Supabase | `docs/database/user-db.md`, `supabase/README.md` |
| Cutover or deployment | `docs/cutover.md` |
| Reviewing another agent's work | Its record (`npm run brief -- <task ID>`) and the matching part of `docs/claude-review.md` |
| Page QA | `.claude/skills/qa-pages/SKILL.md` (plain Markdown; any agent can follow it) |

`docs/adr/0001-rust-backend.md` is superseded and kept only as a record. Do not implement it.

The architecture snapshot is based on commit `42759dd`; recheck affected source when it changes. The accepted ADR authorizes its staged plan. It does not authorize skipping a phase gate, cutting a route over, or deploying.

## Project facts

- Next.js App Router, JavaScript/JSX, React, Tailwind, Supabase.
- API handlers: `src/app/api/**/route.js`. Auth callback: `src/app/auth/callback/route.js`. Session refresh: `src/proxy.js`.
- Go backend: `backend/`, one Go module using only the standard library. Routes move there one at a time and stay off until enabled by environment variables. See `backend/README.md`.
- Contracts: `contracts/` holds fixtures that every implementation of a route must pass.
- Browser data access is substantial: `src/lib/supabase`, hooks, contexts, and playground components. Migrating API routes alone is not a full backend migration.
- Checks for the app: `npm run lint`, `npm run build`, and `npm run test:contracts` (fixtures against the Next.js handlers). There is no general `npm test` script. `npm run lint` fails on any error or warning (`--max-warnings 0`, since BUG-010); see `docs/backend-map.md`.
- Checks for Go, run inside `backend/`: `go test ./...`, `go vet ./...`, and `gofmt -l .`, which must print nothing.
- After fixture changes, use `go test -count=1 ./...`: `contracts/` is outside the Go module, so cached results are not verification of changed fixtures.
- Go is installed for the owner's Windows user at `%LOCALAPPDATA%\Programs\Go\bin`. A shell started before the install may not find `go`; add that folder to `PATH` for the command.
- A new worktree has no `node_modules`: run `npm ci` in it before `npm run lint`, `npm run build` or `npm run test:contracts`.
- Claude Code only: `.claude/agents/page-qa.md` is a read-only page-QA subagent; `.claude/skills/` holds `qa-pages` and `bug-fix`. They point at the documents above and add no rules of their own.
- Local secrets live outside shared documentation. Never copy `.env.local`, tokens, cookie values, or private agent transcripts into handoffs.

## Cooperation

- Use one writer in this checkout. The other agent reviews read-only. Record the active task, owner, files, and base commit in `docs/coordination.md` before implementation.
- For concurrent implementation, use separate branches/worktrees and assign non-overlapping tasks first. Create worktrees from the branch named in `docs/coordination.md`, so they inherit these documents. A Markdown ownership record is a coordination convention, not a filesystem lock.
- Before taking over, confirm the previous writer has released the task and re-read the diff. Do not reset, clean, stash, or overwrite another agent's work.
- Keep decisions in the ADR and current progress in the coordination file. Avoid separate conflicting plans in private agent memory.
- Before calling a bounded task finished, update `docs/coordination.md` in the same change with the task ID, owner/reviewer, base and resulting commit (or explicitly uncommitted state), changed files, checks and outcomes, unverified dependencies, remaining gates, the next bounded task, and writer release. Put the record directly under "Current state", newest first. Claim a peer review only when it actually ran. Distinguish implementation complete, review complete, and deployed; none implies the others. Keep prior results attributed to the agent that ran them.
- Record new decisions or disagreements in the active ADR or `docs/claude-review.md`, and update `docs/backend-map.md` when architecture changes. Log outcomes and evidence, never secrets or private transcripts. The incoming agent must read the handoff; writing it does not notify or synchronize an already-running session.
- Keep the reviewer read-only unless the user or the current task explicitly assigns implementation. Do not recursively launch more agents by default.

## Writer flag and verification lease (every session, every checkout)

These apply to every agent session: Codex, Claude Code in the terminal, and every Claude Code desktop session, including those in `.claude/worktrees/*`. Each checkout has its own `docs/coordination.md` flag and its own lease file, and the Git Agent reads both, so follow this in whichever checkout you edit. In Claude Code, the SessionStart hook in `.claude/settings.json` (`scripts/session-start-status.mjs`) prints the current state at the start of each session. It only reads the state and never takes a flag.

1. **Check first.** Run `node scripts/agent-handoff.mjs --status` before your first edit. Edit only when it reports `IDLE_CLEAN`, `READY_VERIFIED` or `READY_NEEDS_VERIFY` with `writerReleased: true`.
2. **Take the flag before editing.** Set `- **Active writer:**` in `docs/coordination.md` to you, the task ID, branch, base commit and files, and confirm `--status` now reports `WRITER_ACTIVE`. The Git Agent does not synchronize a checkout with an active writer.
3. **Release it when you stop.** Write the handoff record, set `Active writer: none`, commit if the task calls for it, then run `npm run handoff`. That script takes the verification lease, runs the checks and drops the lease itself; do not take the lease by hand. The Git Agent then monitors, verifies and synchronizes the repository. Paused work gets a paused/incomplete checkpoint and no handoff run (see "Low-capacity checkpoint").
4. **Busy means hands off.** On `VERIFICATION_BUSY`, `STATUS_ERROR` or someone else's `WRITER_ACTIVE`: do not edit, commit, synchronize or start checks. Wait for the owner (`Wait-Process -Id <pid>` for a lease), then check `--status` again. Never reset, delete or steal a lease or another writer's flag; an interrupted or unknown lease is recovered only after verifying that its owner and child processes have stopped, as `docs/verification/handoff-concurrency.md` says. A lease coordinates cooperating agents; it is not a filesystem or Git lock.
5. **No waiting while holding.** Do not hold the flag while you wait on the owner, CI, a review or another agent. Release it, or write a paused checkpoint, first. This is what stops two agents, or an agent and the Git Agent, from waiting on each other.

## Redesign integration branch and deploy hold (owner, 2026-11-07)

The UI redesign (the "Commit" direction in the SEFGH Design System artifact: LANDING-001, HOME-001, SEARCH-001 and every page after them) collects on its own long-lived branch, **`redesign/integration`**, until the owner says it is finished.

1. **Base and target.** Start every redesign task from `redesign/integration`, not from `main`. A finished redesign task's branch is merged **into `redesign/integration`**, never into `main`.
2. **Keep the history.** Merge with a merge commit (`git merge --no-ff`). Do not squash, rebase or force-push `redesign/integration`; every task's commits stay visible.
3. **Keep it current.** Merge `main` into `redesign/integration` when `main` moves (backend work, bug fixes), so the redesign is always tested against today's backend. Do not merge `redesign/integration` into `main` in the other direction.
4. **Check the backend connection locally.** Test the integration branch on a developer machine with the real `.env.local` and, where a route runs in Go, the Go backend from `backend/`. Nothing is deployed for these checks. Record what was checked, and against which data, in the handoff.
5. **No deploys.** `vercel.json` turns off Vercel deployments for `main` and for `redesign/integration` (`git.deploymentEnabled`). Agents never deploy, never lift or edit this hold, and never merge the redesign into `main`. Only the owner does that, together with retiring the old UI, when the redesign is finished.
6. **Old UI stays until then.** Pages not yet redesigned keep the old components. A final, bounded clean-up task removes the unused old UI on `redesign/integration` before the owner's merge to `main`.
7. **One worktree at a time.** Keep at most one redesign worktree alive. When its branch is merged into `redesign/integration`, the Git Agent removes the worktree and deletes the task branch.

## Bugs and broken UI/UX (Phase 6)

- When you find a bug or a broken UI/UX path, add it to `docs/bug-register.md` in the same change, even if you do not fix it. Take the next free ID; never renumber or reuse one. Branches and worktrees each carry their own copy of the register, so the next free ID is one above the highest on any of them, not only yours: `git grep -ohE "R-[0-9]{3}|BUG-[0-9]{3}" $(git for-each-ref --format="%(refname)" refs/heads) -- docs/bug-register.md | sort -u | tail`.
- Fix entries in bounded `BUG-0NN` tasks. Fixing recorded bugs is approved. If an entry's Needs column says `owner`, write the options and ask before fixing. Only the owner defers an entry.
- A fix to contract-pinned behaviour follows "Change a contract" below. Every fix ships with something that would catch the bug again, and updates the entry's status with the task and commit.
- Fix each bug once (owner, 2026-10-14). Browser code stays in React, so UI bugs are fixed there. A backend bug is fixed in Go, after its route is cut over and the Next.js handler retired. A port first reproduces the Next.js behaviour, defects included, so the two can be compared before cutover; it does not fix them on the way. Do not fix a backend bug in a Next.js handler and then again in Go. The exception is a security, privacy or data-loss bug in live Next.js code, which is fixed where it is live, at once.
- Phase 7 (retiring old logic) does not start until Phase 6's gate in ADR-0002 is met.

## Low-capacity checkpoint (owner requirement)

- If the agent's visible remaining usage, token, or context budget reaches approximately **3–5%**, stop implementation immediately. Reserve that capacity for a durable handoff, not another code change or long test run. Also checkpoint when a usage-limit warning indicates that the session may end soon.
- Do not invent a remaining-usage percentage. If account usage is not visible, say so and use available context/budget warnings or the owner's low-usage notice. Do not promise automatic monitoring of an unavailable meter.
- Before stopping, update `docs/coordination.md` with the task ID, owner, branch and base/current commit, actual working-tree state and changed files, completed and unfinished work, exact checks run and their outcomes, tests not yet run, known failures, remaining gates, and the next concrete command or edit. Mark the task **paused / incomplete**, not complete. Never include secrets or private transcripts.
- Leave files in place. Do not reset, clean, stash, commit partial work merely to tidy it, or overwrite another agent's changes. Record any partial edit or currently failing check explicitly. Set **Active writer: none** after the checkpoint is written.
- If the bounded task is incomplete, do **not** run `npm run handoff` merely to signal completion: that script signals the Git Agent to synchronize. Use the documentation checkpoint and tell the owner the task needs pickup. Run the normal handoff only when the bounded task is actually complete and its checks can finish.
- The incoming agent must read the checkpoint, inspect Git status and the diff, then claim the writer role before continuing. A checkpoint does not notify a running agent; do not claim another agent has received or accepted it without evidence.

## Go tutorial removed

`learn-go/` was removed from the repository at the owner's request (2026-11-05, TUTORIAL-REMOVE-001); the owner keeps a local copy. Go changes no longer need a lesson, and handoff and CI no longer run lesson checks. Older handoff records that mention lessons are history.

## Migration constraints

- Preserve existing UI contracts on a port, including status codes, nulls, field names, and caching behavior. Record behavior that looks wrong as a `defect` fixture; do not silently fix or silently copy it.
- Change a contract only with the owner's approval, and change the fixtures and every implementation of that route in one commit.
- Read query strings and percent-encode with `backend/internal/jscompat` wherever a contract pins the result. Go's `net/url` behaves differently from the JavaScript the contracts were recorded from.
- Keep Supabase Auth, database, Storage, and Realtime initially. Preserve user-scoped authorization; a privileged database connection is not equivalent to the current user-scoped client.
- Do not hand-parse Supabase SSR cookies in Go. Design a verified bearer-token boundary while the existing Next.js session machinery remains.
- Do not infer live RLS, triggers, RPC bodies, or deployed services from source calls. Obtain and verify their definitions before migrating affected writes.
- Keep semantic-search embedding models, dimensions, vector columns, RPC signatures, and result formats consistent. Equal vector dimensions do not make different models compatible.
- Add a third-party Go dependency only when the standard library cannot reasonably do the job, and record why in the ADR.
- No performance or cost claims without measurements. Keep rollback per route/domain and avoid dual writes.
- For application changes, run relevant checks and report existing failures honestly. Documentation-only changes need link/reference and diff checks, not a production build.
