-- A dedicated write-only credential for Apple Health data exported by Syntropy.
-- User IDs and the source of imported records are derived in the database.
create table public.syntropy_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash bytea not null unique,
  time_zone text not null,
  created_at timestamptz not null default now(),
  last_sync_at timestamptz,
  last_metrics integer not null default 0,
  last_workouts integer not null default 0
);

alter table public.syntropy_connections enable row level security;
revoke all on table public.syntropy_connections from public, anon, authenticated;

create function public.lifera_create_syntropy_connection(p_time_zone text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  token text := 'lifera_syntropy_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not exists (select 1 from pg_timezone_names where name = p_time_zone) then
    raise exception 'Invalid time zone' using errcode = '22023';
  end if;
  insert into public.syntropy_connections (user_id, token_hash, time_zone)
  values (owner_id, sha256(convert_to(token, 'UTF8')), p_time_zone)
  on conflict (user_id) do update set
    token_hash = excluded.token_hash, time_zone = excluded.time_zone, created_at = now(),
    last_sync_at = null, last_metrics = 0, last_workouts = 0;
  return token;
end;
$$;

create function public.lifera_syntropy_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object('connected', true, 'time_zone', time_zone,
      'last_sync_at', last_sync_at, 'metrics', last_metrics, 'workouts', last_workouts)
      from public.syntropy_connections where user_id = auth.uid()),
    '{"connected":false}'::jsonb
  );
$$;

create function public.lifera_revoke_syntropy_connection()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.syntropy_connections where user_id = auth.uid();
$$;

-- Only the timezone is exposed to a valid exporter token. The webhook needs
-- it to interpret timestamps and validate dates before constructing day totals.
create function public.lifera_syntropy_context(p_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select time_zone from public.syntropy_connections
  where length(p_token) = 80 and token_hash = sha256(convert_to(p_token, 'UTF8'));
$$;

create function public.lifera_ingest_syntropy(p_token text, p_metrics jsonb, p_workouts jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '15s'
as $$
declare
  connection public.syntropy_connections%rowtype;
  metric_count integer;
  workout_count integer;
  workout record;
  matched_id text;
begin
  -- Serialize the imports and credential rotation for this owner.
  select * into connection from public.syntropy_connections
  where length(p_token) = 80 and token_hash = sha256(convert_to(p_token, 'UTF8'))
  for update;
  if not found then
    raise exception 'Invalid sync credential' using errcode = '28000';
  end if;

  if jsonb_typeof(p_metrics) is distinct from 'array' or jsonb_typeof(p_workouts) is distinct from 'array' then
    raise exception 'Invalid sync batch' using errcode = '22023';
  end if;
  if jsonb_array_length(p_metrics) > 30000 or jsonb_array_length(p_workouts) > 2000 then
    raise exception 'Sync batch too large' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_metrics) as m(day date, metric text, value numeric, unit text)
    where m.day is null or m.day < date '1900-01-01' or m.day > current_date + 1
      or m.metric is null or m.metric not in (
        'steps', 'distance_km', 'cycling_km', 'flights', 'active_kcal', 'basal_kcal', 'exercise_min',
        'stand_min', 'stand_hours', 'daylight_min', 'mindful_min', 'physical_effort', 'running_speed',
        'running_power', 'running_stride_length', 'running_vertical_oscillation', 'running_ground_contact_time',
        'resting_hr', 'hr_avg', 'hr_min', 'hr_max',
        'walking_hr', 'hrv', 'hr_recovery', 'vo2max', 'sleep_hours', 'sleep_deep_hours',
        'sleep_rem_hours', 'sleep_core_hours', 'sleep_awake_hours', 'sleep_in_bed_hours', 'wrist_temp',
        'sleep_breathing_disturbances', 'weight', 'body_fat', 'lean_mass', 'bmi', 'height', 'waist_circumference',
        'spo2', 'resp_rate', 'body_temp',
        'bp_sys', 'bp_dia', 'glucose', 'walking_speed', 'step_length', 'walking_asymmetry',
        'double_support', 'walking_steadiness', 'six_min_walk', 'stair_speed_up', 'stair_speed_down', 'dietary_kcal', 'protein_g',
        'fat_g', 'carbs_g', 'water_ml', 'caffeine_mg', 'headphone_db', 'environment_db'
      )
      or m.value is null or not (abs(m.value) < 1000000000)
      or length(m.unit) > 32
  ) then
    raise exception 'Invalid health metric' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_workouts) as w(
      external_id text, performed_on date, kind text, title text, duration_min numeric,
      distance_km numeric, kcal numeric, avg_hr numeric, max_hr numeric,
      started_at timestamptz, ended_at timestamptz, legacy_external_id text
    )
    where w.external_id is null or length(w.external_id) not between 1 and 200
      or w.performed_on is null or w.performed_on < date '1900-01-01' or w.performed_on > current_date + 1
      or w.kind is null or w.kind !~ '^[a-z][a-z0-9_]{0,31}$'
      or length(w.title) > 120 or length(w.legacy_external_id) > 200
      or w.duration_min is null or not (w.duration_min > 0 and w.duration_min <= 1440)
      or w.distance_km < 0 or w.distance_km > 10000 or w.kcal < 0 or w.kcal > 100000
      or w.avg_hr <= 0 or w.avg_hr > 300 or w.max_hr <= 0 or w.max_hr > 300
      or w.started_at is null or w.ended_at is null or w.ended_at <= w.started_at
  ) then
    raise exception 'Invalid workout' using errcode = '22023';
  end if;

  insert into public.health_metrics (user_id, day, metric, value, unit, source)
  select connection.user_id, m.day, m.metric, m.value, m.unit, 'apple_health'
  from jsonb_to_recordset(p_metrics) as m(day date, metric text, value numeric, unit text)
  on conflict (user_id, day, metric, source) do update
  set value = excluded.value, unit = excluded.unit
  where (health_metrics.value, health_metrics.unit) is distinct from (excluded.value, excluded.unit);
  metric_count := jsonb_array_length(p_metrics);

  for workout in
    select * from jsonb_to_recordset(p_workouts) as w(
      external_id text, performed_on date, kind text, title text, duration_min numeric,
      distance_km numeric, kcal numeric, avg_hr numeric, max_hr numeric,
      started_at timestamptz, ended_at timestamptz, legacy_external_id text
    )
  loop
    -- Match a previous native or XML import by stable identifier or exact
    -- timestamp. Two different workouts on the same day are kept separate.
    select w.external_id into matched_id
    from public.workouts w
    where w.user_id = connection.user_id and w.source = 'apple_health'
      and (
        w.external_id = workout.external_id or w.external_id = workout.legacy_external_id
        or (w.started_at = workout.started_at and w.kind = workout.kind)
      )
    order by (w.external_id = workout.external_id) desc, w.created_at, w.id
    limit 1;

    insert into public.workouts (user_id, source, external_id, performed_on, kind, title,
      duration_min, distance_km, kcal, avg_hr, max_hr, started_at, ended_at)
    values (connection.user_id, 'apple_health', coalesce(matched_id, workout.external_id),
      workout.performed_on, workout.kind, workout.title, workout.duration_min, workout.distance_km,
      workout.kcal, workout.avg_hr, workout.max_hr, workout.started_at, workout.ended_at)
    on conflict (user_id, source, external_id) do update set
      performed_on = excluded.performed_on, kind = excluded.kind,
      title = coalesce(workouts.title, excluded.title), duration_min = excluded.duration_min,
      distance_km = coalesce(excluded.distance_km, workouts.distance_km),
      kcal = coalesce(excluded.kcal, workouts.kcal), avg_hr = coalesce(excluded.avg_hr, workouts.avg_hr),
      max_hr = coalesce(excluded.max_hr, workouts.max_hr),
      started_at = excluded.started_at, ended_at = excluded.ended_at
    where (workouts.performed_on, workouts.kind, workouts.title, workouts.duration_min,
      workouts.distance_km, workouts.kcal, workouts.avg_hr, workouts.max_hr, workouts.started_at, workouts.ended_at)
      is distinct from (excluded.performed_on, excluded.kind, coalesce(workouts.title, excluded.title), excluded.duration_min,
      coalesce(excluded.distance_km, workouts.distance_km), coalesce(excluded.kcal, workouts.kcal),
      coalesce(excluded.avg_hr, workouts.avg_hr), coalesce(excluded.max_hr, workouts.max_hr),
      excluded.started_at, excluded.ended_at);
  end loop;
  workout_count := jsonb_array_length(p_workouts);

  update public.syntropy_connections
  set last_sync_at = now(), last_metrics = metric_count, last_workouts = workout_count
  where user_id = connection.user_id;
  return jsonb_build_object('metrics', metric_count, 'workouts', workout_count);
end;
$$;

revoke all on function public.lifera_create_syntropy_connection(text) from public, anon, authenticated;
revoke all on function public.lifera_syntropy_status() from public, anon, authenticated;
revoke all on function public.lifera_revoke_syntropy_connection() from public, anon, authenticated;
revoke all on function public.lifera_syntropy_context(text) from public, anon, authenticated;
revoke all on function public.lifera_ingest_syntropy(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.lifera_create_syntropy_connection(text),
  public.lifera_syntropy_status(), public.lifera_revoke_syntropy_connection() to authenticated;
grant execute on function public.lifera_syntropy_context(text),
  public.lifera_ingest_syntropy(text, jsonb, jsonb) to anon, authenticated;
