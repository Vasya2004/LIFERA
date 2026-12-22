-- Run against an isolated, fully migrated database (psql -v ON_ERROR_STOP=1).
-- Every fixture and mutation is rolled back.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'stabilization-a@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'stabilization-b@example.test');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select set_config('request.headers', '{"x-lifera-actor":"ai"}', true);

do $$
declare
  goal uuid;
  area uuid;
  item uuid;
  field uuid;
  first_change bigint;
  last_change bigint;
  child uuid;
  error_message text;
begin
  -- The areas feature and its custom fields remain writable under RLS.
  insert into public.life_areas (user_id, name) values (auth.uid(), 'Test area') returning id into area;
  insert into public.items (life_area_id, title) values (area, 'Test item') returning id into item;
  insert into public.custom_fields (life_area_id, name, type) values (area, 'Test field', 'text') returning id into field;
  insert into public.item_field_values (item_id, field_id, value) values (item, field, '"value"');
  assert (select count(*) from public.item_field_values where item_id = item) = 1;

  insert into public.goals (title, source) values ('original', 'ai') returning id into goal;
  select max(id) into first_change from public.change_log where row_id = goal;
  update public.goals set title = 'AI edit' where id = goal;
  select max(id) into last_change from public.change_log where row_id = goal;

  -- An old change cannot overwrite a later edit.
  begin
    perform public.lifera_undo_change(first_change);
    raise exception 'Unexpected successful undo';
  exception when others then
    get stacked diagnostics error_message = message_text;
    assert error_message like 'Не удалось отменить:%после%изменена%';
  end;
  assert (select title from public.goals where id = goal) = 'AI edit';

  perform public.lifera_undo_change(last_change);
  assert (select title from public.goals where id = goal) = 'original';

  -- Repeating a previously processed undo fails.
  begin
    perform public.lifera_undo_change(last_change);
    raise exception 'Unexpected successful repeated undo';
  exception when others then
    assert sqlerrm like 'Не удалось отменить:%';
  end;

  -- A later user edit also prevents undo of an AI edit.
  update public.goals set title = 'second AI edit' where id = goal;
  select max(id) into last_change from public.change_log where row_id = goal;
  perform set_config('request.headers', '{}', true);
  update public.goals set title = 'user edit' where id = goal;
  begin
    perform public.lifera_undo_change(last_change);
    raise exception 'Unexpected successful undo after user edit';
  exception when others then
    assert sqlerrm like 'Не удалось отменить:%после%изменена%';
  end;
  assert (select title from public.goals where id = goal) = 'user edit';

  -- A related step must survive attempts to undo the creation of a goal.
  insert into public.goals (title) values ('parent') returning id into goal;
  select max(id) into first_change from public.change_log where row_id = goal;
  insert into public.goal_steps (goal_id, title) values (goal, 'child') returning id into child;
  begin
    perform public.lifera_undo_change(first_change);
    raise exception 'Unexpected cascading undo';
  exception when others then
    assert sqlerrm like 'Не удалось отменить:%связанные данные%';
  end;
  assert exists (select 1 from public.goal_steps where id = child);

  -- A valid insert undo and delete undo remain possible.
  insert into public.goals (title) values ('temporary') returning id into goal;
  select max(id) into first_change from public.change_log where row_id = goal;
  perform public.lifera_undo_change(first_change);
  assert not exists (select 1 from public.goals where id = goal);
  select max(id) into last_change from public.change_log where row_id = goal;
  perform public.lifera_undo_change(last_change);
  assert (select title from public.goals where id = goal) = 'temporary';

  -- Another authenticated user cannot read or undo the first user's record.
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
  assert not exists (select 1 from public.items where id = item);
  assert not exists (select 1 from public.goals where id = goal);
  begin
    perform public.lifera_undo_change(last_change);
    raise exception 'Unexpected cross-user undo';
  exception when others then
    assert sqlerrm like 'Изменение % не найдено';
  end;
end;
$$;

rollback;
