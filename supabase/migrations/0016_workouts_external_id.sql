-- Идентификатор тренировки из внешнего источника (Apple Health).
-- Нужен, чтобы повторный импорт обновлял тренировку, а не создавал дубль.
-- Для тренировок, введённых вручную или ИИ, external_id пустой; в уникальности пустые значения
-- не считаются одинаковыми, поэтому они друг другу не мешают.

alter table public.workouts
  add column if not exists external_id text;

alter table public.workouts
  add constraint workouts_user_source_external_key unique (user_id, source, external_id);
