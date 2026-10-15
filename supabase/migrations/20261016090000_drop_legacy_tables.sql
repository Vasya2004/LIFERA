-- Удаляет пустые таблицы первой версии, которыми ничего не пользуется:
-- lists, items, custom_fields, item_field_values (общий «конструктор списков») и creator_habits, creator_habit_logs
-- (страницы «творческих привычек» удалены). Данных в них нет, в коде приложения и моста они не встречаются.
-- Схема этих таблиц остаётся в старых миграциях репозитория.

-- creator_* входят в общую ленту: сначала убираем их из реестра блоков и пересобираем ленту,
-- иначе представление life_timeline держит таблицы и их нельзя удалить.
delete from public.life_blocks where table_name in ('creator_habits', 'creator_habit_logs');
select public.lifera_rebuild_timeline();

drop table if exists public.item_field_values;
drop table if exists public.custom_fields;
drop table if exists public.items;
drop table if exists public.lists;
drop table if exists public.creator_habit_logs;
drop table if exists public.creator_habits;
