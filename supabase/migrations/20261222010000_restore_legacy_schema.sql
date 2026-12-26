-- Restore schema compatibility if the original drop migration was applied.
-- Existing tables and rows are preserved. Missing tables are recreated empty;
-- previously deleted rows can only be recovered from a backup.
create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  life_area_id uuid not null references public.life_areas(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  life_area_id uuid not null references public.life_areas(id) on delete cascade,
  list_id uuid references public.lists(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'open',
  due_date date,
  priority text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  life_area_id uuid not null references public.life_areas(id) on delete cascade,
  name text not null,
  type text not null check (type in ('text', 'number', 'date', 'select', 'checkbox')),
  options jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.item_field_values (
  item_id uuid not null references public.items(id) on delete cascade,
  field_id uuid not null references public.custom_fields(id) on delete cascade,
  value jsonb,
  primary key (item_id, field_id)
);

create index if not exists lists_life_area_id_idx on public.lists(life_area_id);
create index if not exists items_life_area_id_idx on public.items(life_area_id);
create index if not exists items_list_id_idx on public.items(list_id);
create index if not exists custom_fields_life_area_id_idx on public.custom_fields(life_area_id);

create table if not exists public.creator_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  category text, -- e.g. 'ideas','writing','publishing','promotion','analytics'
  icon text,
  color text,
  weekly_target integer not null default 1, -- how many times per week
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.creator_habits enable row level security;


create table if not exists public.creator_habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.creator_habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null, -- Monday of the ISO week
  completed_count integer not null default 1,
  note text,
  created_at timestamptz not null default now(),
  unique (habit_id, week_start, created_at)
);

alter table public.creator_habit_logs enable row level security;


create index if not exists creator_habit_logs_habit_week_idx on public.creator_habit_logs (habit_id, week_start);
create index if not exists creator_habits_user_idx on public.creator_habits (user_id);

alter table public.lists enable row level security;
revoke all on table public.lists from public, anon, authenticated;
grant select, insert, update, delete on table public.lists to authenticated;
alter table public.items enable row level security;
revoke all on table public.items from public, anon, authenticated;
grant select, insert, update, delete on table public.items to authenticated;
alter table public.custom_fields enable row level security;
revoke all on table public.custom_fields from public, anon, authenticated;
grant select, insert, update, delete on table public.custom_fields to authenticated;
alter table public.item_field_values enable row level security;
revoke all on table public.item_field_values from public, anon, authenticated;
grant select, insert, update, delete on table public.item_field_values to authenticated;
alter table public.creator_habits enable row level security;
revoke all on table public.creator_habits from public, anon, authenticated;
grant select, insert, update, delete on table public.creator_habits to authenticated;
alter table public.creator_habit_logs enable row level security;
revoke all on table public.creator_habit_logs from public, anon, authenticated;
grant select, insert, update, delete on table public.creator_habit_logs to authenticated;

drop policy if exists "lists_owner" on public.lists;
create policy "lists_owner" on public.lists
  for all to authenticated using (
    exists (select 1 from public.life_areas a where a.id = lists.life_area_id and a.user_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.life_areas a where a.id = lists.life_area_id and a.user_id = (select auth.uid()))
  );

drop policy if exists "items_owner" on public.items;
create policy "items_owner" on public.items
  for all to authenticated using (
    exists (select 1 from public.life_areas a where a.id = items.life_area_id and a.user_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.life_areas a where a.id = items.life_area_id and a.user_id = (select auth.uid()))
  );

drop policy if exists "custom_fields_owner" on public.custom_fields;
create policy "custom_fields_owner" on public.custom_fields
  for all to authenticated using (
    exists (select 1 from public.life_areas a where a.id = custom_fields.life_area_id and a.user_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.life_areas a where a.id = custom_fields.life_area_id and a.user_id = (select auth.uid()))
  );

drop policy if exists "item_field_values_owner" on public.item_field_values;
create policy "item_field_values_owner" on public.item_field_values
  for all to authenticated using (
    exists (
      select 1 from public.items i
      join public.life_areas a on a.id = i.life_area_id
      where i.id = item_field_values.item_id and a.user_id = (select auth.uid())
    )
  ) with check (
    exists (
      select 1 from public.items i
      join public.life_areas a on a.id = i.life_area_id
      where i.id = item_field_values.item_id and a.user_id = (select auth.uid())
    )
  );

drop policy if exists "creator_habits owner all" on public.creator_habits;
create policy "creator_habits owner all" on public.creator_habits
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "creator_habit_logs owner all" on public.creator_habit_logs;
create policy "creator_habit_logs owner all" on public.creator_habit_logs
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create index if not exists item_field_values_field_id_idx on public.item_field_values(field_id);
create index if not exists creator_habit_logs_user_idx on public.creator_habit_logs(user_id);
drop trigger if exists creator_habits_set_updated_at on public.creator_habits;
create trigger creator_habits_set_updated_at before update on public.creator_habits
  for each row execute function public.set_updated_at();

select public.lifera_register_block('creator_habit_logs', 'doit',
  p_kind_expr => $e$'creator_habit'$e$, p_title_expr => 'h.title', p_date_expr => 'l.week_start',
  p_value_expr => 'l.completed_count', p_note_expr => 'l.note', p_created_expr => 'l.created_at',
  p_from_sql => 'public.creator_habit_logs l join public.creator_habits h on h.id = l.habit_id',
  p_id_expr => 'l.id', p_user_expr => 'l.user_id');

select public.lifera_register_block('creator_habits', 'doit');
