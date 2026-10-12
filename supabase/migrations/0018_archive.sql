-- Блок «Архив»: книги, подкасты, заметки («второй мозг»), знания. Одна таблица, вид записи в поле type.
--
-- Виды на старте: book, podcast, note, knowledge. Новые виды (article, course, video…) добавляются без
-- миграций: база проверяет только формат ключа, список ведёт приложение.
-- Книги и подкасты: creator (автор или шоу), status, rating, даты, обложка, ссылка.
-- Заметки и знания: title + body + tags; у знания можно указать источник (source_item_id): «из книги N».
-- Статусы для потребляемого: planned (хочу), in_progress (читаю/слушаю), done (прочитал/прослушал), dropped (бросил).

-- Быстрый поиск по подстроке (ilike '%…%') для названий и текста заметок.
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.archive_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type ~ '^[a-z][a-z0-9_]{0,31}$'),
  title text not null check (length(btrim(title)) > 0),
  creator text,
  body text,
  status text check (status in ('planned', 'in_progress', 'done', 'dropped')),
  rating numeric(3, 1) check (rating is null or (rating >= 1 and rating <= 10)),
  started_on date,
  finished_on date,
  cover_url text,
  url text,
  tags text[] not null default '{}',
  source_item_id uuid,
  data jsonb not null default '{}'::jsonb,
  source text not null default 'app' check (source in ('app', 'ai', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (started_on is null or finished_on is null or finished_on >= started_on),
  check (source_item_id is null or source_item_id <> id),
  -- нужно для составной ссылки на источник: чужую запись указать нельзя
  unique (id, user_id),
  -- при удалении источника знание остаётся, пропадает только ссылка
  foreign key (source_item_id, user_id) references public.archive_items (id, user_id)
    on delete set null (source_item_id)
);

create index if not exists archive_items_user_type_idx on public.archive_items (user_id, type, created_at desc);
create index if not exists archive_items_user_status_idx on public.archive_items (user_id, status) where status is not null;
create index if not exists archive_items_source_idx on public.archive_items (source_item_id) where source_item_id is not null;
create index if not exists archive_items_tags_idx on public.archive_items using gin (tags);
create index if not exists archive_items_title_trgm_idx on public.archive_items using gin (title extensions.gin_trgm_ops);
create index if not exists archive_items_body_trgm_idx on public.archive_items using gin (body extensions.gin_trgm_ops);

create trigger archive_items_set_updated_at
  before update on public.archive_items
  for each row execute function public.set_updated_at();

alter table public.archive_items enable row level security;

create policy "archive_items_select_own" on public.archive_items
  for select using ((select auth.uid()) = user_id);
create policy "archive_items_insert_own" on public.archive_items
  for insert with check ((select auth.uid()) = user_id);
create policy "archive_items_update_own" on public.archive_items
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "archive_items_delete_own" on public.archive_items
  for delete using ((select auth.uid()) = user_id);

-- Подключение к истории изменений и общей ленте по шаблону из 0010.
-- Дата в ленте: когда закончил; иначе когда начал; иначе когда записано.
select public.lifera_register_block('archive_items', 'archive',
  p_kind_expr => 'type',
  p_title_expr => 'title',
  p_date_expr => $e$coalesce(finished_on, started_on, (created_at at time zone 'UTC')::date)$e$,
  p_value_expr => 'rating',
  p_note_expr => 'left(body, 200)');
