-- Исправление 0014: под правами обычного пользователя функция отмены не видела реестр life_blocks
-- (он закрыт от API намеренно), поэтому отказывала для любой таблицы.
-- Решение: проверку «таблица зарегистрирована» делает маленькая функция с правами владельца,
-- которая отвечает только да/нет и ничего не раскрывает. Реестр остаётся закрытым.

create or replace function public.lifera_is_registered_block(p_table text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.life_blocks where table_name = p_table);
$$;

revoke all on function public.lifera_is_registered_block(text) from public, anon;
grant execute on function public.lifera_is_registered_block(text) to authenticated;

create or replace function public.lifera_undo_change(p_change_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  c public.change_log%rowtype;
  set_cols text;
  sel_cols text;
  affected integer;
begin
  select * into c from public.change_log where id = p_change_id;
  if not found then
    raise exception 'Изменение % не найдено', p_change_id;
  end if;

  if not public.lifera_is_registered_block(c.table_name) then
    raise exception 'Для таблицы % отмена не поддерживается', c.table_name;
  end if;

  if c.action = 'insert' then
    execute format('delete from public.%I where id = $1', c.table_name) using c.row_id;
    get diagnostics affected = row_count;

  elsif c.action = 'delete' then
    execute format(
      'insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)',
      c.table_name, c.table_name
    ) using c.old_data;
    get diagnostics affected = row_count;

  elsif c.action = 'update' then
    select string_agg(format('%I', column_name), ', ' order by ordinal_position),
           string_agg(format('r.%I', column_name), ', ' order by ordinal_position)
      into set_cols, sel_cols
      from information_schema.columns
     where table_schema = 'public'
       and table_name = c.table_name
       and column_name not in ('id', 'user_id')
       and c.old_data ? column_name;

    if set_cols is null then
      raise exception 'В изменении нет данных для возврата';
    end if;

    execute format(
      'update public.%I t set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1) r) where t.id = $2',
      c.table_name, set_cols, sel_cols, c.table_name
    ) using c.old_data, c.row_id;
    get diagnostics affected = row_count;
  end if;

  if affected = 0 then
    raise exception 'Не удалось отменить: строка уже изменена или удалена';
  end if;

  return jsonb_build_object(
    'change_id', c.id,
    'table', c.table_name,
    'action_undone', c.action,
    'row_id', c.row_id
  );
end;
$$;

revoke all on function public.lifera_undo_change(bigint) from public, anon;
grant execute on function public.lifera_undo_change(bigint) to authenticated;
