-- doit объединён в одну страницу (привычки на день); креатор-привычки убраны из UI,
-- поэтому дашборду больше не нужны week_start/creator-параметры — только история за N дней.
create or replace function public.doit_home_page_data(p_today date, p_history_from date)
returns json
language sql
security invoker
stable
as $$
  select json_build_object(
    'habits', coalesce((
      select json_agg(h order by h.sort_order, h.created_at)
      from public.daily_habits h
      where h.is_archived = false
    ), '[]'::json),
    'logs', coalesce((
      select json_agg(l)
      from public.daily_habit_logs l
      where l.log_date >= p_history_from and l.log_date <= p_today
    ), '[]'::json)
  );
$$;

revoke all on function public.doit_home_page_data(date, date) from public;
grant execute on function public.doit_home_page_data(date, date) to authenticated;
