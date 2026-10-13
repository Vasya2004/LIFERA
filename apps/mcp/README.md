# LIFERA MCP

Мост между Claude и данными LIFERA. Работает на твоём компьютере, от твоего имени (твой вход, права и защита строк Supabase). План и схема инструментов: `docs/MCP_BRIDGE_PLAN.md`.

## Установка

```bash
cd apps/mcp
npm install
npm run build
```

## Вход (один раз)

Нужны адрес проекта и публичный ключ из `apps/web/.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

```bash
LIFERA_SUPABASE_URL=... LIFERA_SUPABASE_ANON_KEY=... npm run login
```

Команда спросит почту и пароль (пароль не показывается и не сохраняется). Сохраняется только токен обновления в `~/.lifera-mcp/session.json`, доступный одному тебе. Если токен истечёт, повтори вход.

## Подключение к Claude

Claude Desktop, файл `claude_desktop_config.json`, раздел `mcpServers`:

```json
{
  "mcpServers": {
    "lifera": {
      "command": "node",
      "args": ["/полный/путь/к/LIFERA/apps/mcp/dist/index.js"],
      "env": {
        "LIFERA_SUPABASE_URL": "...",
        "LIFERA_SUPABASE_ANON_KEY": "..."
      }
    }
  }
}
```

Claude Code: то же самое через `claude mcp add lifera -e LIFERA_SUPABASE_URL=... -e LIFERA_SUPABASE_ANON_KEY=... -- node /полный/путь/к/LIFERA/apps/mcp/dist/index.js`.

## Что умеет

Ядро: `lifera_overview`, `timeline`, `add_event`, `add_meal`, `add_workout`, `set_metric`, `recent_ai_changes`, `undo_change`.

Цели и достижения: `list_goals`, `add_goal`, `update_goal`, `add_goal_step`, `check_goal_step`, `achieve_goal`, `reopen_goal`, `add_achievement`. Цель достигается одним действием (создаёт достижение); вернуть её в работу можно через `reopen_goal`. Примеры фраз: «добавь цель вес 72 кг, сейчас 78», «обнови вес до 75», «я выполнил цель про английский».

Все записи ИИ помечены (`source = 'ai'`, в истории `actor = 'ai'`) и отменяются через `undo_change`. Капитал (деньги) и настройки для ИИ закрыты. Блок можно скрыть от ИИ настройкой `ai.hidden_modules` в таблице `user_settings`, например `["journal"]`.

Итоги недели: `weekly_review` (offset 0 — эта неделя, −1 — прошлая; сон, шаги, тренировки, доля привычек, минуты практики, этапы целей и новые достижения против предыдущей недели; закрытые блоки пропускаются, деньги и архив не входят; только чтение).

Чтение и правка: `health_summary` (сводка за N дней против прошлых N), `find_entries` (поиск по тексту в ленте, закрытые блоки не ищутся), `update_entry` (меняет поля существующей записи в `events`, `meals`, `workouts`, `health_metrics`; без `confirm=true` только показывает «было → станет»; удалять записи нельзя, изменение отменяется через `undo_change`). Блоки можно закрывать от ИИ в приложении: Настройки → «Доступ ИИ».

Навыки: `list_skills`, `add_skill`, `update_skill`, `log_practice`. Навык задаётся названием или номером (при нескольких подходящих вернётся список для уточнения). `add_goal` и `update_goal` умеют привязывать цель к навыку (параметр `skill`, `null` отвязывает). Примеры фраз: «я позанимался английским 40 минут», «создай навык гитара, уровень 2, цель 5», «подними уровень английского до 5». Уровень это самооценка пользователя, ИИ меняет его только по прямому указанию. Архив для ИИ закрыт, поэтому привязка материалов к навыку и занятий к материалам через ИИ недоступна.

## Импорт из Apple Health

На iPhone: Здоровье → аватар → «Экспортировать все данные» → отправить `export.zip` на Mac.

```bash
npm run import:health -- ~/Downloads/export.zip                 # пробный прогон, ничего не пишет
npm run import:health -- ~/Downloads/export.zip --apply         # загрузить в базу
npm run import:health -- ~/Downloads/export.zip --since 2025-01-01 --apply   # только с даты
```

Принимает `export.zip`, папку выгрузки или `export.xml`. Файл читается потоком (381 МБ за ~3 секунды, ~120 МБ памяти). В базу уходят только дневные итоги (сон, глубокий сон, REM, пульс покоя, вариабельность пульса, шаги, активные калории, вес, процент жира, вода, кофеин) и тренировки, с пометкой `source = 'apple_health'`. Повторная загрузка безопасна. Нужен вход (`npm run login`) и миграция `0016`.

Как считается: сон — объединение интервалов (часы и телефон не складываются), ночь относится ко дню пробуждения; шаги и калории — один источник с наибольшей суммой; пульс покоя и вариабельность — среднее за день; вес и жир — последнее значение дня.

Откатить импорт: `delete from health_metrics where source = 'apple_health'` и то же для `workouts`.

## Резервная копия всех данных

```bash
npm run export                     # в ~/LIFERA-backups/ГГГГ-ММ-ДД-ЧЧММ/
npm run export -- --with-media     # плюс скачать загруженные в хранилище файлы
npm run export -- --out ~/Library/Mobile\ Documents/com~apple~CloudDocs/LIFERA-backups   # в iCloud Drive
```

Читает базу под вашим входом (ничего не меняет), пишет по файлу JSON на таблицу, `manifest.json` (число строк, контрольные суммы, сверка с базой) и `media-urls.json`. Права на файлы только у вас (папка 700, файлы 600). Копию нельзя класть внутрь git-репозитория: команда откажется. На бесплатном тарифе Supabase своих копий нет, поэтому запускайте раз в неделю. Тест следит, чтобы новая таблица из миграций не потерялась из списка экспорта (`EXTRA_TABLES` в `src/export.ts` или `TABLE_MODULE` в `src/catalog.ts`).

## Проверка

```bash
npm test
```

Тесты запускают сервер по протоколу MCP с пустой домашней папкой, к реальным данным не обращаются.
