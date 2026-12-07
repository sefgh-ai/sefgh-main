# Settings backend gaps (found in the Settings redesign)

Written in SETTINGS-002 (Claude Code, 2026-12-05) at the owner's request: the redesign found Settings controls that claimed to do things no backend does. The owner chose honest UI now ("not available yet", "coming soon", "saved on this device") and asked for the real fixes to be logged so a later backend task can pick them up quickly. Each section says what the UI shows today, what to build, and where the UI switches over.

Rules that apply to every item (from `AGENTS.md`): new server work goes in Go (`backend/`), one bounded task at a time, off until enabled; a verified Supabase bearer, never hand-parsed cookies; user-scoped access unless an item needs admin rights, and then only on the server; no live RLS, trigger or schema is assumed from source; production schema changes only through an approved migration file in `supabase/migrations/`; a contract under `contracts/<name>/` before the route is used.

## 1. Delete account (R-246)

- **Before:** `DataControlsTab.jsx` asked for "DELETE" and showed "Account deletion initiated". Nothing was deleted.
- **Now:** a "Not available yet" row in Data and privacy › Delete account.
- **Build:** `DELETE /api/account` in Go.
  - Bearer-verified caller; deletes only the caller's own account.
  - Needs the Supabase service role on the server (Auth admin `deleteUser`). The key never reaches the browser.
  - Deletes or anonymises the caller's rows first, then the Auth user, then the avatar folder.
- **Data to account for:** these tables are referenced by the source. Recheck the live schema, foreign keys and `ON DELETE` rules before writing the order (`docs/database/user-db.md` is a snapshot).
  - `profiles`, `onboarding_data`, `user_stats`
  - `search_history`, `user_conversations` (and their shares), `repo_collections`, `repo_votes`, `repo_ratings`, `repo_comments`, `repo_submissions`, `notifications`
  - `api_keys`, `api_logs`, `api_limits`
  - Storage bucket `avatars`, the folder named with the user's id.
  - Decide whether public contributions (comments, submissions) are deleted or kept anonymised. **Owner decision.**
- **UI switch-over:**
  - Replace the badge in `src/components/settings/DataControlsTab.jsx` ("Delete account" group) with a confirmation that asks the person to type their email or "DELETE".
  - Call the route, then `signOut({ scope: "global" })`.
  - Show a failure honestly: nothing deleted.
- **Done when:** a contract covers the cases (own account, unauthenticated 401, partial failure leaves the account usable), an integration test runs against a test project, and R-246 is updated.

## 2. Export your data (R-247)

- **Before:** "Export requested! Check your email within 24 hours." Nothing was sent.
- **Now:** a "Not available yet" row in Data and privacy › Your data.
- **Build:** `GET /api/account/export` in Go.
  - Bearer-verified and user-scoped (the caller's own rows only, through the same user-scoped access as the rest).
  - Returns one JSON document for download: profile, onboarding answers, search history, conversations, starred repositories, votes, ratings, comments, submissions, notifications, API key metadata (never secrets), and the device-only settings the browser holds.
  - A file download avoids the need for email; email delivery would need a mail provider. **Owner decision** if wanted.
- **UI switch-over:** an "Export" button in the "Your data" group that downloads the file.
- **Done when:** a contract pins the shape and the user scoping, and R-247 is updated.

## 3. Feedback (R-248)

- **Before:** Settings › Feedback waited 1.5 s and thanked the person, discarding the text, rating and images. `/feedback` and `/contact` fake their sends the same way, and the only address shown (`support@sefgh.org`) is on the discontinued domain (R-232).
- **Now:** Settings shows "Coming soon" and a link to Status. `/feedback` and `/contact` are unchanged and still fake. Fix them in their own redesign task, or point them at this route once it exists.
- **The old form, to rebuild:**
  - Type: bug report, feature request, question or general feedback.
  - A description of at least 10 characters.
  - A 1 to 5 star rating.
  - Up to 3 images of at most 5 MB each.
- **Build:** choose a destination. **Owner decision.**
  - (a) A `feedback` table through an approved migration, insert-only for the signed-in user, read by the owner only; images in a private bucket.
  - (b) Forward to an inbox the owner controls (needs a mail provider and a live address).
  - (c) A GitHub issue in a repository the owner chooses (needs a server token).
  - Either way: `POST /api/feedback` in Go, rate-limited per user, with a size limit.
- **UI switch-over:** restore the form in `src/components/settings/FeedbackTab.jsx` with a real submit, a real success message and a failure message that keeps the text.
- **Done when:** a contract covers validation, unauthenticated use (decide whether it is allowed) and rate limits, and R-248 is updated.

## 4. Preferences on the server (R-242, R-251; later)

- **Before:** Notifications and Personalize choices were never stored.
- **Now:** the owner chose to keep them in this browser (`src/lib/settings/device-prefs.js`, keys `sefgh.settings.notifications` and `sefgh.settings.personalize`). The page says they are saved on this device and that nothing uses them yet.
- **Build when something reads them** (notification sending, search defaults):
  - A per-user preferences row (a `user_preferences` table, or columns on `profiles`) through an approved migration.
  - `GET` and `PUT /api/preferences` in Go, user-scoped.
  - On first load after it ships, copy the device values up once, then read from the server.
- **UI switch-over:** `useDevicePrefs` becomes a hook that reads and writes the route. The sections keep their props.

## 5. Not backend, recorded for completeness

- **Search history pause (R-249):** the owner chose an honest note and a working Clear instead of a pause switch. A real pause would need a stored flag checked wherever history is saved (`saveSearchHistory` callers and the Go route).
- **Two-factor (R-007):** owner-deferred; it stays "coming soon".
