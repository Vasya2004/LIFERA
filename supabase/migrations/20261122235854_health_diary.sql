-- Private diary entries and an independently revocable AI consent.
create table public.health_diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  occurred_on date not null,
  title text not null check (length(btrim(title)) between 1 and 160),
  body text not null check (length(btrim(body)) between 1 and 10000),
  source text not null default 'app' check (source in ('app', 'ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index health_diary_entries_user_date_idx on public.health_diary_entries(user_id, occurred_on desc, created_at desc);
create trigger health_diary_entries_updated_at before update on public.health_diary_entries for each row execute function public.set_updated_at();
alter table public.health_diary_entries enable row level security;
revoke all on public.health_diary_entries from anon, authenticated;
grant select, insert, update, delete on public.health_diary_entries to authenticated;
create policy health_diary_owner_select on public.health_diary_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy health_diary_owner_insert on public.health_diary_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy health_diary_owner_update on public.health_diary_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy health_diary_owner_delete on public.health_diary_entries for delete to authenticated using ((select auth.uid()) = user_id);

create table public.health_diary_ai_access (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  oauth_client_id text,
  updated_at timestamptz not null default now()
);
alter table public.health_diary_ai_access enable row level security;
revoke all on public.health_diary_ai_access from anon, authenticated;
grant select, insert, update, delete on public.health_diary_ai_access to authenticated;
create policy health_diary_ai_access_owner on public.health_diary_ai_access for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- OAuth clients cannot enable their own access or modify existing entries.
create policy health_diary_ai_access_oauth_insert on public.health_diary_ai_access as restrictive for insert to authenticated with check ((select auth.jwt() ->> 'client_id') is null);
create policy health_diary_ai_access_oauth_update on public.health_diary_ai_access as restrictive for update to authenticated using ((select auth.jwt() ->> 'client_id') is null) with check ((select auth.jwt() ->> 'client_id') is null);
create policy health_diary_ai_access_oauth_delete on public.health_diary_ai_access as restrictive for delete to authenticated using ((select auth.jwt() ->> 'client_id') is null);
create policy health_diary_oauth_access on public.health_diary_entries as restrictive for all to authenticated
using ((select auth.jwt() ->> 'client_id') is null or exists (select 1 from public.health_diary_ai_access a where a.user_id = (select auth.uid()) and a.enabled and a.oauth_client_id = (select auth.jwt() ->> 'client_id')))
with check ((select auth.jwt() ->> 'client_id') is null or exists (select 1 from public.health_diary_ai_access a where a.user_id = (select auth.uid()) and a.enabled and a.oauth_client_id = (select auth.jwt() ->> 'client_id')));
create policy health_diary_oauth_no_update on public.health_diary_entries as restrictive for update to authenticated using ((select auth.jwt() ->> 'client_id') is null) with check ((select auth.jwt() ->> 'client_id') is null);
create policy health_diary_oauth_no_delete on public.health_diary_entries as restrictive for delete to authenticated using ((select auth.jwt() ->> 'client_id') is null);
create policy health_diary_oauth_source on public.health_diary_entries as restrictive for insert to authenticated with check ((select auth.jwt() ->> 'client_id') is null or source = 'ai');
-- Keep OAuth-issued tokens confined to this diary even when used directly with the Data API.
do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and c.relrowsecurity and c.relname not in ('health_diary_entries','health_diary_ai_access') loop
    execute format('create policy %I on public.%I as restrictive for all to authenticated using ((select auth.jwt() ->> ''client_id'') is null) with check ((select auth.jwt() ->> ''client_id'') is null)', 'lifera_no_oauth_client', t.relname);
  end loop;
end $$;
create policy lifera_no_oauth_client on storage.objects as restrictive for all to authenticated using ((select auth.jwt() ->> 'client_id') is null) with check ((select auth.jwt() ->> 'client_id') is null);
