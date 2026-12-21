-- Надёжное хранение обложек для public.media_entries.
-- Внешний HTTPS URL сначала сохраняется как источник, затем фоновый worker
-- переносит проверенный файл в приватный bucket media и заменяет cover_url на media:<path>.
-- Миграция не меняет существующие записи и не ставит их в очередь автоматически.

alter table public.media_entries
  add column if not exists cover_source_url text,
  add column if not exists cover_status text,
  add column if not exists cover_error text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'media_entries_cover_status_check'
      and conrelid = 'public.media_entries'::regclass
  ) then
    alter table public.media_entries
      add constraint media_entries_cover_status_check
      check (cover_status is null or cover_status in ('pending', 'ready', 'failed'));
  end if;
end;
$$;

create table if not exists public.media_cover_mirror_jobs (
  id uuid primary key default gen_random_uuid(),
  media_entry_id uuid not null references public.media_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_url text not null,
  source_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  storage_path text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (media_entry_id, source_hash)
);

create index if not exists media_cover_mirror_jobs_claim_idx
  on public.media_cover_mirror_jobs (status, next_attempt_at, created_at);

create index if not exists media_cover_mirror_jobs_user_idx
  on public.media_cover_mirror_jobs (user_id, created_at desc);

alter table public.media_cover_mirror_jobs enable row level security;

grant select on table public.media_cover_mirror_jobs to authenticated;
grant all on table public.media_cover_mirror_jobs to service_role;

drop policy if exists "media_cover_mirror_jobs_select_own" on public.media_cover_mirror_jobs;
create policy "media_cover_mirror_jobs_select_own"
  on public.media_cover_mirror_jobs for select to authenticated
  using ((select auth.uid()) = user_id);

-- Функция запускается только триггером. SECURITY DEFINER нужен, потому что
-- клиент с RLS не получает права напрямую ставить служебные задания в очередь.
create or replace function public.lifera_enqueue_media_cover_mirror()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.cover_url is null or btrim(new.cover_url) = '' then
    new.cover_source_url := null;
    new.cover_status := null;
    new.cover_error := null;
    return new;
  end if;

  if new.cover_url ~* '^https://' and (
    tg_op = 'INSERT' or old.cover_url is distinct from new.cover_url
  ) then
    new.cover_source_url := new.cover_url;
    new.cover_status := 'pending';
    new.cover_error := null;
  end if;

  return new;
end;
$$;

revoke all on function public.lifera_enqueue_media_cover_mirror() from public, anon, authenticated;

create or replace function public.lifera_queue_media_cover_mirror()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.cover_url ~* '^https://' and (
    tg_op = 'INSERT' or old.cover_url is distinct from new.cover_url
  ) then
    insert into public.media_cover_mirror_jobs (media_entry_id, user_id, source_url, source_hash)
    values (new.id, new.user_id, new.cover_url, encode(digest(new.cover_url, 'sha256'), 'hex'))
    on conflict (media_entry_id, source_hash) do update
      set status = 'pending',
          attempts = 0,
          next_attempt_at = now(),
          locked_at = null,
          storage_path = null,
          last_error = null,
          updated_at = now();
  end if;
  return new;
end;
$$;

revoke all on function public.lifera_queue_media_cover_mirror() from public, anon, authenticated;

drop trigger if exists media_entries_prepare_cover_mirror on public.media_entries;
create trigger media_entries_prepare_cover_mirror
  before insert or update of cover_url on public.media_entries
  for each row execute function public.lifera_enqueue_media_cover_mirror();

drop trigger if exists media_entries_queue_cover_mirror on public.media_entries;
create trigger media_entries_queue_cover_mirror
  after insert or update of cover_url on public.media_entries
  for each row execute function public.lifera_queue_media_cover_mirror();

create or replace function public.lifera_claim_media_cover_mirror_jobs(p_limit integer default 3)
returns table (
  id uuid,
  media_entry_id uuid,
  user_id uuid,
  source_url text,
  attempts integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with claimable as (
    select j.id
    from public.media_cover_mirror_jobs j
    where (
      (j.status = 'pending' and j.next_attempt_at <= now())
      or (j.status = 'processing' and j.locked_at < now() - interval '10 minutes')
    )
    order by j.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 3), 10))
  ), claimed as (
    update public.media_cover_mirror_jobs j
    set status = 'processing',
        attempts = j.attempts + 1,
        locked_at = now(),
        updated_at = now()
    from claimable
    where j.id = claimable.id
    returning j.id, j.media_entry_id, j.user_id, j.source_url, j.attempts
  )
  select * from claimed;
end;
$$;

revoke all on function public.lifera_claim_media_cover_mirror_jobs(integer) from public, anon, authenticated;
grant execute on function public.lifera_claim_media_cover_mirror_jobs(integer) to service_role;

comment on table public.media_cover_mirror_jobs is
  'Служебная очередь безопасного зеркалирования внешних обложек media_entries в приватный Storage media.';
