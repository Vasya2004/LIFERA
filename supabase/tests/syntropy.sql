-- Run against an isolated fully migrated database. All fixtures roll back.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000011', 'syntropy-a@example.test'),
  ('00000000-0000-4000-8000-000000000012', 'syntropy-b@example.test');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
do $$
declare
  token text;
begin
  token := public.lifera_create_syntropy_connection('Europe/Kyiv');
  assert token ~ '^lifera_syntropy_[0-9a-f]{64}$';
  perform set_config('lifera.test_token', token, true);
  assert (public.lifera_syntropy_status()->>'connected')::boolean;
  assert not has_table_privilege('authenticated', 'public.syntropy_connections', 'select');
  insert into public.health_metrics (day, metric, value, unit, source)
    values ('2026-10-10', 'steps', 123, 'шт', 'app');
end;
$$;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare
  token text := current_setting('lifera.test_token');
  metrics jsonb := '[{"day":"2026-10-10","metric":"steps","value":7500,"unit":"шт"}]';
  workouts jsonb := '[{"external_id":"a","performed_on":"2026-10-10","kind":"run","duration_min":30,"started_at":"2026-10-10T07:00:00Z","ended_at":"2026-10-10T07:30:00Z"},
    {"external_id":"b","performed_on":"2026-10-10","kind":"run","duration_min":30,"started_at":"2026-10-10T17:00:00Z","ended_at":"2026-10-10T17:30:00Z"}]';
begin
  assert public.lifera_syntropy_context(token) = 'Europe/Kyiv';
  assert public.lifera_syntropy_context('invalid') is null;
  begin
    perform public.lifera_ingest_syntropy('invalid', metrics, workouts);
    raise exception 'Unexpected successful anonymous import';
  exception when invalid_authorization_specification then
    null;
  end;
  -- The same export can be delivered repeatedly; distinct workouts on the same
  -- day remain distinct. An updated complete daily total replaces the old one.
  perform public.lifera_ingest_syntropy(token, metrics, workouts);
  perform public.lifera_ingest_syntropy(token, metrics, workouts);
  perform public.lifera_ingest_syntropy(token,
    '[{"day":"2026-10-10","metric":"steps","value":8000,"unit":"шт"}]', '[]');
  begin
    perform public.lifera_ingest_syntropy(token,
      '[{"day":"2026-10-10","metric":"arbitrary","value":1}]', '[]');
    raise exception 'Unexpected invalid metric accepted';
  exception when invalid_parameter_value then
    null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
do $$
declare
  old_token text := current_setting('lifera.test_token');
  new_token text;
  history jsonb;
begin
  assert (select count(*) from public.health_metrics where metric = 'steps') = 2;
  assert (select value from public.health_metrics where metric = 'steps' and source = 'apple_health') = 8000;
  assert (select value from public.health_metrics where metric = 'steps' and source = 'app') = 123;
  assert (select count(*) from public.workouts where source = 'apple_health') = 2;
  assert public.lifera_syntropy_status()->>'metrics' = '1';
  assert public.lifera_syntropy_status()->>'last_sync_at' is not null;

  -- Synthetic full-history export: exercise the bulk limit, newly supported
  -- metrics and a repeated request without using the user's health data.
  select jsonb_agg(jsonb_build_object('day', date '2024-01-01' + day_offset,
    'metric', metric, 'value', 1, 'unit', 'test'))
  into history
  from generate_series(0, 419) as days(day_offset)
  cross join unnest(array[
    'distance_km', 'flights', 'active_kcal', 'basal_kcal', 'exercise_min', 'stand_min',
    'stand_hours', 'daylight_min', 'physical_effort', 'running_speed', 'running_power',
    'running_stride_length', 'running_vertical_oscillation', 'running_ground_contact_time',
    'resting_hr', 'hr_avg', 'hr_min', 'hr_max', 'walking_hr', 'hrv', 'vo2max',
    'sleep_hours', 'sleep_deep_hours', 'sleep_rem_hours', 'sleep_core_hours',
    'sleep_awake_hours', 'sleep_in_bed_hours', 'sleep_breathing_disturbances', 'wrist_temp',
    'weight', 'bmi', 'height', 'waist_circumference', 'spo2', 'resp_rate',
    'walking_speed', 'step_length', 'walking_asymmetry', 'double_support',
    'six_min_walk', 'stair_speed_up', 'stair_speed_down', 'walking_steadiness'
  ]) as keys(metric);
  assert jsonb_array_length(history) > 16000;
  perform public.lifera_ingest_syntropy(old_token, history, '[]');
  perform public.lifera_ingest_syntropy(old_token, history, '[]');
  assert (select count(*) from public.health_metrics where metric = 'physical_effort') = 420;

  new_token := public.lifera_create_syntropy_connection('Europe/Kyiv');
  assert public.lifera_syntropy_context(old_token) is null;
  assert public.lifera_syntropy_context(new_token) = 'Europe/Kyiv';
  perform public.lifera_revoke_syntropy_connection();
  assert public.lifera_syntropy_context(new_token) is null;
  assert (select count(*) from public.workouts) = 2;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
do $$
begin
  assert not (public.lifera_syntropy_status()->>'connected')::boolean;
  assert not exists (select 1 from public.health_metrics);
  assert not exists (select 1 from public.workouts);
end;
$$;

rollback;
