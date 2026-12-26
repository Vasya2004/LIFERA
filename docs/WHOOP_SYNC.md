# WHOOP в LIFERA

Интеграция использует официальный WHOOP API v2 и OAuth 2.0. Сохраняются оригинальные записи циклов, восстановления, сна, тренировок, текущих измерений тела и профиля. Записи WHOOP имеют отдельную таблицу с уникальным ключом владельца, категории и идентификатора WHOOP. Это исключает повторное сложение совпадающих показателей Apple Health и WHOOP.

## Настройка

В [WHOOP Developer Dashboard](https://developer-dashboard.whoop.com/) зарегистрируйте приложение LIFERA. Укажите redirect URI `https://lifera.app/api/health/whoop/callback` и webhook v2 `https://lifera.app/api/health/whoop/webhook`. Выберите scopes `read:profile`, `read:body_measurement`, `read:cycles`, `read:recovery`, `read:sleep`, `read:workout`; `offline` запрашивается при авторизации.

В production Vercel задайте серверные переменные окружения:

- `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` из кабинета разработчика.
- `WHOOP_REDIRECT_URI=https://lifera.app/api/health/whoop/callback`.
- `WHOOP_TOKEN_ENCRYPTION_KEY` — 32 случайных байта в Base64 (`openssl rand -base64 32`). Сохраняйте ключ неизменным при повторном деплое.
- `SUPABASE_SERVICE_ROLE_KEY` — секрет серверного доступа Supabase.
- `CRON_SECRET` — отдельный случайный секрет для Vercel Cron.

Примените миграцию `20261226010000_whoop_sync.sql`, опубликуйте приложение и подключите WHOOP в настройках. После согласия WHOOP начнётся импорт истории с постраничным продолжением. В разделе «Здоровье → WHOOP» доступны показатели и сохранённые исходные поля. Webhook обновляет данные по событиям, ежедневный cron сверяет последние две недели, обновляет профиль и измерения тела и продолжает исторический импорт. В настройках можно синхронизировать вручную.

Официальная документация: [API](https://developer.whoop.com/api/), [OAuth](https://developer.whoop.com/docs/developing/oauth/), [webhooks](https://developer.whoop.com/docs/developing/webhooks/).
