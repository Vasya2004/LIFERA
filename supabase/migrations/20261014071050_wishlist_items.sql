create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 160),
  url text check (url is null or length(url) <= 2048),
  price numeric(14,2) check (price is null or price >= 0),
  currency text not null default 'RUB' check (currency ~ '^[A-Z]{3}$'),
  category text check (category is null or length(category) <= 80),
  priority smallint not null default 2 check (priority between 1 and 3),
  status text not null default 'wanted' check (status in ('wanted', 'purchased', 'archived')),
  note text check (note is null or length(note) <= 5000),
  purchased_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'purchased' or purchased_at is null)
);

create index wishlist_items_user_status_idx
  on public.wishlist_items (user_id, status, priority desc, created_at desc);

create trigger wishlist_items_set_updated_at
  before update on public.wishlist_items
  for each row execute function public.set_updated_at();

alter table public.wishlist_items enable row level security;

revoke all on table public.wishlist_items from anon;
grant select, insert, update, delete on table public.wishlist_items to authenticated;

create policy "wishlist_select_own" on public.wishlist_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "wishlist_insert_own" on public.wishlist_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "wishlist_update_own" on public.wishlist_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "wishlist_delete_own" on public.wishlist_items
  for delete to authenticated using ((select auth.uid()) = user_id);

select public.lifera_register_block('wishlist_items', 'wishlist',
  p_kind_expr => 'status',
  p_title_expr => 'title',
  p_date_expr => $e$coalesce(purchased_at, (created_at at time zone 'UTC')::date)$e$,
  p_value_expr => 'price',
  p_note_expr => 'left(note, 200)');

update public.user_settings
set value = '["wishlist"]'::jsonb || value
where key = 'ai.hidden_modules'
  and jsonb_typeof(value) = 'array'
  and not (value ? 'wishlist');

do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.wishlist_items'::regclass) then
    raise exception 'RLS должен быть включён для public.wishlist_items';
  end if;
  if has_table_privilege('anon', 'public.wishlist_items', 'select')
    or has_table_privilege('anon', 'public.wishlist_items', 'insert')
    or has_table_privilege('anon', 'public.wishlist_items', 'update')
    or has_table_privilege('anon', 'public.wishlist_items', 'delete') then
    raise exception 'anon не должен иметь доступ к public.wishlist_items';
  end if;
end;
$$;
