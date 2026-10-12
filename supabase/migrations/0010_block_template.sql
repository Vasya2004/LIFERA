-- Шаблон блока: единый способ подключить таблицу к истории изменений и общей ленте.
--
-- Было: список таблиц для истории и текст ленты поддерживались вручную (0009).
-- Стало: реестр life_blocks + функция lifera_register_block(). Новый блок = один вызов.
-- Лента life_timeline теперь собирается из реестра автоматически.
--
-- Новый блок подключается так (в миграции, после create table):
--   select public.lifera_register_block(
--     'my_table', 'my_module',
--     p_kind_expr => $e$'note'$e$, p_title_expr => 'title', p_date_expr => 'created_at'::text);
-- Без p_title_expr таблица только пишется в историю (без строки в ленте).
-- Проверка, что ничего не забыто:  select * from public.lifera_check_blocks();  -- должно быть пусто

-- ---------------------------------------------------------------------------
-- Реестр блоков (только для миграций, пользователям недоступен)
-- ---------------------------------------------------------------------------

create table if not exists public.life_blocks (
  table_name text primary key,
  module text not null,
  kind_expr text,
  title_expr text,
  date_expr text,
  value_expr text not null default 'null',
  note_expr text not null default 'null',
  created_expr text not null default 'created_at',
  from_sql text,
  id_expr text not null default 'id',
  user_expr text not null default 'user_id',
  created_at timestamptz not null default now()
);

-- RLS включён и политик нет: через API реестр недоступен никому, кроме владельца базы.
alter table public.life_blocks enable row level security;

-- ---------------------------------------------------------------------------
-- Сборка ленты из реестра
-- ---------------------------------------------------------------------------

create or replace function public.lifera_rebuild_timeline()
returns void
language plpgsql
set search_path = public
as $$
declare
  q text;
begin
  select string_agg(
    format(
      'select (%s)::uuid as id, (%s)::uuid as user_id, %L::text as module, (%s)::text as kind, '
      || '(%s)::text as title, (%s)::date as occurred_on, (%s)::numeric as value, (%s)::text as note, '
      || '%L::text as source_table, (%s)::timestamptz as created_at from %s',
      id_expr, user_expr, module, kind_expr,
      title_expr, date_expr, value_expr, note_expr,
      table_name, created_expr, coalesce(from_sql, 'public.' || quote_ident(table_name))
    ),
    E'\nunion all\n' order by module, table_name
  )
  into q
  from public.life_blocks
  where title_expr is not null;

  if q is null then
    raise exception 'В реестре life_blocks нет ни одного блока для ленты';
  end if;

  drop view if exists public.life_timeline;
  execute 'create view public.life_timeline with (security_invoker = true) as ' || q;
end;
$$;

-- ---------------------------------------------------------------------------
-- Подключение блока
-- ---------------------------------------------------------------------------

create or replace function public.lifera_register_block(
  p_table text,
  p_module text,
  p_kind_expr text default null,
  p_title_expr text default null,
  p_date_expr text default null,
  p_value_expr text default 'null',
  p_note_expr text default 'null',
  p_created_expr text default 'created_at',
  p_from_sql text default null,
  p_id_expr text default 'id',
  p_user_expr text default 'user_id'
)
returns void
language plpgsql
set search_path = public
as $$
declare
  rel regclass := to_regclass('public.' || quote_ident(p_table));
begin
  if rel is null then
    raise exception 'Таблицы public.% не существует', p_table;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = p_table and column_name in ('id', 'user_id')
    having count(*) = 2
  ) then
    raise exception 'В таблице % должны быть колонки id и user_id', p_table;
  end if;
  if not (select relrowsecurity from pg_class where oid = rel) then
    raise exception 'В таблице % не включена защита строк (RLS)', p_table;
  end if;
  if p_title_expr is not null and (p_kind_expr is null or p_date_expr is null) then
    raise exception 'Для ленты нужны kind, title и date вместе';
  end if;

  execute format('drop trigger if exists lifera_change_log on public.%I', p_table);
  execute format(
    'create trigger lifera_change_log after insert or update or delete on public.%I
       for each row execute function public.lifera_log_change()',
    p_table
  );

  insert into public.life_blocks (
    table_name, module, kind_expr, title_expr, date_expr, value_expr, note_expr,
    created_expr, from_sql, id_expr, user_expr
  ) values (
    p_table, p_module, p_kind_expr, p_title_expr, p_date_expr, p_value_expr, p_note_expr,
    p_created_expr, p_from_sql, p_id_expr, p_user_expr
  )
  on conflict (table_name) do update set
    module = excluded.module,
    kind_expr = excluded.kind_expr,
    title_expr = excluded.title_expr,
    date_expr = excluded.date_expr,
    value_expr = excluded.value_expr,
    note_expr = excluded.note_expr,
    created_expr = excluded.created_expr,
    from_sql = excluded.from_sql,
    id_expr = excluded.id_expr,
    user_expr = excluded.user_expr;

  perform public.lifera_rebuild_timeline();
end;
$$;

-- ---------------------------------------------------------------------------
-- Проверка: какие таблицы с user_id не подключены как надо
-- ---------------------------------------------------------------------------
-- life_areas: заморожена (старый конструктор), в блоки не входит.

create or replace function public.lifera_check_blocks()
returns table (table_name text, problem text)
language sql
stable
set search_path = public
as $$
  with candidates as (
    select c.relname::text as t, c.oid, c.relrowsecurity
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname not in ('change_log', 'life_blocks', 'life_areas')
      and exists (
        select 1 from information_schema.columns col
        where col.table_schema = 'public' and col.table_name = c.relname and col.column_name = 'user_id'
      )
  )
  select t, 'нет защиты строк (RLS)' from candidates where not relrowsecurity
  union all
  select t, 'нет триггера истории изменений'
    from candidates
    where not exists (
      select 1 from pg_trigger g where g.tgrelid = candidates.oid and g.tgname = 'lifera_change_log'
    )
  union all
  select t, 'не записана в реестр life_blocks'
    from candidates
    where not exists (select 1 from public.life_blocks b where b.table_name = candidates.t);
$$;

-- Эти функции — только для миграций, из приложения и API вызывать нельзя.
revoke all on function public.lifera_rebuild_timeline() from public, anon, authenticated;
revoke all on function public.lifera_register_block(text, text, text, text, text, text, text, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.lifera_check_blocks() from public, anon, authenticated;
revoke all on function public.lifera_log_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Регистрация существующих блоков (результат ленты не меняется)
-- ---------------------------------------------------------------------------

select public.lifera_register_block('media_entries', 'vaultera',
  p_kind_expr => 'type', p_title_expr => 'title', p_date_expr => 'watched_date',
  p_value_expr => 'rating', p_note_expr => 'note');

select public.lifera_register_block('travel_entries', 'vaultera',
  p_kind_expr => $e$'travel'$e$, p_title_expr => 'title', p_date_expr => 'travel_date',
  p_value_expr => 'rating', p_note_expr => 'note');

select public.lifera_register_block('activity_entries', 'vaultera',
  p_kind_expr => $e$'activity'$e$, p_title_expr => 'title', p_date_expr => 'activity_date',
  p_value_expr => 'rating', p_note_expr => 'note');

select public.lifera_register_block('thing_entries', 'vaultera',
  p_kind_expr => $e$'thing'$e$, p_title_expr => 'title', p_date_expr => 'item_date',
  p_value_expr => 'rating', p_note_expr => 'note');

select public.lifera_register_block('daily_habit_logs', 'doit',
  p_kind_expr => $e$'habit'$e$, p_title_expr => 'h.title', p_date_expr => 'l.log_date',
  p_note_expr => 'l.note', p_created_expr => 'l.completed_at',
  p_from_sql => 'public.daily_habit_logs l join public.daily_habits h on h.id = l.habit_id',
  p_id_expr => 'l.id', p_user_expr => 'l.user_id');

select public.lifera_register_block('creator_habit_logs', 'doit',
  p_kind_expr => $e$'creator_habit'$e$, p_title_expr => 'h.title', p_date_expr => 'l.week_start',
  p_value_expr => 'l.completed_count', p_note_expr => 'l.note', p_created_expr => 'l.created_at',
  p_from_sql => 'public.creator_habit_logs l join public.creator_habits h on h.id = l.habit_id',
  p_id_expr => 'l.id', p_user_expr => 'l.user_id');

select public.lifera_register_block('wealthera_movements', 'wealthera',
  p_kind_expr => 'm.type', p_title_expr => 'a.name', p_date_expr => 'm.occurred_at',
  p_value_expr => $e$case when m.type = 'withdrawal' then -m.amount else m.amount end$e$,
  p_note_expr => 'm.note', p_created_expr => 'm.created_at',
  p_from_sql => 'public.wealthera_movements m join public.wealthera_accounts a on a.id = m.account_id',
  p_id_expr => 'm.id', p_user_expr => 'm.user_id');

-- Только история изменений, в ленту не идут (это справочники, а не события).
select public.lifera_register_block('daily_habits', 'doit');
select public.lifera_register_block('creator_habits', 'doit');
select public.lifera_register_block('wealthera_accounts', 'wealthera');
select public.lifera_register_block('wealthera_holdings', 'wealthera');
