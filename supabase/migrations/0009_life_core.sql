-- LIFERA core: журнал изменений + общая лента жизни.
-- 1) change_log — каждая вставка/правка/удаление в модулях пишется сюда
--    вместе со старыми данными, поэтому любое изменение (в т.ч. от ИИ) можно откатить.
-- 2) life_timeline — единая лента событий из всех модулей (view, данные не дублируются).

-- ---------------------------------------------------------------------------
-- 1. Журнал изменений
-- ---------------------------------------------------------------------------

create table if not exists public.change_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  row_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  actor text not null default 'user' check (actor in ('user', 'ai')),
  old_data jsonb,
  new_data jsonb,
  changed_at timestamptz not null default now()
);

create index if not exists change_log_user_changed_idx
  on public.change_log (user_id, changed_at desc);
create index if not exists change_log_row_idx
  on public.change_log (table_name, row_id);

alter table public.change_log enable row level security;

-- Пользователь видит только свою историю; писать в журнал может только триггер.
create policy "change_log_select_own" on public.change_log
  for select using (auth.uid() = user_id);

-- Кто сделал изменение: ИИ-сервер шлёт заголовок x-lifera-actor: ai,
-- всё остальное считается действием пользователя.
create or replace function public.lifera_current_actor()
returns text
language sql
stable
as $$
  select case
    when nullif(current_setting('request.headers', true), '')::json ->> 'x-lifera-actor' = 'ai'
      then 'ai'
    else 'user'
  end;
$$;

create or replace function public.lifera_log_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.change_log (user_id, table_name, row_id, action, actor, old_data, new_data)
  values (
    coalesce(new.user_id, old.user_id),
    tg_table_name,
    coalesce(new.id, old.id),
    lower(tg_op),
    public.lifera_current_actor(),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'media_entries', 'travel_entries', 'activity_entries', 'thing_entries',
    'daily_habits', 'daily_habit_logs', 'creator_habits', 'creator_habit_logs',
    'wealthera_accounts', 'wealthera_movements', 'wealthera_holdings'
  ]
  loop
    execute format('drop trigger if exists lifera_change_log on public.%I', t);
    execute format(
      'create trigger lifera_change_log after insert or update or delete on public.%I
         for each row execute function public.lifera_log_change()',
      t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Общая лента жизни
-- ---------------------------------------------------------------------------
-- security_invoker: view подчиняется RLS исходных таблиц, каждый видит только своё.

create or replace view public.life_timeline
with (security_invoker = true)
as
  select id, user_id, 'vaultera' as module, type as kind, title,
         watched_date as occurred_on, rating as value, note,
         'media_entries' as source_table, created_at
    from public.media_entries
  union all
  select id, user_id, 'vaultera', 'travel', title,
         travel_date, rating, note, 'travel_entries', created_at
    from public.travel_entries
  union all
  select id, user_id, 'vaultera', 'activity', title,
         activity_date, rating, note, 'activity_entries', created_at
    from public.activity_entries
  union all
  select id, user_id, 'vaultera', 'thing', title,
         item_date, rating, note, 'thing_entries', created_at
    from public.thing_entries
  union all
  select l.id, l.user_id, 'doit', 'habit', h.title,
         l.log_date, null, l.note, 'daily_habit_logs', l.completed_at
    from public.daily_habit_logs l
    join public.daily_habits h on h.id = l.habit_id
  union all
  select l.id, l.user_id, 'doit', 'creator_habit', h.title,
         l.week_start, l.completed_count, l.note, 'creator_habit_logs', l.created_at
    from public.creator_habit_logs l
    join public.creator_habits h on h.id = l.habit_id
  union all
  select m.id, m.user_id, 'wealthera', m.type, a.name,
         m.occurred_at,
         case when m.type = 'withdrawal' then -m.amount else m.amount end,
         m.note, 'wealthera_movements', m.created_at
    from public.wealthera_movements m
    join public.wealthera_accounts a on a.id = m.account_id;
