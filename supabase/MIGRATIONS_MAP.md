# Карта миграций

Файлы в `supabase/migrations/` названы по порядку (`0001`…), а на сервере Supabase миграции записаны с датой и именем.
Номер файла и имя на сервере не совпадают, поэтому здесь они сведены вместе.

| Файл | Имя на сервере (версия) | Что делает |
|---|---|---|
| 0001_lifera2_foundation | lifera2_foundation (20260926083833) | основа: профили, области жизни, списки |
| 0002_vaultera_init | vaultera_init (20260926182425) | «Впечатления»: кино, игры, путешествия |
| 0003_vaultera_thing_entries | vaultera_thing_entries (20260926182438) | вещи |
| 0004_vaultera_add_hours_played | vaultera_add_hours_played (20260926182445) | часы в играх |
| — (файла нет) | vaultera_seed_data_from_original (20260926184637) | **только на сервере**: перенос данных из прежнего проекта; в репозитории не хранится |
| 0005_doit_init_schema | doit_init_schema (20260926190215) | привычки DOIT |
| 0006_wealthera_init | wealthera_init (20260927075143) | деньги: счета, активы, движения |
| 0007_doit_dashboard_rpc | doit_dashboard_rpc (20260927110632) | функция сводки DOIT |
| 0008_doit_home_page_rpc | doit_home_page_rpc (20260927200144) | функция главной страницы DOIT |
| 0009_life_core | life_core (20261011082651) | реестр блоков, история изменений, общая лента |
| 0010_block_template | block_template (20261011083637) | шаблон подключения блока |
| 0011_events_and_security_fixes | events_and_security_fixes (20261011090524) | дневник и правки безопасности |
| 0012_user_settings | user_settings (20261011092031) | настройки пользователя |
| 0013_health | health (20261011092919) | здоровье |
| 0014_undo_change | undo_change (20261011110926) | отмена изменений |
| 0015_fix_undo_registry_check | fix_undo_registry_check (20261011114154) | починка отмены под правами пользователя |
| 0016_workouts_external_id | workouts_external_id (20261011144526) | внешний номер тренировки (импорт) |
| 0017_goals | goals (20261011150559) | цели и достижения |
| 0018_archive | archive (20261011153348) | архив |
| 0019_skills | skills (20261011155506) | навыки |
| 0020_private_media | private_media (20261011200238) | закрытое хранилище личных фото |
| 20261012054912_harden_rls_and_data_api_grants | harden_rls_and_data_api_grants (20261012054959) | ужесточение прав и доступа через Data API (файл назван датой, а не номером) |
| 0021_pin_function_search_path | pin_function_search_path (20261011170714) | закрепляет search_path у шести старых функций |
| 20261014090000_grant_life_timeline_to_authenticated | grant_life_timeline_to_authenticated (20261013183012) | возвращает authenticated доступ к `life_timeline` и сохраняет его после пересборки view |
| 20261013190758_journal_entries | journal_entries (20261013191253) | ежедневный дневник в `events`: одна запись в день, ограничения и приватность ИИ |
| 20261014071050_wishlist_items | wishlist_items (20261014071408) | личный вишлист: желания, цены, приоритеты, статусы и приватность ИИ |
| 20261015090000_achievement_medals | achievement_medals | награды достижений: форма, металл, эмблема (необязательные поля) |
| 20261016090000_drop_legacy_tables | (после применения) | удаляет пустые таблицы первой версии: lists, items, custom_fields, item_field_values, creator_habits, creator_habit_logs |
| 20261016090100_rls_initplan_and_fk_indexes | (после применения) | политики RLS с `(select auth.uid())` и индексы на внешние ключи |
| 20261016090200_change_log_skip_apple_health | (после применения) | история изменений не пишет строки Apple Здоровья, старые удалены |

## Правила
- Новая миграция: следующий номер файла; на сервер применяется под своим именем (без номера).
- Перед применением миграция показывается владельцу.
- Если миграция есть на сервере, но нет в репозитории (как `vaultera_seed_data_from_original`), её нельзя пересоздать по файлам: на пустой базе данные из прежнего проекта не появятся.

## Известные предупреждения советника безопасности Supabase
- «Защита от утёкших паролей» (Leaked password protection) выключена: включается только на платном тарифе. На бесплатном принято как есть. Регистрация закрыта, аккаунты только владельца.
- `lifera_is_registered_block` (SECURITY DEFINER, доступна вошедшим) оставлена намеренно: на ней держится отмена изменений под правами пользователя; функция только говорит, есть ли таблица в реестре блоков.
