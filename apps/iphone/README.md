# LIFERA для iPhone

Оболочка вокруг сайта LIFERA: приложение показывает `apps/web` на весь экран, поэтому дизайн, анимации и звуки те же, что в вебе.
Нативные части: заставка со знаком, Face ID после минуты в фоне, вибрация при отметке привычки, обновление свайпом вниз,
системные окна подтверждения (удаление), ссылки наружу открываются в Safari.

Адрес сайта задаётся в `project.yml`: Debug смотрит на `http://localhost:3001` (Mac), Release на `https://lifera.app`.

## Запуск на симуляторе

```bash
brew install xcodegen          # один раз
cd apps/iphone && xcodegen generate
open LiferaApp.xcodeproj       # выбрать iPhone и нажать Run
```

Для Debug должен работать веб: `npm run dev --prefix apps/web -- -p 3001`.

## На свой iPhone

1. Подключите iPhone, в Xcode выберите цель `LiferaApp`, вкладка Signing & Capabilities, ваша Apple Development Team.
2. Схему запускать в конфигурации Release (Product → Scheme → Edit Scheme → Run → Release), чтобы приложение смотрело на lifera.app.
3. Run. Бесплатный Apple ID подписывает приложение на 7 дней, платный аккаунт на год.

Сайт на lifera.app должен содержать актуальный дизайн: приложение показывает то, что опубликовано там.
