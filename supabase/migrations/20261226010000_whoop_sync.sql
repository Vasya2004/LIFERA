-- WHOOP records retain their provider identity and all available API fields.
create table public.whoop_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  whoop_user_id text not null unique,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  history_end_at timestamptz not null default now(),
  history_cursor jsonb not null default '{}'::jsonb,
  history_completed boolean not null default false,
  last_sync_at timestamptz,
  last_error text,
  lease_id uuid,
  lease_until timestamptz
);
alter table public.whoop_connections enable row level security;
revoke all on public.whoop_connections from public, anon, authenticated;
grant select, insert, update, delete on public.whoop_connections to service_role;

create table public.whoop_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('cycle', 'recovery', 'sleep', 'workout', 'body', 'profile')),
  provider_id text not null,
  occurred_at timestamptz not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, kind, provider_id)
);
create index whoop_records_latest_idx on public.whoop_records (user_id, kind, occurred_at desc);
alter table public.whoop_records enable row level security;
revoke all on public.whoop_records from public, anon, authenticated;
grant select on public.whoop_records to authenticated;
grant select, insert, update, delete on public.whoop_records to service_role;
create policy whoop_records_read_own on public.whoop_records for select to authenticated using ((select auth.uid()) = user_id);

-- Persist webhook notifications before acknowledging delivery; deduplicate retries.
create table public.whoop_webhook_events (
  user_id uuid not null references public.whoop_connections(user_id) on delete cascade,
  trace_id text not null,
  event_type text not null check (event_type in ('sleep.updated','sleep.deleted','workout.updated','workout.deleted','recovery.updated','recovery.deleted')),
  provider_id text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  primary key (user_id, trace_id)
);
create index whoop_webhook_pending_idx on public.whoop_webhook_events (user_id, received_at) where processed_at is null;
alter table public.whoop_webhook_events enable row level security;
revoke all on public.whoop_webhook_events from public, anon, authenticated;
grant select, insert, update, delete on public.whoop_webhook_events to service_role;

create function public.lifera_whoop_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('connected', true, 'history_completed', history_completed,
    'last_sync_at', last_sync_at, 'last_error', last_error)
    from public.whoop_connections where user_id = auth.uid()), '{"connected":false}'::jsonb);
$$;
revoke all on function public.lifera_whoop_status() from public, anon, authenticated;
grant execute on function public.lifera_whoop_status() to authenticated;
