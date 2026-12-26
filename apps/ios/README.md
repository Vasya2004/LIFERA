# LIFERA — Apple-клиенты

SwiftUI-приложения для iPhone и macOS поверх той же базы Supabase, что и `apps/web`. Схема данных и
RLS-политики — общие (`supabase/migrations`). Клиент использует нативный интерфейс LIFERA,
SwiftData-кеш, очередь изменений, Face ID, HealthKit и локальные уведомления.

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

## Установка на личный iPhone

1. Подключите iPhone к Mac и подтвердите доверие устройству.
2. В Xcode откройте **Signing & Capabilities** цели `Lifera` и выберите свою Apple Development Team.
3. Если Xcode попросит, замените `PRODUCT_BUNDLE_IDENTIFIER` на уникальный идентификатор.
4. Выберите подключённый iPhone в списке устройств и нажмите **Run**.
5. При первом запуске разрешите Face ID. Apple Health и уведомления запрашиваются только при использовании соответствующей функции.

HealthKit полноценно проверяется только на физическом iPhone. Симулятор подходит для интерфейса,
кеша и unit-тестов, но не является источником реальных показателей здоровья.

Если системный VPN ломает DNS внутри Simulator, можно оставить VPN включённым и запустить локальный
прокси:

```bash
node scripts/supabase-simulator-proxy.mjs
SIMCTL_CHILD_LIFERA_SUPABASE_URL_OVERRIDE=http://127.0.0.1:54329 \
  xcrun simctl launch booted app.lifera.lifera
```

Переопределение читается только Simulator-сборкой и не влияет на физический iPhone.

Публичные параметры Supabase задаются в `project.yml` как build settings и попадают
в `Info.plist`; Swift-код от конкретного проекта не зависит. Для другого окружения
переопредели `SUPABASE_URL` и `SUPABASE_ANON_KEY` в настройках target/configuration.

При первой сборке Xcode подтянет Swift-пакет `supabase-swift` через SPM —
нужен интернет.

## Архитектура

- `App` — запуск, сессия и локальная блокировка;
- `DesignSystem` — фон, стеклянные карточки и кнопки;
- `Data` — Supabase snapshot, SwiftData-кеш и очередь мутаций;
- `Features` — независимые пользовательские разделы;
- `Services` — Supabase, HealthKit и локальные уведомления.

## Ограничения первой нативной версии

- Критические серверные RPC требуют соединения; обычные записи сохраняются в очередь.
- Развёрнутые редакторы медиа и инвестиционного портфеля пока удобнее в веб-версии;
  на iPhone данные этих разделов доступны для просмотра.
- TestFlight и App Store не настраиваются — текущий сценарий рассчитан на личную установку через Xcode.

## Проверка

После `xcodegen generate` unit-тесты моделей доступны в схеме `LiferaTests`.
