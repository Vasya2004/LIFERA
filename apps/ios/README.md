# LIFERA — Apple-клиенты

SwiftUI-приложения для iPhone и macOS поверх той же базы Supabase, что и `apps/web`. Схема данных и
RLS-политики — общие (`supabase/migrations`), UI пока минимальный: вход,
регистрация, список областей жизни, записи внутри области.

## Запуск

1. Установи [XcodeGen](https://github.com/yonaskolb/XcodeGen), если его ещё нет:
   ```bash
   brew install xcodegen
   ```
2. Сгенерируй Xcode-проект (`.xcodeproj` не хранится в git — источник правды
   это `project.yml`):
   ```bash
   xcodegen generate
   ```
3. Открой `Lifera.xcodeproj` в Xcode. Схема `Lifera` собирает iPhone, `LiferaMac` — нативное macOS-приложение.

Публичные параметры Supabase задаются в `project.yml` как build settings и попадают
в `Info.plist`; Swift-код от конкретного проекта не зависит. Для другого окружения
переопредели `SUPABASE_URL` и `SUPABASE_ANON_KEY` в настройках target/configuration.

При первой сборке Xcode подтянет Swift-пакет `supabase-swift` через SPM —
нужен интернет.

## Что не реализовано

- Кастомные поля (`custom_fields` / `item_field_values`) — есть в вебе
  (`apps/web/src/app/areas/[id]/page.tsx`), в iOS ещё нет.
- Редактирование/удаление записей и областей.
- Оффлайн-режим и кеширование.

## Проверка

После `xcodegen generate` unit-тесты моделей доступны в схеме `LiferaTests`.
