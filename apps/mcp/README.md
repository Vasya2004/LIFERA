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

## Что умеет (этап 1)

`lifera_overview`, `timeline`, `add_event`, `add_meal`, `add_workout`, `set_metric`, `recent_ai_changes`, `undo_change`.

Все записи ИИ помечены (`source = 'ai'`, в истории `actor = 'ai'`) и отменяются через `undo_change`. Деньги (WEALTHERA) и настройки для ИИ закрыты. Блок можно скрыть от ИИ настройкой `ai.hidden_modules` в таблице `user_settings`, например `["journal"]`.

## Проверка

```bash
npm test
```

Тесты запускают сервер по протоколу MCP с пустой домашней папкой, к реальным данным не обращаются.
