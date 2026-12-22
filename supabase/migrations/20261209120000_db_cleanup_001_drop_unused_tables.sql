-- DB-CLEANUP-001: drop seven User-DB tables this application never uses.
-- The owner approved it on 2026-12-09. That supersedes the 2026-10-28 choice
-- (R-078) to keep repository_notifications for a later notifications feature;
-- the redesigned Notifications page reads public.notifications instead.
--
-- Live state, read on 2026-12-09 (exact counts, not estimates):
--   repository_comments 0, repository_comment_votes 0,
--   repository_notifications 0, repository_cache 0, repo_claims 0,
--   repo_embeddings 0, repository_votes 1.
-- No code on main (src/, backend/, scripts/) names any of them, nor the
-- three functions dropped below. No other table has a foreign key to them,
-- no view selects from them, and none is in a Realtime publication.
--
-- Functions that go with them:
-- - create_reply_notification(): only run by trigger_reply_notification on
--   repository_comments.
-- - update_cache_fetch(): only run by trigger_cache_update on
--   repository_cache.
-- - match_repo_embeddings(...): an RPC over repo_embeddings; nothing calls it.
--
-- supabase/checks/db_cleanup_001_verify.sql confirms the result (read-only);
-- supabase/checks/db_cleanup_001_rollback.sql restores the tables' rows from
-- the backup below. No "if exists": the statements were written against the
-- live definitions, so if one is missing the whole migration stops.

-- 1. Backup, in a schema the API does not expose.
create schema db_cleanup_001_backup;
revoke all on schema db_cleanup_001_backup from public, anon, authenticated;

create table db_cleanup_001_backup.repository_comments as table public.repository_comments;
create table db_cleanup_001_backup.repository_comment_votes as table public.repository_comment_votes;
create table db_cleanup_001_backup.repository_notifications as table public.repository_notifications;
create table db_cleanup_001_backup.repository_cache as table public.repository_cache;
create table db_cleanup_001_backup.repo_claims as table public.repo_claims;
create table db_cleanup_001_backup.repo_embeddings as table public.repo_embeddings;
create table db_cleanup_001_backup.repository_votes as table public.repository_votes;

-- 2. Functions first, so nothing is left pointing at a dropped table.
drop trigger trigger_reply_notification on public.repository_comments;
drop trigger trigger_cache_update on public.repository_cache;
drop function public.create_reply_notification();
drop function public.update_cache_fetch();
-- By name alone (one overload exists), so the vector type's schema need not be on the search path.
drop function public.match_repo_embeddings;

-- 3. The tables (their policies and indexes go with them). Inside the set,
-- repository_comment_votes and repository_notifications have foreign keys to
-- repository_comments, so they go first.
drop table public.repository_comment_votes;
drop table public.repository_notifications;
drop table public.repository_comments;
drop table public.repository_cache;
drop table public.repo_claims;
drop table public.repo_embeddings;
drop table public.repository_votes;
