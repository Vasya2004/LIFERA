# LIFERA

[![CI](https://github.com/Vasya2004/LIFERA/actions/workflows/ci.yml/badge.svg)](https://github.com/Vasya2004/LIFERA/actions/workflows/ci.yml)

Персональная система учёта жизни: здоровье, привычки, цели, навыки, знания,
впечатления и капитал в одной базе с общей временной лентой и безопасным доступом ИИ.

## Состав проекта

- `apps/web` — Next.js-приложение.
- `apps/mcp` — локальный MCP-сервер, импорт Apple Health и резервное копирование.
- `apps/ios` — общий SwiftUI-код и нативные клиенты для iPhone и macOS.
- `supabase/migrations` — источник правды для схемы, RLS и RPC.
- `docs` — архитектурные решения и описание MCP.

## Быстрый запуск

Скопируйте `apps/web/.env.example` в `apps/web/.env.local`, укажите публичные
параметры Supabase и запустите:

```bash
cd apps/web
npm ci
npm run dev
```

MCP устанавливается отдельно по инструкции в `apps/mcp/README.md`.

Для автоматической передачи показателей Apple Health на iPhone предусмотрена
[интеграция с Syntropy](docs/SYNTROPY_SYNC.md).

## Проверка

После установки зависимостей в `apps/web` и `apps/mcp` полная проверка запускается
из корня командой `npm run check`. Она выполняет lint, web unit-тесты, production
build, затем сборку и тесты MCP. Та же проверка работает в GitHub Actions.
Отдельная macOS-job генерирует Xcode-проект и собирает оба Apple target.

Миграция `0020_private_media.sql` переводит личные фотографии в приватный bucket.
Применяйте миграции по порядку и никогда не включайте service-role key в клиенты.

## Участие и безопасность

Перед отправкой изменений ознакомьтесь с [CONTRIBUTING.md](CONTRIBUTING.md).
Уязвимости не следует публиковать в Issues — используйте порядок из
[SECURITY.md](SECURITY.md).

Публичность репозитория сама по себе не предоставляет лицензию на использование,
изменение или распространение исходного кода. Лицензия проекта пока не выбрана.
