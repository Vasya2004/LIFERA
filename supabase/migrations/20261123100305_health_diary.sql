-- A private journal of health observations, separate from wellbeing scores.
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
comment on table public.health_diary_entries is 'Личный дневник здоровья: симптомы, самочувствие и другие наблюдения.';
comment on column public.health_diary_entries.occurred_on is 'Дата наблюдения, указанная пользователем.';
comment on column public.health_diary_entries.title is 'Краткое название наблюдения.';
comment on column public.health_diary_entries.body is 'Описание наблюдения словами пользователя; не добавлять неподтверждённый диагноз.';
comment on column public.health_diary_entries.source is 'Источник записи: app или ai.';
create index health_diary_entries_user_date_idx on public.health_diary_entries (user_id, occurred_on desc, created_at desc);
create trigger health_diary_entries_updated_at before update on public.health_diary_entries for each row execute function public.set_updated_at();
alter table public.health_diary_entries enable row level security;
revoke all on public.health_diary_entries from anon, authenticated;
grant select, insert, update, delete on public.health_diary_entries to authenticated;
create policy health_diary_owner_select on public.health_diary_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy health_diary_owner_insert on public.health_diary_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy health_diary_owner_update on public.health_diary_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy health_diary_owner_delete on public.health_diary_entries for delete to authenticated using ((select auth.uid()) = user_id);
