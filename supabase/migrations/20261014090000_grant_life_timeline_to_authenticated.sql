-- Возвращает вошедшим пользователям право читать общую ленту life_timeline
-- и сохраняет это право после каждой пересборки представления.
--
-- Миграция 20261012054912_harden_rls_and_data_api_grants отозвала все права у anon и authenticated
-- и заново выдала их только таблицам (relkind 'r' и 'p'). Лента life_timeline это представление (view),
-- поэтому осталась без прав: запросы из приложения и из моста (инструменты timeline и find_entries,
-- быстрый поиск ⌘K) получают 403.
--
-- Лента создана с security_invoker = true: права и RLS базовых таблиц проверяются от имени вошедшего
-- пользователя, поэтому чужие строки по-прежнему не видны. Анонимным посетителям доступ не выдаётся.
--
-- Функция из 0010 удаляла view и создавала его заново, теряя GRANT. Здесь она
-- переопределяется: права выдаются атомарно в той же транзакции, что и пересборка.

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
  revoke all on table public.life_timeline from public, anon;
  grant select on table public.life_timeline to authenticated;
end;
$$;

revoke all on function public.lifera_rebuild_timeline() from public, anon, authenticated;

grant select on table public.life_timeline to authenticated;

do $$
begin
  if not has_table_privilege('authenticated', 'public.life_timeline', 'select') then
    raise exception 'У authenticated нет права SELECT на public.life_timeline';
  end if;
  if has_table_privilege('anon', 'public.life_timeline', 'select') then
    raise exception 'У anon не должно быть права SELECT на public.life_timeline';
  end if;
end;
$$;
