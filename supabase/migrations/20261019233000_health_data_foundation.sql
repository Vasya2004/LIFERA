-- Health data foundation for detailed sleep, wellbeing and HealthKit sessions.
-- These tables intentionally stay out of change_log: health data must not be
-- duplicated in generic audit snapshots. Every table is private through RLS.

create table if not exists public.health_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  birth_date date,
  biological_sex text check (biological_sex is null or biological_sex in ('female', 'male', 'intersex', 'unspecified')),
  time_zone text,
  sleep_target_minutes smallint check (sleep_target_minutes is null or sleep_target_minutes between 240 and 720),
  calorie_target numeric check (calorie_target is null or calorie_target between 500 and 10000),
  protein_target_g numeric check (protein_target_g is null or protein_target_g between 0 and 1000),
  fat_target_g numeric check (fat_target_g is null or fat_target_g between 0 and 1000),
  carbs_target_g numeric check (carbs_target_g is null or carbs_target_g between 0 and 2000),
  health_age_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (birth_date is null or birth_date <= current_date)
);

create table if not exists public.sleep_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sleep_day date not null,
  started_at timestamptz,
  ended_at timestamptz,
  total_minutes numeric check (total_minutes is null or total_minutes between 1 and 1440),
  in_bed_minutes numeric check (in_bed_minutes is null or in_bed_minutes between 0 and 1440),
  core_minutes numeric check (core_minutes is null or core_minutes between 0 and 1440),
  deep_minutes numeric check (deep_minutes is null or deep_minutes between 0 and 1440),
  rem_minutes numeric check (rem_minutes is null or rem_minutes between 0 and 1440),
  awake_minutes numeric check (awake_minutes is null or awake_minutes between 0 and 1440),
  is_nap boolean not null default false,
  source text not null default 'app' check (source in ('app', 'ai', 'apple_health', 'import')),
  external_id text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (started_at is null or ended_at is null or ended_at > started_at),
  unique (user_id, source, external_id)
);

create table if not exists public.wellbeing_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default current_date,
  mood smallint check (mood is null or mood between 1 and 5),
  stress smallint check (stress is null or stress between 1 and 5),
  energy smallint check (energy is null or energy between 1 and 5),
  note text,
  source text not null default 'app' check (source in ('app', 'ai', 'apple_health', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day, source),
  check (mood is not null or stress is not null or energy is not null or nullif(btrim(note), '') is not null)
);

create table if not exists public.mindfulness_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_day date not null default current_date,
  started_at timestamptz,
  practice_type text not null default 'mindfulness'
    check (practice_type ~ '^[a-z][a-z0-9_]{0,47}$'),
  duration_min numeric not null check (duration_min > 0 and duration_min <= 1440),
  source text not null default 'app' check (source in ('app', 'ai', 'apple_health', 'import')),
  external_id text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, external_id)
);

alter table public.workouts add column if not exists started_at timestamptz;
alter table public.workouts add column if not exists ended_at timestamptz;
alter table public.workouts add column if not exists hr_zone_minutes jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.workouts'::regclass
      and conname = 'workouts_time_range_check'
  ) then
    alter table public.workouts
      add constraint workouts_time_range_check
      check (started_at is null or ended_at is null or ended_at > started_at);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.workouts'::regclass
      and conname = 'workouts_hr_zone_minutes_check'
  ) then
    alter table public.workouts
      add constraint workouts_hr_zone_minutes_check
      check (hr_zone_minutes is null or jsonb_typeof(hr_zone_minutes) = 'object');
  end if;
end;
$$;

create index if not exists sleep_sessions_user_day_idx
  on public.sleep_sessions (user_id, sleep_day desc);
create index if not exists wellbeing_entries_user_day_idx
  on public.wellbeing_entries (user_id, day desc);
create index if not exists mindfulness_sessions_user_day_idx
  on public.mindfulness_sessions (user_id, session_day desc);
create index if not exists workouts_user_started_at_idx
  on public.workouts (user_id, started_at desc)
  where started_at is not null;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'health_profiles',
    'sleep_sessions',
    'wellbeing_entries',
    'mindfulness_sessions'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', table_name);

    execute format('drop policy if exists %I on public.%I', table_name || '_select_own', table_name);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      table_name || '_select_own', table_name
    );
    execute format('drop policy if exists %I on public.%I', table_name || '_insert_own', table_name);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      table_name || '_insert_own', table_name
    );
    execute format('drop policy if exists %I on public.%I', table_name || '_update_own', table_name);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      table_name || '_update_own', table_name
    );
    execute format('drop policy if exists %I on public.%I', table_name || '_delete_own', table_name);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      table_name || '_delete_own', table_name
    );

    execute format('drop trigger if exists %I on public.%I', table_name || '_set_updated_at', table_name);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      table_name || '_set_updated_at', table_name
    );
  end loop;
end;
$$;

comment on table public.health_profiles is
  'Private, optional health settings and explicit consent for wellness age calculations. Not copied to change_log.';
comment on table public.sleep_sessions is
  'Private sleep sessions, including HealthKit stages and naps. Not copied to change_log.';
comment on table public.wellbeing_entries is
  'Private daily mood, stress and energy check-ins. Not copied to change_log.';
comment on table public.mindfulness_sessions is
  'Private mindfulness and breathing sessions. Not copied to change_log.';
comment on column public.workouts.hr_zone_minutes is
  'Minutes in heart-rate zones as an object with zone1..zone5 numeric values.';
