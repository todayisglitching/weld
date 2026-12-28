<p align="center">
  <img src="website/public/weld-icon.png" alt="Weld — лавандовый куб с золотым сварным швом" width="124" height="124">
</p>

<h1 align="center">Weld</h1>

<p align="center"><strong>Пишите на TypeScript. Выпускайте аддоны Garry's Mod.</strong></p>
<p align="center">Компилятор TypeScript → GLua и CLI в духе Cargo.<br>Готовые Lua-аддоны. Библиотеки подключаются по необходимости.</p>

<p align="center"><code>2.0.0</code> · <code>Node.js 22.18+</code> · <code>Без обязательного рантайма в игре</code></p>
<p align="center"><a href="docs/getting-started.md">Начать разработку</a> · <a href="website/ru/index.md">Документация</a> · <a href="website/ru/cli.md">Команды CLI</a> · <a href="README.md">English</a></p>

## Зачем Weld?

Разрабатывайте аддоны и игровые режимы на TypeScript со строгой типизацией, нативным API Garry's Mod и понятным процессом сборки. Weld компилирует исходники в самостоятельные папки GLua, которые понимает движок. **Никаких Node.js, TypeScript, установленного Weld или изменений движка на игровом сервере и у игроков.**

| | |
| :--- | :--- |
| **Нативный код по умолчанию** | Обычный TypeScript компилируется без обязательного managed SDK и загрузчика рантайма. |
| **Разделение сторон** | Серверные, клиентские и общие модули анализируются при сборке; код другой стороны не попадает в её бандл. |
| **Удобные зависимости** | Локальные и Git-библиотеки, рабочие пространства, `Weld.toml`, `Weld.lock` и офлайн-сборка по lock-файлу. |
| **Инструменты для редактора** | Задачи Zed и VS Code, диагностика типов, сопоставление ошибок Lua с TypeScript, отслеживание изменений и установка. |

<a id="install-from-a-checkout"></a>

## Быстрый старт

**Компьютер разработчика:** Node.js 22.18+, pnpm и Git. Установите `luac5.1` или `luajit` для релизных сборок и проверок. Garry's Mod понадобится только для проверки результата в игре.

В каталоге исходников Weld:

```sh
pnpm install --frozen-lockfile
pnpm add -g .
weld --version
```

Создайте и соберите первый нативный аддон:

```sh
weld new my-addon
cd my-addon
weld build --release
```

По умолчанию `src/index.ts` содержит обычный TypeScript со знакомым API GLua:

```ts
print("my-addon ready")
concommand.Add("my-addon", () => print("Hello from my-addon!"))
```

Код можно разделить по файлам `*.server.ts` и `*.client.ts`, а общие модули использовать с обеих сторон. Подробнее об импортах и декораторах в [правилах разделения](website/ru/realms.md).

```text
dist/my-addon/
├── addon.json
└── lua/
    ├── autorun/weld_my-addon.lua
    └── weld_my-addon/
        ├── client.lua
        └── server.lua
```

Скопируйте `dist/my-addon` в `garrysmod/addons` игры или сервера. Либо укажите каталог, чтобы Weld отслеживал изменения, пересобирал и устанавливал аддон:

```sh
weld dev --addons-dir /path/to/garrysmod/addons
```

Эта команда подходит и для смонтированной папки `addons` в Docker. При ошибке сборки Weld сохраняет последнюю успешную версию и не перезаписывает чужие или вручную изменённые папки. У Auto Refresh есть ограничения: успешная пересборка не гарантирует обновления кода на уже подключённом клиенте.

<details>
<summary>Установка из локального npm-архива</summary>

В каталоге исходников Weld после установки зависимостей:

```sh
npm pack
npm install -g weld-gmod-2.0.0.tgz
weld --version
```

Установка из архива проверена офлайн. Это не означает публикацию в открытом реестре.
</details>

## Подключайте только нужные возможности

Weld является компилятором и CLI, а не фреймворком для конкретного RP-режима. Дополнительный SDK удобен для управляемых команд, хуков, очистки ресурсов, внедрения зависимостей, сети и интерфейсов. Нативному аддону он не нужен.

```sh
weld new managed-addon --sdk
cd managed-addon
weld add weld-network
weld add weld-ui
weld tree
weld build --release
```

Например, шаблон с SDK позволяет поприветствовать игрока с помощью типизированного серверного хука:

<!-- weld-check -->
```ts
import { Addon, Hook, Logger, Server, type Player } from "@weld/core"

@Addon({ name: "my-addon" })
export class Main {
  onStart() { Logger.info("my-addon ready") }

  @Server()
  @Hook("PlayerInitialSpawn")
  welcome(player: Player) {
    player.chat("Welcome from Weld!")
  }
}
```

Компилятор преобразует `player.chat(...)` непосредственно в `player:ChatPrint(...)` на GLua. Код управляемой регистрации генерируется только при необходимости.

| Дополнительный пакет | Что предоставляет |
| :--- | :--- |
| `weld-core` | [Типизированные хуки](website/ru/hooks.md), декораторы, [сервисы и DI](website/ru/services.md), методы игрового режима |
| `weld-network` | [Типизированная сеть и RPC](website/ru/network.md), проверка данных и ограничение частоты |
| `weld-drawing` · `weld-ui` | [HUD, отрисовка, 3D2D и Derma](website/ru/ui.md) |
| `weld-store` | [Серверные миграции и транзакции SQLite](website/ru/storage.md) |
| `weld-config` · `weld-i18n` | Проверяемые JSON-настройки оператора и типизированная локализация ([пример конфигурации](examples/config/src/index.ts)) |
| Независимые библиотеки | [Дополнительные интеграции CAMI, MySQLOO и DarkRP](libraries/README.md) |

Используйте и собственные библиотеки: `weld add ../my-library` подключит локальный проект, а Git-зависимость можно привязать к выбранной ревизии. Храните `Weld.lock` вместе с манифестами. При заполненном кэше используйте `weld build --locked --offline`. Подробнее в [руководстве по пакетам](website/ru/packages.md).

## Рабочий процесс

| Команда | Что делает |
| :--- | :--- |
| `weld new` / `init` | Создаёт проект аддона, режима, библиотеки или плагина |
| `weld build` / `check` | Собирает или проверяет без записи выходного аддона |
| `weld dev` / `watch` | Пересобирает после изменений; `dev` также может устанавливать |
| `weld add` / `remove` / `update` / `tree` | Управляет зависимостями и показывает их граф |
| `weld test` / `doctor` | Запускает тесты проекта и проверяет инструменты |
| `weld inspect` / `map-error` | Показывает типы и сопоставляет строки Lua с исходниками TS |

Большие клиентские бандлы разбиваются по модулям на Lua-файлы не более 64 000 байт. Если один модуль сам превышает предел, разделите его вручную. Сборка для разработки сохраняет карты исходников, а `weld build --release --keep-maps` создаёт закрытый архив карт для `weld map-error --build-id`.

## Изучите примеры

| Пример | Что попробовать |
| :--- | :--- |
| [Hello world](examples/hello-world/src/index.ts) | Запуск аддона и консольная команда |
| [Modern HUD](examples/modern-hud/src/index.ts) | Здоровье, броня, патроны и масштабирование отрисовки |
| [Derma panel](examples/derma-panel/src/index.ts) | Типизированный UI, виртуальные списки и таблица игроков |
| [Network v2](examples/net-v2/src/index.ts) | Типизированные двоичные сообщения |
| [Minimal gamemode](examples/minimal-gamemode/src/index.ts) | Игровой режим на основе Sandbox |
| [Shared library](examples/shared-library/src/index.ts) | Повторное использование TypeScript между пакетами |

В репозитории 16 проектов рабочего пространства. Соберите их все командой `pnpm examples` из корня репозитория.

## Состояние версии 2.0

**Проверено локально:** в 2.0.0 компилятор независим от обязательного SDK. В актуальных отчётах зафиксированы 212 успешных тестов и сборка 16 релизных проектов с `--locked --offline`. В более ранней приёмке 2.0 чистый клиент Garry's Mod загрузил и выполнил бандлы до 5,07 МБ; проверка повторилась после смены карты. В тесте участвовал один человек и ни одного бота; проверялись нативные и managed-команды, Derma и клиент-серверный RPC.

Это проверки сборки, пакетов и отдельных сценариев движка, не тест нагрузки на 64/128 игроков и не обещание бесшовного hot reload. Weld не предоставляет публичного реестра пакетов, полного tree shaking или изоляции Lua-кода во время выполнения. Точные условия см. в [заметках о версии 2.0](docs/release-notes-2.0.md), [отчёте о проверке](tests/acceptance/universal/live-result.md) и [ограничениях](docs/limitations.md).

## Документация

- **Изучение:** [Быстрый старт](website/ru/start.md) · [Клиент и сервер](website/ru/realms.md) · [Типы GMod](docs/bindings.md)
- **Сборка:** [CLI](website/ru/cli.md) · [Пакеты и рабочие пространства](website/ru/packages.md) · [Архитектура](docs/architecture.md)
- **Справочник:** [Безопасность и доверие](docs/security.md) · [Стабильность](docs/stability.md) · [Дорожная карта](docs/roadmap.md)
- **Язык:** [English guides](website/index.md) · [Руководства на русском](website/ru/index.md)

Для разработки самого Weld используйте `pnpm check` и `pnpm test`. Сборка парных EN/RU-руководств: `pnpm --dir website install --frozen-lockfile` и `pnpm docs:build`. Для редактирования на лету используйте `pnpm docs:dev`.

## Лицензия

Собственные код и документация Weld распространяются на условиях [MIT](LICENSE), copyright 2026 `todayisglitching`. У сторонних зависимостей и включённого стороннего кода сохраняются их лицензии и уведомления, включая [CAMI](libraries/cami/README.md).

Вы выбираете лицензию своего аддона самостоятельно. Если распространяете сгенерированный результат с кодом вспомогательных функций Weld или TypeScriptToLua, сохраните применимые уведомления об авторских правах и условиях разрешения.

<p align="center"><sub>Weld · Инструменты разработчика аддонов Garry's Mod.</sub></p>
