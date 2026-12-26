-- Ежедневный дневник использует существующую универсальную таблицу events.
-- UI пишет строки с kind = 'daily'; остальные типы событий не затрагиваются.

-- Одна дневниковая запись на пользователя и день. Частичный индекс оставляет возможность
-- хранить сколько угодно других событий (сон, замеры, быстрые заметки) за ту же дату.
create unique index if not exists events_one_daily_entry_per_day_idx
  on public.events (user_id, occurred_on)
  where kind = 'daily';

-- Ограничения относятся только к новому типу записи и повторяют пределы формы.
alter table public.events
  add constraint events_daily_entry_content_check
  check (
    kind <> 'daily'
    or (
      body is not null
      and length(btrim(body)) between 1 and 50000
      and (title is null or length(title) <= 120)
      and (value is null or value between 1 and 5)
    )
  );

-- Защищённый Data API: RLS на events уже включён в 0011, но право задаём явно,
-- чтобы миграция не зависела от глобальных default privileges Supabase.
revoke all on table public.events from anon;
grant select, insert, update, delete on table public.events to authenticated;

-- У существующих пользователей новая чувствительная секция должна стать закрытой для ИИ
-- до явного согласия, даже если настройка была сохранена раньше появления дневника.
update public.user_settings
set value = '["journal"]'::jsonb || value
where key = 'ai.hidden_modules'
  and jsonb_typeof(value) = 'array'
  and not (value ? 'journal');

do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.events'::regclass) then
    raise exception 'RLS должен быть включён для public.events';
  end if;
  if has_table_privilege('anon', 'public.events', 'select')
    or has_table_privilege('anon', 'public.events', 'insert')
    or has_table_privilege('anon', 'public.events', 'update')
    or has_table_privilege('anon', 'public.events', 'delete') then
    raise exception 'anon не должен иметь доступ к public.events';
  end if;
end;
$$;
