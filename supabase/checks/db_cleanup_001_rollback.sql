-- DB-CLEANUP-001 rollback: bring the seven tables back with their rows.
-- The backup keeps columns and rows only. Constraints, indexes, row-level
-- security policies, the two triggers and the three functions are not in it;
-- recreate them from the Supabase daily backup or point-in-time recovery if
-- a table is needed again with its old rules. Until then the restored tables
-- are closed to the API's roles.
begin;
create table public.repository_comments as table db_cleanup_001_backup.repository_comments;
create table public.repository_comment_votes as table db_cleanup_001_backup.repository_comment_votes;
create table public.repository_notifications as table db_cleanup_001_backup.repository_notifications;
create table public.repository_cache as table db_cleanup_001_backup.repository_cache;
create table public.repo_claims as table db_cleanup_001_backup.repo_claims;
create table public.repo_embeddings as table db_cleanup_001_backup.repo_embeddings;
create table public.repository_votes as table db_cleanup_001_backup.repository_votes;
alter table public.repository_comments enable row level security;
alter table public.repository_comment_votes enable row level security;
alter table public.repository_notifications enable row level security;
alter table public.repository_cache enable row level security;
alter table public.repo_claims enable row level security;
alter table public.repo_embeddings enable row level security;
alter table public.repository_votes enable row level security;
commit;
