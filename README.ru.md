# Forge 0.4 — быстрый старт для Arch Linux и Zed

Forge компилирует TypeScript в обычный самостоятельный аддон Garry's Mod:
отдельные GLua-бандлы для сервера и клиента, без Node.js и без доработки
движка в готовом аддоне. Node.js нужен только разработчику во время сборки.

Это выпуск Forge 0.4. Английская документация: [README.md](README.md) и [docs/](docs/).

## Установка

```fish
sudo pacman -S --needed nodejs pnpm git lua51 luajit
```

Склонируйте или скопируйте checkout Forge и установите CLI:

```fish
cd /путь/к/forge
pnpm install
pnpm add -g .
forge --version
```

Если команда `forge` не найдена, выполните `pnpm setup` один раз и
перезапустите fish. Без глобальной установки можно запускать
`node /путь/к/forge/bin/forge.mjs <команда>`.

## Первый аддон

```fish
forge new my-addon
cd my-addon
forge build --release
```

`forge new` создаёт `Forge.toml`, `src/index.ts`, `tsconfig.json`, а также
`.zed/settings.json` и `.zed/tasks.json`. Основной файл проекта —
`Forge.toml`; TypeScript-настройки и задачи редактора генерируются
автоматически.

Откройте проект в Zed:

```fish
zed .
```

Языковой сервер TypeScript (vtsls) сразу видит `@forge/core`,
`@forge/network`, `@forge/drawing` и локальные зависимости. В меню задач
Zed есть `Forge: build`, `Forge: dev`, `Forge: check`, `Forge: test`.
Форматирование обеспечивает встроенная интеграция Zed с Prettier.
Для работы задач `forge` должен быть в `PATH`.

## Сборка и установка в Garry's Mod

```fish
set -x GARRYSMOD "$HOME/.local/share/Steam/steamapps/common/GarrysMod/garrysmod"
mkdir -p "$GARRYSMOD/addons"
forge build --release
forge dev --addons-dir "$GARRYSMOD/addons"
```

Путь также можно записать в `Forge.toml`:

```toml
[dev]
addons-dir = "/home/alex/.local/share/Steam/steamapps/common/GarrysMod/garrysmod/addons"
```

или задать переменной `FORGE_ADDONS_DIR`. Без пути сборка всё равно работает,
просто файлы не копируются. `forge dev` следит за исходниками, зависимостями
и ассетами, пересобирает проект и обновляет файлы аддона. Если компиляция
упала, последняя удачная сборка и установленный аддон не изменяются.
Это не полноценный Hot Reload: ограничения Auto Refresh описаны в
[docs/limitations.md](docs/limitations.md).

Запустите игру, включите аддон и проверьте его в Garry's Mod. Готовая папка
`dist/my-addon` является обычным аддоном; её можно скопировать в
`addons` вручную.

Проверьте окружение и проект:

```fish
forge doctor
forge check
forge test
```

## Примеры

В репозитории есть готовые проекты в `examples/`:

- `hello-world` — команда и сообщение при запуске;
- `welcome` — приветствие игрока при `PlayerInitialSpawn`;
- `modern-hud` — полноценный HUD (здоровье, броня, патроны, оружие);
- `shared-library` — библиотека, подключаемая как path-зависимость;
- `economy` и `shop` — сервис баланса и магазин с сетевой покупкой;
- `minimal-gamemode` — игровой режим на базе sandbox.

Собрать всё одной командой:

```fish
cd /путь/к/forge
pnpm examples
```

Установить Modern HUD:

```fish
cp -r examples/modern-hud/dist/modern-hud "$GARRYSMOD/addons/"
```

После запуска игры проверьте полное и низкое здоровье, броню, оружие,
пустой магазин, смерть и смену разрешения.

## Что уже работает

- `@Addon`, `@Gamemode`, `@Service`, `@Hook`, `@Client`, `@Server`,
  `@Shared`, `@Command`, `@Optional`, `@Inject`;
- разделение клиента, сервера и общего кода по папкам, суффиксам файлов и
  декораторам, с физическим исключением чужого кода из бандла;
- зависимости path и Git, транзитивные зависимости, lock-файл, workspace,
  `--locked` и `--offline`, локальный кэш;
- 267 типизированных хуков GMod с realm-проверками, типами аргументов и возвратов. Все хуки с несколькими возвращаемыми значениями теперь смоделированы: верните `multi(...)` из `@forge/core`; `@Hook` и `Hooks.add` распакуют кортеж в настоящие множественные return, а пустой return остаётся passive. Сырой `hook.Add` не оборачивается, поэтому для таких хуков используйте `@Hook` или `Hooks.add`;
- типизированные сети, Drawing, DI и жизненный цикл; в 0.4 сети для малых
  схем генерируют специализированные чтение/запись, а `Signal` использует
  быстрый путь in-place вне emit и copy-on-write во время emit;
- GMod-геттеры доступны и как свойства, и как вызовы (`player.Nick` → `player:Nick()`);
- плагинный ABI 2 с запуском по зависимостям. ABI 2 теперь несёт метаданные
  опциональных зависимостей и детерминированный порядок для опциональных
  provider-to-provider зависимостей; при цикле опциональных ожиданий порядок
  разрешается по sequence регистрации. Старые бандлы с четырьмя аргументами
  сохраняют прежнее поведение, семантика required-зависимостей не изменилась.
  ABI 1 не поддерживается, плагины 0.2 нужно пересобрать; 0.3-бандлы ABI 2
  остаются совместимыми по ABI;
- варнинги компилятора для неоднозначных мест и `forge inspect file:line:column`
  для просмотра типа и realm в позиции исходника;
- расширенный типизированный API (`Player`, `Entity`, `Weapon`, `Vector`,
  `Angle`, `VMatrix`, мульти-возвраты методов и т.д.);
- Zed-задачи, автодополнение и переход к определениям.

## Ограничения и статус

- Серверная часть проверена в реальном Garry's Mod (LinuxGSM Docker Compose,
  `gm_construct`, sandbox): аддоны загрузились без Lua-ошибок, сработали
  запуск, DI, консольная команда, таймеры, хуки для бота
  (`PlayerInitialSpawn`, `PlayerSpawn`, `PlayerSay`, `EntityTakeDamage`) и
  accessors `Player.IsBot`/`Player.Team`. Отдельно проверена цепочка
  ABI 2 из трёх независимых плагинов A → B → C, загруженных в обратном
  порядке: сервисы стартовали по зависимостям. Клиентскую часть владелец
  проекта проверял вручную в реальном клиенте (до 0.4); автоматического
  клиентского e2e в репозитории пока нет. Эти живые проверки относятся к
  сборкам 0.2/0.3; для 0.4 новых живых проверок Garry's Mod не проводилось.
  Подробности — в [docs/limitations.md](docs/limitations.md).
- Публичного registry, TSX, полноценного tree shaking, динамической
  репликации и настоящего Hot Reload в 0.4 нет.
- Плагинный ABI 1 удалён: старые скомпилированные плагины (0.2) нужно
  пересобрать для совместной работы с 0.4-аддонами.
- Размер клиентского бандла ограничен консервативной проверкой в 64 КБ.
  В 0.4 сгенерированный клиентский бандл бенчмарка вырос до 33 266 байт
  (bootstrap — 9 598 байт) ради более быстрых путей `Signal` и сети, но
  по-прежнему ниже предела.
- Интерфейсы TypeScript стираются: для внешних сервисов используются
  типизированные контракты и строковые токены с версией.

Подробности: [архитектура](docs/architecture.md),
[CLI](docs/cli.md), [режимы client/server/shared](docs/realms.md),
[DI и плагины](docs/dependency-injection.md),
[ограничения](docs/limitations.md),
[план 0.5–1.0](docs/roadmap.md).
