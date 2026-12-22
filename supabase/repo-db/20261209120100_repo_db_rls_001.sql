-- REPO-DB-RLS-001 (Repo-DB, project kiadrbqkkmncoblpcobo; not User-DB, so it
-- lives outside supabase/migrations). Owner approved 2026-12-09.
--
-- Nine public tables had row-level security off, so anyone holding Repo-DB's
-- public anon key could read, change or delete every row (Supabase security
-- advisor "rls_disabled", critical). Turning it on with no policies closes
-- them to the anon and authenticated roles. The only client in this
-- repository, the Go reposync worker (backend/cmd/reposync), uses
-- REPOSYNC_SUPABASE_SERVICE_KEY; the service role bypasses row-level
-- security, so it is unaffected. The Next.js app reads only User-DB.
--
-- ReposMeta-Research already had it on. Undo: the same statements with
-- "disable".
alter table public.topic_list enable row level security;
alter table public."ReposMeta" enable row level security;
alter table public.session_snapshots enable row level security;
alter table public.topic_processing_history enable row level security;
alter table public.api_key_usage_log enable row level security;
alter table public.error_events enable row level security;
alter table public.repo_analysis enable row level security;
alter table public.repositories_search enable row level security;
alter table public.repo_chunks enable row level security;
