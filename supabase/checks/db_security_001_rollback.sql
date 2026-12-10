-- DB-SECURITY-001 rollback: back to the definitions read on 2026-12-10.
begin;
alter extension vector set schema public;

alter view public.repo_vote_stats reset (security_invoker);
alter view public.repo_rating_stats reset (security_invoker);
alter view public.repo_comment_stats reset (security_invoker);
create or replace view public.repo_collection_stats as
  select repo_full_name, count(distinct user_id) as total_saves
  from public.repo_collections
  group by repo_full_name;
alter view public.repo_collection_stats reset (security_invoker);
drop function public.repo_collection_totals();

alter function public.upsert_shared_conversation(uuid, boolean, text, text, jsonb) security definer;

create or replace function public.increment_platform_stat(key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.platform_stats
  set stat_value = stat_value + 1,
      updated_at = now()
  where stat_key = key;
end;
$$;

alter function public.handle_notification_read() reset search_path;
alter function public.handle_updated_at() reset search_path;
alter function public.is_trending_data_stale() reset search_path;
alter function public.update_comment_vote_count() reset search_path;
alter function public.update_conversation_message_count() reset search_path;
alter function public.update_conversation_updated_at() reset search_path;
alter function public.update_onboarding_updated_at() reset search_path;
alter function public.update_profiles_updated_at() reset search_path;
alter function public.update_shared_conversation_updated_at() reset search_path;
alter function public.update_trending_updated_at() reset search_path;
alter function public.update_updated_at_column() reset search_path;
alter function public.update_user_stats_updated_at() reset search_path;
commit;
