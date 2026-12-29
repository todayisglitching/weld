---
layout: home
hero:
  name: Weld
  text: TypeScript для аддонов Garry's Mod
  tagline: Компилируйте TypeScript в обычный GLua с CLI в духе Cargo. Собирайте аддоны и подключайте SDK только по необходимости.
  image:
    src: /weld-icon.png
    alt: Лавандовый куб Weld с золотым сварным швом
  actions:
    - theme: brand
      text: Собрать первый аддон
      link: /ru/start
    - theme: alt
      text: Изучить пакеты
      link: /ru/packages
    - theme: alt
      text: weld-gmod в npm
      link: https://www.npmjs.com/package/weld-gmod
features:
  - title: Нативный код по умолчанию
    details: Без обязательного managed SDK и установки Weld в игру. Только Lua и ресурсы.
    link: /ru/start
  - title: Клиент, сервер и общие модули
    details: Разделение сторон при сборке. Серверные правила не попадают к клиентам; типы можно переиспользовать.
    link: /ru/realms
  - title: Зависимости с lock-файлом
    details: Локальные и Git-библиотеки, рабочие пространства, Weld.toml и locked/offline-сборки.
    link: /ru/packages
  - title: Дополнительный SDK
    details: Хуки, DI, сеть, данные и UI подключаются отдельно. Нативному аддону они не нужны.
    link: /ru/services
  - title: Повседневные команды
    details: Создание, проверка типов, сборка, отслеживание, установка и поиск ошибок Lua в TypeScript.
    link: /ru/cli
  - title: Реальные примеры
    details: Изучите HUD, виртуальный список и полный цикл работы с данными по настоящему TypeScript-коду.
    link: /ru/ui
---

## Первая сборка

```sh
weld new hello-world
cd hello-world
weld build --release
```

::: tip Главная идея
Никаких TypeScript и Node.js на игровом сервере или у игроков. Weld — инструмент сборки, а не игровой режим. Перед запуском команд [установите компилятор](./start).
:::

## Куда дальше?

| Я хочу… | Куда перейти |
| --- | --- |
| Вызывать обычные функции GLua из TypeScript | [Первый аддон](./start) |
| Использовать библиотеку в разных проектах | [Пакеты](./packages) |
| Регистрировать хуки и общие сервисы | [Хуки](./hooks) · [Сервисы](./services) |
| Оставить игровую логику под контролем сервера | [Стороны](./realms) · [Сеть](./network) |
| Сделать визуальный интерфейс | [HUD и Derma](./ui) |
| Сохранять состояние | [SQLite-хранилище](./storage) |

## Дополнительный пример с SDK

Создайте `weld new hello-world --sdk`, затем замените `src/index.ts` примером ниже. Соберите и установите аддон, выполните `weld_hello` в консоли клиента.

<<< @/../examples/hello-world/src/index.ts
