-- Награды за достижения: форма (медаль, кубок, щит, звезда, корона, кристалл), металл и эмблема.
-- Все поля необязательные: пустые значения приложение показывает как золотую медаль с эмблемой по сфере. Существующие строки не меняются.
alter table public.achievements
  add column if not exists award text check (award in ('medal', 'cup', 'shield', 'star', 'crown', 'gem')),
  add column if not exists medal text check (medal in ('bronze', 'silver', 'gold', 'platinum', 'ruby')),
  add column if not exists emblem text check (emblem ~ '^[a-z][a-z0-9_]{0,31}$');
