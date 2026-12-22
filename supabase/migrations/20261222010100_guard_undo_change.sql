-- Reject stale or repeated undo requests. All checks execute in the same
-- transaction as the mutation, using the caller's RLS permissions.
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
  current_row jsonb;
  snapshot jsonb;
  dependent record;
  has_dependents boolean;
begin
  select * into c from public.change_log where id = p_change_id;
  if not found then
    raise exception 'Изменение % не найдено', p_change_id;
  end if;

  if not public.lifera_is_registered_block(c.table_name) then
    raise exception 'Для таблицы % отмена не поддерживается', c.table_name;
  end if;

  -- Serialize an undo with writes to the target table, including an insert
  -- that could recreate a previously deleted row. The subsequent statements
  -- see committed changes made while this lock was being acquired.
  execute format('lock table public.%I in share row exclusive mode', c.table_name);

  if exists (
    select 1 from public.change_log later
    where later.user_id = c.user_id
      and later.table_name = c.table_name and later.row_id = c.row_id
      and later.id > c.id
  ) then
    raise exception 'Не удалось отменить: после этого действия запись уже изменена';
  end if;

  -- Row lock also prevents a new foreign-key reference while undoing an insert.
  execute format('select to_jsonb(t) from public.%I t where id = $1 for update', c.table_name)
    into current_row using c.row_id;

  if c.action = 'delete' then
    if current_row is not null then
      raise exception 'Не удалось отменить: удалённая запись уже восстановлена';
    end if;
  else
    -- Compare exactly the recorded columns. New schema columns may have been
    -- added since the log entry; every subsequent logged edit is checked above.
    select jsonb_object_agg(key, current_row -> key) into snapshot
    from jsonb_object_keys(c.new_data) as keys(key);

    if current_row is null or c.new_data is null or snapshot is distinct from c.new_data then
      raise exception 'Не удалось отменить: текущее состояние записи отличается от сохранённого';
    end if;
  end if;

  if c.action = 'insert' then
    -- Undoing the creation of a parent must not delete or detach records that
    -- were created afterwards (goal steps, linked skills and other dependents).
    for dependent in
      select fk.conrelid::regclass as relation,
             string_agg(format('child.%I = parent.%I', child.attname, parent.attname), ' and ') as join_sql
      from pg_constraint fk
      cross join lateral unnest(fk.conkey, fk.confkey) as cols(child_num, parent_num)
      join pg_attribute child on child.attrelid = fk.conrelid and child.attnum = cols.child_num
      join pg_attribute parent on parent.attrelid = fk.confrelid and parent.attnum = cols.parent_num
      where fk.contype = 'f' and fk.confrelid = to_regclass('public.' || quote_ident(c.table_name))
        and fk.confdeltype in ('c', 'n', 'd')
      group by fk.oid, fk.conrelid
    loop
      execute format(
        'select exists (select 1 from %s child join public.%I parent on %s where parent.id = $1)',
        dependent.relation, c.table_name, dependent.join_sql
      ) into has_dependents using c.row_id;
      if has_dependents then
        raise exception 'Не удалось отменить: у записи есть связанные данные';
      end if;
    end loop;

    execute format('delete from public.%I where id = $1', c.table_name) using c.row_id;
    get diagnostics affected = row_count;

  elsif c.action = 'delete' then
    select string_agg(format('%I', column_name), ', ' order by ordinal_position),
           string_agg(format('r.%I', column_name), ', ' order by ordinal_position)
      into set_cols, sel_cols
      from information_schema.columns
      where table_schema = 'public' and table_name = c.table_name
        and c.old_data ? column_name;
    execute format(
      'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) r',
      c.table_name, set_cols, sel_cols, c.table_name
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
