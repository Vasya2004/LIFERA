-- Пользовательские настройки: одна строка = один параметр (ключ → значение).
-- Первая настройка: 'sidebar.order' — порядок блоков в боковой панели, например ["wealthera","vaultera","doit"].
-- Дальше сюда же лягут другие настройки (например, какие блоки скрыты от ИИ).
-- Ключ-значение, а не один общий jsonb: изменение одной настройки не затирает остальные.

create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_.]{0,63}$'),
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

alter table public.user_settings enable row level security;

create policy "user_settings_select_own" on public.user_settings
  for select using ((select auth.uid()) = user_id);
create policy "user_settings_insert_own" on public.user_settings
  for insert with check ((select auth.uid()) = user_id);
create policy "user_settings_update_own" on public.user_settings
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "user_settings_delete_own" on public.user_settings
  for delete using ((select auth.uid()) = user_id);

-- Только история изменений (в общую ленту настройки не идут).
select public.lifera_register_block('user_settings', 'settings');
