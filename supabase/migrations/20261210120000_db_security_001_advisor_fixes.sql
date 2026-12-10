-- DB-SECURITY-001 (R-290): Supabase security-advisor findings on User-DB.
-- The owner asked for the fix on 2026-12-10. Live definitions read the same
-- day; behaviour the app relies on is kept.
--
-- 1. Views that ran with their creator's rights (lint 0010, ERROR).
--    repo_vote_stats, repo_rating_stats and repo_comment_stats read tables
--    whose select policies already show those rows to everyone (all votes,
--    all ratings, non-deleted comments), so running them as the caller gives
--    the same rows. Nothing in src/ or backend/ reads them.
--    repo_collection_stats is read by the Go collect handler
--    (backend/internal/collect/handler.go, R-083) to count every user's saves,
--    while repo_collections shows each user only their own rows. The count
--    moves into repo_collection_totals(), which runs with its owner's rights
--    and returns only per-repository totals, as the view did; the view, with
--    the same columns, now runs as the caller and reads that function.
--
-- 2. upsert_shared_conversation ran with its owner's rights (lint 0029).
--    It only updates or inserts rows whose created_by is auth.uid(), which
--    the policy "Owners can manage their shares" (ALL, auth.uid() =
--    created_by) already allows the caller, and authenticated has insert,
--    update and select on the table. Running it as the caller returns the
--    same row and lets row-level security enforce the rule.
--
-- 3. increment_platform_stat(key) must keep its owner's rights (callers
--    cannot update platform_stats), but any signed-in user could raise any
--    counter, including repos_indexed and registered_users. The app only
--    sends 'total_searches' (backend/internal/searchhistory/handler.go), so
--    every other key is now ignored. The lint 0029 warning remains, accepted.
--
-- 4. Twelve functions had no fixed search_path (lint 0011).
--
-- 5. The vector extension was in public (lint 0014). Only the backup table
--    db_cleanup_001_backup.repo_embeddings still has a vector column; it
--    follows the type to the extensions schema.
--
-- Not here: leaked-password protection, an Auth setting in the dashboard.
-- supabase/checks/db_security_001_verify.sql confirms the result;
-- supabase/checks/db_security_001_rollback.sql undoes it.

-- 1. Views
alter view public.repo_vote_stats set (security_invoker = true);
alter view public.repo_rating_stats set (security_invoker = true);
alter view public.repo_comment_stats set (security_invoker = true);

create function public.repo_collection_totals()
returns table (repo_full_name text, total_saves bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select c.repo_full_name, count(distinct c.user_id)
  from public.repo_collections c
  group by c.repo_full_name
$$;

create or replace view public.repo_collection_stats
with (security_invoker = true) as
  select t.repo_full_name, t.total_saves from public.repo_collection_totals() t;

-- 2. Shares run as the caller
alter function public.upsert_shared_conversation(uuid, boolean, text, text, jsonb) security invoker;

-- 3. Only the counter the app uses
create or replace function public.increment_platform_stat(key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if key is distinct from 'total_searches' then
    return;
  end if;
  update public.platform_stats
  set stat_value = stat_value + 1,
      updated_at = now()
  where stat_key = key;
end;
$$;

-- 4. Fixed search_path
alter function public.handle_notification_read() set search_path = public, pg_temp;
alter function public.handle_updated_at() set search_path = public, pg_temp;
alter function public.is_trending_data_stale() set search_path = public, pg_temp;
alter function public.update_comment_vote_count() set search_path = public, pg_temp;
alter function public.update_conversation_message_count() set search_path = public, pg_temp;
alter function public.update_conversation_updated_at() set search_path = public, pg_temp;
alter function public.update_onboarding_updated_at() set search_path = public, pg_temp;
alter function public.update_profiles_updated_at() set search_path = public, pg_temp;
alter function public.update_shared_conversation_updated_at() set search_path = public, pg_temp;
alter function public.update_trending_updated_at() set search_path = public, pg_temp;
alter function public.update_updated_at_column() set search_path = public, pg_temp;
alter function public.update_user_stats_updated_at() set search_path = public, pg_temp;

-- 5. Extension out of public
alter extension vector set schema extensions;
