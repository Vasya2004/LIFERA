-- История изменений больше не раздувается синхронизацией Apple Здоровья.
-- Строки с source = 'apple_health' (показатели, тренировки) при любой синхронизации перезаписываются заново из Здоровья,
-- отменять их по одной не нужно. Из-за них история выросла до 8 тыс. строк (больше самих показателей).
-- Остальные записи (ввод вручную, ИИ) пишутся в историю как раньше и по-прежнему отменяются.

create or replace function public.lifera_log_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  affected jsonb := to_jsonb(coalesce(new, old));
begin
  if affected ->> 'source' = 'apple_health' then
    return coalesce(new, old);
  end if;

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

-- Чистим уже накопленную историю по данным из Apple Здоровья
delete from public.change_log
where coalesce(new_data ->> 'source', old_data ->> 'source') = 'apple_health';
