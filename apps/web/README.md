# LIFERA Web

Веб-клиент LIFERA на Next.js 16, React 19 и Supabase.

## Переменные окружения

```bash
cp .env.example .env.local
```

Нужны `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Это публичные
клиентские параметры; доступ к строкам ограничивают Supabase RLS-политики.

## Команды

```bash
npm ci
npm run dev       # локальная разработка
npm run lint      # статическая проверка
npm test          # unit-тесты
npm run build     # production build
npm run check     # всё перечисленное
```

Маршруты внутри `src/app/(app)` требуют пользовательскую сессию. Проверка и
обновление сессии выполняются в `src/proxy.ts`.

Загруженные фотографии хранятся в приватном bucket `media`: в базе сохраняется
стабильная ссылка `media:<path>`, а для показа клиент получает временный signed URL.
