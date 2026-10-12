-- Шаг 2 плана: общая таблица событий для свободных записей + мелкие исправления безопасности.

-- ---------------------------------------------------------------------------
-- 1. Исправления безопасности (замечания проверки Supabase)
-- ---------------------------------------------------------------------------

-- handle_new_user — триггер на auth.users, вызывать его из API незачем.
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Зафиксировать путь поиска у функции, определяющей, кто сделал изменение.
create or replace function public.lifera_current_actor()
returns text
language sql
stable
set search_path = public
as $$
  select case
    when nullif(current_setting('request.headers', true), '')::json ->> 'x-lifera-actor' = 'ai'
      then 'ai'
    else 'user'
  end;
$$;

-- ---------------------------------------------------------------------------
-- 2. events: всё, для чего пока нет отдельного блока
--    (заметка, настроение, сон, мысль, любой замер)
-- ---------------------------------------------------------------------------

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (length(btrim(kind)) > 0),   -- 'note', 'mood', 'sleep', ...
  title text,
  body text,
  value numeric,                                         -- число, если есть (настроение 1-10, часы сна)
  unit text,                                             -- единица значения ('h', 'kg', ...)
  tags text[] not null default '{}',
  data jsonb not null default '{}'::jsonb,              -- любые доп. поля, которых нет в колонках
  occurred_on date not null default current_date,
  source text not null default 'app' check (source in ('app', 'ai', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- запись не должна быть совсем пустой
  check (title is not null or body is not null or value is not null)
);

create index if not exists events_user_date_idx on public.events (user_id, occurred_on desc);
create index if not exists events_user_kind_idx on public.events (user_id, kind);
create index if not exists events_tags_idx on public.events using gin (tags);

create trigger events_set_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

alter table public.events enable row level security;

create policy "events_select_own" on public.events
  for select using ((select auth.uid()) = user_id);
create policy "events_insert_own" on public.events
  for insert with check ((select auth.uid()) = user_id);
create policy "events_update_own" on public.events
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "events_delete_own" on public.events
  for delete using ((select auth.uid()) = user_id);

-- Подключение к истории изменений и общей ленте по шаблону из 0010.
select public.lifera_register_block('events', 'journal',
  p_kind_expr => 'kind',
  p_title_expr => $e$coalesce(title, left(body, 80), kind)$e$,
  p_date_expr => 'occurred_on',
  p_value_expr => 'value',
  p_note_expr => 'body');
