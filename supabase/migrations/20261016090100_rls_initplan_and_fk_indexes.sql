-- Скорость базы при росте данных.
-- 1) В политиках защиты строк вызов auth.uid() заменяется на (select auth.uid()): он считается один раз за запрос,
--    а не для каждой строки. Условия те же, доступ не меняется.
-- 2) Индексы на внешние ключи, у которых их не было (советник Supabase: unindexed_foreign_keys).

do $$
declare
  r record;
  using_sql text;
  check_sql text;
  stmt text;
begin
  for r in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        (coalesce(qual, '') ~* 'auth\.uid\(\)' and coalesce(qual, '') !~* 'select auth\.uid')
        or (coalesce(with_check, '') ~* 'auth\.uid\(\)' and coalesce(with_check, '') !~* 'select auth\.uid')
      )
  loop
    using_sql := replace(r.qual, 'auth.uid()', '(select auth.uid())');
    check_sql := replace(r.with_check, 'auth.uid()', '(select auth.uid())');
    stmt := format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    if using_sql is not null then
      stmt := stmt || format(' using (%s)', using_sql);
    end if;
    if check_sql is not null then
      stmt := stmt || format(' with check (%s)', check_sql);
    end if;
    execute stmt;
  end loop;
end;
$$;

create index if not exists achievements_goal_user_idx on public.achievements (goal_id, user_id);
create index if not exists archive_items_skill_user_idx on public.archive_items (skill_id, user_id);
create index if not exists archive_items_source_item_user_idx on public.archive_items (source_item_id, user_id);
create index if not exists daily_habit_logs_user_idx on public.daily_habit_logs (user_id);
create index if not exists goal_steps_user_idx on public.goal_steps (user_id);
create index if not exists goal_steps_goal_user_idx on public.goal_steps (goal_id, user_id);
create index if not exists goals_skill_user_idx on public.goals (skill_id, user_id);
create index if not exists life_areas_user_idx on public.life_areas (user_id);
create index if not exists skill_sessions_skill_user_idx on public.skill_sessions (skill_id, user_id);
create index if not exists skill_sessions_source_item_user_idx on public.skill_sessions (source_item_id, user_id);
create index if not exists wealthera_holdings_account_idx on public.wealthera_holdings (account_id);
create index if not exists wealthera_movements_account_idx on public.wealthera_movements (account_id);
