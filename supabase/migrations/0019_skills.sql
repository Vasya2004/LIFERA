-- Блок «Навыки»: навыки, практика (занятия), связи с целями и архивом.
--
-- Навык — то, чему учишься. Уровень (0–10) и целевой уровень пользователь оценивает сам.
-- Прогресс виден по практике: каждое занятие — дата и минуты (+ по какому материалу из архива).
-- Связи простые: у цели (goals) и у записи архива (archive_items) появляется необязательное поле skill_id.
-- Привычки (DOIT) пока не связываются.

-- ---------------------------------------------------------------------------
-- Навыки
-- ---------------------------------------------------------------------------

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  description text,
  area text not null default 'skills' check (area ~ '^[a-z][a-z0-9_]{0,31}$'),
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  level smallint check (level is null or (level >= 0 and level <= 10)),
  target_level smallint check (target_level is null or (target_level >= 1 and target_level <= 10)),
  started_on date,
  source text not null default 'app' check (source in ('app', 'ai', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- нужно для составных ссылок: чужой навык указать нельзя
  unique (id, user_id)
);

create index if not exists skills_user_status_idx on public.skills (user_id, status);

-- ---------------------------------------------------------------------------
-- Практика
-- ---------------------------------------------------------------------------

create table if not exists public.skill_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill_id uuid not null,
  practiced_on date not null default current_date,
  minutes integer not null check (minutes > 0 and minutes <= 1440),
  note text,
  source_item_id uuid,
  source text not null default 'app' check (source in ('app', 'ai', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (skill_id, user_id) references public.skills (id, user_id) on delete cascade,
  -- материал (книга, подкаст) можно удалить, занятие останется
  foreign key (source_item_id, user_id) references public.archive_items (id, user_id) on delete set null (source_item_id)
);

create index if not exists skill_sessions_user_day_idx on public.skill_sessions (user_id, practiced_on desc);
create index if not exists skill_sessions_skill_day_idx on public.skill_sessions (skill_id, practiced_on desc);

-- ---------------------------------------------------------------------------
-- Связи: у целей и записей архива появляется необязательный навык
-- (если навык удалить, цель или запись остаются, пропадает только ссылка)
-- ---------------------------------------------------------------------------

alter table public.goals add column if not exists skill_id uuid;
alter table public.goals
  add constraint goals_skill_fkey foreign key (skill_id, user_id)
  references public.skills (id, user_id) on delete set null (skill_id);
create index if not exists goals_skill_idx on public.goals (skill_id) where skill_id is not null;

alter table public.archive_items add column if not exists skill_id uuid;
alter table public.archive_items
  add constraint archive_items_skill_fkey foreign key (skill_id, user_id)
  references public.skills (id, user_id) on delete set null (skill_id);
create index if not exists archive_items_skill_idx on public.archive_items (skill_id) where skill_id is not null;

-- ---------------------------------------------------------------------------
-- updated_at и защита строк (каждый видит только своё)
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['skills', 'skill_sessions']
  loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t
    );
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_update_own', t
    );
    execute format('create policy %I on public.%I for delete using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Подключение к истории изменений и ленте по шаблону из 0010
-- Занятия попадают в ленту жизни: название навыка, дата, минуты.
-- ---------------------------------------------------------------------------

select public.lifera_register_block('skills', 'skills');

select public.lifera_register_block('skill_sessions', 'skills',
  p_kind_expr => $e$'practice'$e$,
  p_title_expr => 'k.title',
  p_date_expr => 's.practiced_on',
  p_value_expr => 's.minutes',
  p_note_expr => 's.note',
  p_created_expr => 's.created_at',
  p_from_sql => 'public.skill_sessions s join public.skills k on k.id = s.skill_id',
  p_id_expr => 's.id',
  p_user_expr => 's.user_id');
