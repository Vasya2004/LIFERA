-- Личные лабораторные исследования и показатели из чекапов.
-- Исходные файлы лежат в закрытом bucket `lab-reports`; в БД сохраняется
-- только путь, поэтому постоянная публичная ссылка на медицинский документ не
-- создаётся. Эти таблицы намеренно не подключены к change_log: полные
-- результаты анализа не должны дублироваться в истории изменений.

create table if not exists public.lab_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 140),
  laboratory text check (laboratory is null or length(btrim(laboratory)) <= 140),
  collected_on date not null default current_date,
  file_path text,
  file_name text,
  file_mime_type text,
  analysis_status text not null default 'ready'
    check (analysis_status in ('ready', 'processing', 'failed')),
  ai_summary text,
  analyzed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (file_path is null and file_name is null and file_mime_type is null)
    or (file_path is not null and file_name is not null)
  )
);

create table if not exists public.lab_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  report_id uuid not null references public.lab_reports (id) on delete cascade,
  marker text not null check (length(btrim(marker)) between 1 and 140),
  value_text text not null check (length(btrim(value_text)) between 1 and 140),
  numeric_value numeric,
  unit text check (unit is null or length(btrim(unit)) <= 48),
  reference_range text check (reference_range is null or length(btrim(reference_range)) <= 140),
  status text not null default 'unknown'
    check (status in ('normal', 'low', 'high', 'unknown')),
  source text not null default 'manual'
    check (source in ('manual', 'ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.lab_reports is
  'Private metadata for a user lab report. Source files are kept in the private lab-reports Storage bucket; excluded from change_log to avoid sensitive duplicate snapshots.';
comment on table public.lab_results is
  'User-confirmed lab values. AI may extract a draft, but this table must contain only values confirmed in the LIFERA interface.';

create index if not exists lab_reports_user_collected_on_idx
  on public.lab_reports (user_id, collected_on desc, created_at desc);
create index if not exists lab_results_report_idx
  on public.lab_results (report_id, created_at asc);
create index if not exists lab_results_user_status_idx
  on public.lab_results (user_id, status);

drop trigger if exists lab_reports_set_updated_at on public.lab_reports;
create trigger lab_reports_set_updated_at
  before update on public.lab_reports
  for each row execute function public.set_updated_at();

drop trigger if exists lab_results_set_updated_at on public.lab_results;
create trigger lab_results_set_updated_at
  before update on public.lab_results
  for each row execute function public.set_updated_at();

alter table public.lab_reports enable row level security;
alter table public.lab_results enable row level security;

revoke all on table public.lab_reports, public.lab_results from anon, authenticated;
grant select, insert, update, delete on table public.lab_reports, public.lab_results to authenticated;

drop policy if exists lab_reports_select_own on public.lab_reports;
create policy lab_reports_select_own on public.lab_reports
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists lab_reports_insert_own on public.lab_reports;
create policy lab_reports_insert_own on public.lab_reports
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists lab_reports_update_own on public.lab_reports;
create policy lab_reports_update_own on public.lab_reports
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists lab_reports_delete_own on public.lab_reports;
create policy lab_reports_delete_own on public.lab_reports
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists lab_results_select_own on public.lab_results;
create policy lab_results_select_own on public.lab_results
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists lab_results_insert_own on public.lab_results;
create policy lab_results_insert_own on public.lab_results
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists lab_results_update_own on public.lab_results;
create policy lab_results_update_own on public.lab_results
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists lab_results_delete_own on public.lab_results;
create policy lab_results_delete_own on public.lab_results
  for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lab-reports',
  'lab-reports',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/csv']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists lab_reports_storage_select_own on storage.objects;
create policy lab_reports_storage_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lab-reports'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
drop policy if exists lab_reports_storage_insert_own on storage.objects;
create policy lab_reports_storage_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lab-reports'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
drop policy if exists lab_reports_storage_delete_own on storage.objects;
create policy lab_reports_storage_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'lab-reports'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
