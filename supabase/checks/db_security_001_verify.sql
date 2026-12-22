-- DB-SECURITY-001 verify (read-only; the role switch is undone by rollback).
-- Expect: 4 views with security_invoker, upsert_shared_conversation not
-- security definer, 0 public functions without a search_path, vector in
-- extensions, and the anon role seeing every user's save totals through
-- repo_collection_stats (baseline 2026-12-10: 3 repositories, 3 saves).
begin;
select
  (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
     and c.relname in ('repo_vote_stats','repo_rating_stats','repo_comment_stats','repo_collection_stats')
     and 'security_invoker=true' = any(c.reloptions)) as invoker_views,
  (select prosecdef from pg_proc where oid = 'public.upsert_shared_conversation(uuid,boolean,text,text,jsonb)'::regprocedure) as upsert_definer,
  (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
     and p.proconfig is null and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')) as functions_without_search_path,
  (select extnamespace::regnamespace::text from pg_extension where extname = 'vector') as vector_schema;
set local role anon;
select count(*) as anon_repos, coalesce(sum(total_saves), 0) as anon_saves from public.repo_collection_stats;
rollback;
