-- Минимальные права Data API и явная область действия RLS-политик.
-- Анонимным посетителям данные LIFERA не нужны: публичные страницы не читают БД.

revoke all privileges on all tables in schema public from anon, authenticated;
revoke all privileges on all sequences in schema public from anon, authenticated;

do $$
declare
  table_record record;
  policy_record record;
begin
  -- Пользовательские таблицы доступны только вошедшим пользователям. RLS ниже
  -- по-прежнему ограничивает каждую строку её владельцем.
  for table_record in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relname not in ('change_log', 'life_blocks')
  loop
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated',
      table_record.relname
    );
  end loop;

  -- История изменений формируется триггерами, а реестр блоков закрыт от Data API.
  grant select on table public.change_log to authenticated;
  grant usage, select on all sequences in schema public to authenticated;

  -- Политики со старой ролью PUBLIC ограничиваем вошедшими пользователями.
  for policy_record in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname in ('public', 'storage')
      and roles = array['public']::name[]
  loop
    execute format(
      'alter policy %I on %I.%I to authenticated',
      policy_record.policyname,
      policy_record.schemaname,
      policy_record.tablename
    );
  end loop;
end;
$$;

-- Явный WITH CHECK не позволяет сменить владельца строки или путь объекта.
alter policy "profiles are editable by owner"
  on public.profiles
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

alter policy "media_storage_update_own"
  on storage.objects
  using (
    bucket_id = 'media'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'media'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- Остановить миграцию, если новая таблица осталась без RLS или аноним сохранил
-- прямой доступ к пользовательским данным.
do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  ) then
    raise exception 'Все таблицы public должны иметь включённый RLS';
  end if;

  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and (
        has_table_privilege('anon', c.oid, 'select')
        or has_table_privilege('anon', c.oid, 'insert')
        or has_table_privilege('anon', c.oid, 'update')
        or has_table_privilege('anon', c.oid, 'delete')
      )
  ) then
    raise exception 'Роль anon не должна иметь прав на таблицы public';
  end if;
end;
$$;
