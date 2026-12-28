---
layout: home
hero:
  name: Weld
  text: TypeScript для Garry’s Mod
  tagline: Пишите аддоны и игровые режимы. Получайте готовый GLua для клиента и сервера.
  actions:
    - theme: brand
      text: Собрать первый аддон
      link: /ru/start
    - theme: alt
      text: Изучить Derma
      link: /ru/ui
features:
  - title: Клиент и сервер
    details: Отделите серверные правила от клиентских файлов и используйте общие типы.
    link: /ru/realms
  - title: Сетевые сообщения
    details: Передайте состояние игрока и проверьте покупку на сервере.
    link: /ru/network
  - title: Хуки GMod
    details: Найдите аргументы, сторону выполнения и документацию движка для 267 хуков.
    link: /ru/hooks
  - title: Хранение данных
    details: Версии схем SQLite, транзакции и сохранение данных игроков между запусками.
    link: /ru/storage
---

## От команды до готового аддона

Создайте проект командой `weld new hello-world --sdk`. Замените `src/index.ts` кодом ниже, соберите аддон и выполните `weld_hello` в консоли клиента.

<<< @/../examples/hello-world/src/index.ts
