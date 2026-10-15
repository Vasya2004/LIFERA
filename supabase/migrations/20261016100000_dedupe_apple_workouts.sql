-- Чистит дубли тренировок из Apple Здоровья: одна и та же тренировка пришла из двух источников с разными номерами.
-- Дублем считается строка с тем же днём, видом и длительностью (до минуты) у того же пользователя; остаётся самая ранняя.
-- Новые дубли не появятся: при записи приложение сверяет тренировки с уже сохранёнными.
with ranked as (
  select id,
         row_number() over (
           partition by user_id, source, performed_on, kind, round(duration_min)
           order by created_at, id
         ) as n
  from public.workouts
  where source = 'apple_health'
)
delete from public.workouts w
using ranked r
where w.id = r.id and r.n > 1;
