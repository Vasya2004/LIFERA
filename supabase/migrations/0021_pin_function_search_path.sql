-- Гигиена: у шести старых функций не был закреплён search_path (предупреждение советника безопасности Supabase).
-- Тела функций не меняются. Все они обращаются к таблицам только как public.<имя>, а встроенные функции
-- (now, json_build_object, json_agg, coalesce) лежат в pg_catalog, который виден при любом search_path,
-- поэтому пустой search_path безопасен.
--
-- Откат одной командой на функцию: alter function public.<имя>(<аргументы>) reset search_path;

alter function public.doit_creator_page_data(date) set search_path = '';
alter function public.doit_daily_page_data(date) set search_path = '';
alter function public.doit_dashboard_data(date, date, date, date) set search_path = '';
alter function public.doit_home_page_data(date, date) set search_path = '';
alter function public.set_updated_at() set search_path = '';
alter function public.wealthera_apply_movement() set search_path = '';
