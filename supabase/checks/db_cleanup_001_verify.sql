-- DB-CLEANUP-001 verify (read-only). Expect: 0 tables and 0 functions left
-- in public, and seven backup tables whose total row count is 1.
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename in
    ('repository_comments','repository_comment_votes','repository_notifications',
     'repository_cache','repo_claims','repo_embeddings','repository_votes')) as public_tables_left,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in
    ('create_reply_notification','update_cache_fetch','match_repo_embeddings')) as public_functions_left,
  (select count(*) from pg_tables where schemaname = 'db_cleanup_001_backup') as backup_tables,
  (select (select count(*) from db_cleanup_001_backup.repository_comments)
        + (select count(*) from db_cleanup_001_backup.repository_comment_votes)
        + (select count(*) from db_cleanup_001_backup.repository_notifications)
        + (select count(*) from db_cleanup_001_backup.repository_cache)
        + (select count(*) from db_cleanup_001_backup.repo_claims)
        + (select count(*) from db_cleanup_001_backup.repo_embeddings)
        + (select count(*) from db_cleanup_001_backup.repository_votes)) as backup_rows;
