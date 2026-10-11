-- Блок «Здоровье»: показатели по дням, питание, тренировки.
-- Источник данных: ввод вручную, ИИ или (позже) Apple Health.
--
-- health_metrics: одна строка = один показатель за один день (формат «длинной таблицы»).
-- Новый показатель добавляется без миграции, синхронизация с часами позже просто дописывает строки сюда.
-- Принятые имена показателей (единицы в скобках):
--   sleep_hours (ч), sleep_deep_hours (ч), sleep_rem_hours (ч), resting_hr (уд/мин), hrv (мс),
--   steps (шт), active_kcal (ккал), weight (кг), body_fat (%), water_ml (мл), caffeine_mg (мг),
--   bio_age (лет).

-- ---------------------------------------------------------------------------
-- Показатели по дням
-- ---------------------------------------------------------------------------

create table if not exists public.health_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  metric text not null check (metric ~ '^[a-z][a-z0-9_]{0,47}$'),
  value numeric not null,
  unit text,
  source text not null default 'app' check (source in ('app', 'ai', 'apple_health', 'import')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- один и тот же показатель за день от одного источника хранится один раз
  unique (user_id, day, metric, source)
);

create index if not exists health_metrics_user_metric_day_idx
  on public.health_metrics (user_id, metric, day desc);

-- ---------------------------------------------------------------------------
-- Питание
-- ---------------------------------------------------------------------------

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null default current_date,
  meal_type text check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  description text not null check (length(btrim(description)) > 0),
  kcal numeric check (kcal is null or kcal >= 0),
  protein_g numeric check (protein_g is null or protein_g >= 0),
  fat_g numeric check (fat_g is null or fat_g >= 0),
  carbs_g numeric check (carbs_g is null or carbs_g >= 0),
  photo_url text,
  source text not null default 'app' check (source in ('app', 'ai', 'apple_health', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meals_user_day_idx on public.meals (user_id, eaten_on desc);

-- ---------------------------------------------------------------------------
-- Тренировки
-- ---------------------------------------------------------------------------

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  performed_on date not null default current_date,
  kind text not null check (kind ~ '^[a-z][a-z0-9_]{0,31}$'),   -- run, walk, strength, cycling, swim, other
  title text,
  duration_min numeric check (duration_min is null or duration_min > 0),
  distance_km numeric check (distance_km is null or distance_km >= 0),
  kcal numeric check (kcal is null or kcal >= 0),
  avg_hr numeric check (avg_hr is null or avg_hr > 0),
  max_hr numeric check (max_hr is null or max_hr > 0),
  rpe smallint check (rpe is null or rpe between 1 and 10),       -- субъективная тяжесть 1-10
  note text,
  source text not null default 'app' check (source in ('app', 'ai', 'apple_health', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workouts_user_day_idx on public.workouts (user_id, performed_on desc);

-- ---------------------------------------------------------------------------
-- updated_at, RLS (каждый видит только своё)
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['health_metrics', 'meals', 'workouts']
  loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t
    );
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select using ((select auth.uid()) = user_id)',
      t || '_select_own', t
    );
    execute format(
      'create policy %I on public.%I for insert with check ((select auth.uid()) = user_id)',
      t || '_insert_own', t
    );
    execute format(
      'create policy %I on public.%I for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_update_own', t
    );
    execute format(
      'create policy %I on public.%I for delete using ((select auth.uid()) = user_id)',
      t || '_delete_own', t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Подключение к истории изменений и ленте по шаблону из 0010
-- ---------------------------------------------------------------------------

-- Показатели по дням — только история (в ленту по строке на показатель не нужны, их будет много).
select public.lifera_register_block('health_metrics', 'health');

select public.lifera_register_block('meals', 'health',
  p_kind_expr => $e$coalesce(meal_type, 'meal')$e$,
  p_title_expr => 'description',
  p_date_expr => 'eaten_on',
  p_value_expr => 'kcal');

select public.lifera_register_block('workouts', 'health',
  p_kind_expr => 'kind',
  p_title_expr => 'coalesce(title, kind)',
  p_date_expr => 'performed_on',
  p_value_expr => 'duration_min',
  p_note_expr => 'note');
