-- Блок «Цели»: цели, этапы целей, достижения.
--
-- Цель — то, к чему идёшь; достижение — то, что уже случилось. Выполненная цель превращается
-- в достижение одним действием (lifera_achieve_goal). Достижения бывают и сами по себе.
-- Прогресс цели: по числу (start_value → target_value, текущее current_value) и/или по этапам (goal_steps).
-- Сферы (area): health, capital, skills, knowledge, other. Список ведёт приложение, база проверяет только
-- формат, чтобы сферы можно было добавлять без миграций.

-- ---------------------------------------------------------------------------
-- Цели
-- ---------------------------------------------------------------------------

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  description text,
  area text not null default 'other' check (area ~ '^[a-z][a-z0-9_]{0,31}$'),
  status text not null default 'active' check (status in ('active', 'achieved', 'paused', 'dropped')),
  target_date date,
  unit text,
  start_value numeric,
  current_value numeric,
  target_value numeric,
  achieved_on date,
  sort_order integer not null default 0,
  source text not null default 'app' check (source in ('app', 'ai', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- числовая цель требует начальное значение
  check (target_value is null or start_value is not null),
  -- дата достижения есть тогда и только тогда, когда цель достигнута
  check ((status = 'achieved') = (achieved_on is not null)),
  -- нужно для составных ссылок из этапов и достижений: чужую цель подсунуть нельзя
  unique (id, user_id)
);

create index if not exists goals_user_status_idx on public.goals (user_id, status, sort_order);

-- ---------------------------------------------------------------------------
-- Этапы цели
-- ---------------------------------------------------------------------------

create table if not exists public.goal_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  title text not null check (length(btrim(title)) > 0),
  done_on date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);

create index if not exists goal_steps_goal_idx on public.goal_steps (goal_id, sort_order);

-- ---------------------------------------------------------------------------
-- Достижения
-- ---------------------------------------------------------------------------

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  description text,
  area text not null default 'other' check (area ~ '^[a-z][a-z0-9_]{0,31}$'),
  achieved_on date not null default current_date,
  goal_id uuid,
  source text not null default 'app' check (source in ('app', 'ai', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- при удалении цели достижение остаётся, пропадает только ссылка
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete set null (goal_id)
);

create index if not exists achievements_user_date_idx on public.achievements (user_id, achieved_on desc);
-- Одна цель даёт одно достижение
create unique index if not exists achievements_goal_unique_idx
  on public.achievements (user_id, goal_id) where goal_id is not null;

-- ---------------------------------------------------------------------------
-- updated_at и защита строк (каждый видит только своё)
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['goals', 'goal_steps', 'achievements']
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
-- Достичь цель: цель получает статус и дату, создаётся достижение. Всё одним действием.
-- Работает с правами вызывающего (RLS): чужую цель тронуть нельзя.
-- ---------------------------------------------------------------------------

create or replace function public.lifera_achieve_goal(p_goal_id uuid, p_achieved_on date default current_date)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  g public.goals%rowtype;
  new_source text := case when public.lifera_current_actor() = 'ai' then 'ai' else 'app' end;
  achievement_id uuid;
begin
  select * into g from public.goals where id = p_goal_id for update;
  if not found then
    raise exception 'Цель не найдена';
  end if;
  if g.status = 'achieved' then
    raise exception 'Цель уже достигнута';
  end if;

  update public.goals
     set status = 'achieved',
         achieved_on = p_achieved_on,
         current_value = coalesce(target_value, current_value)
   where id = g.id;

  insert into public.achievements (user_id, title, description, area, achieved_on, goal_id, source)
  values (g.user_id, g.title, g.description, g.area, p_achieved_on, g.id, new_source)
  on conflict (user_id, goal_id) where goal_id is not null
  do update set title = excluded.title, description = excluded.description,
                area = excluded.area, achieved_on = excluded.achieved_on
  returning id into achievement_id;

  return jsonb_build_object('goal_id', g.id, 'achievement_id', achievement_id, 'achieved_on', p_achieved_on);
end;
$$;

-- ---------------------------------------------------------------------------
-- Вернуть цель в работу: статус «идёт», достижение, созданное из неё, удаляется
-- (в истории изменений оно остаётся и его можно вернуть).
-- ---------------------------------------------------------------------------

create or replace function public.lifera_reopen_goal(p_goal_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  g public.goals%rowtype;
  removed integer;
begin
  select * into g from public.goals where id = p_goal_id for update;
  if not found then
    raise exception 'Цель не найдена';
  end if;
  if g.status <> 'achieved' then
    raise exception 'Цель ещё не достигнута';
  end if;

  update public.goals set status = 'active', achieved_on = null where id = g.id;
  delete from public.achievements where goal_id = g.id;
  get diagnostics removed = row_count;

  return jsonb_build_object('goal_id', g.id, 'achievements_removed', removed);
end;
$$;

revoke all on function public.lifera_achieve_goal(uuid, date) from public, anon;
revoke all on function public.lifera_reopen_goal(uuid) from public, anon;
grant execute on function public.lifera_achieve_goal(uuid, date) to authenticated;
grant execute on function public.lifera_reopen_goal(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Подключение к истории изменений и ленте по шаблону из 0010
-- ---------------------------------------------------------------------------

select public.lifera_register_block('goals', 'goals');
select public.lifera_register_block('goal_steps', 'goals');
select public.lifera_register_block('achievements', 'goals',
  p_kind_expr => 'area',
  p_title_expr => 'title',
  p_date_expr => 'achieved_on',
  p_note_expr => 'description');
