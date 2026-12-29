# Игровые режимы

Игровой режим — другой тип результата компилятора, а не отдельный фреймворк. Начните с примера на основе Sandbox; явно выбирайте базовый режим и создавайте собственные правила игры.

## Создание режима

```sh
weld new my-mode --type gamemode
cd my-mode
```

Добавьте в `Weld.toml` необязательную таблицу. Базовый режим установите отдельно. Оба загрузчика используют одну базу. Значения по умолчанию — `sandbox`, имя пакета и `other`.

```toml
[gamemode]
base = "sandbox"
title = "My Mode"
category = "other"
```

## Появление игрока

Замените `src/index.ts` минимальным примером. Один хук выдаёт оружие, второй приветствует игрока при входе.

::: details Исходник: index.ts
<<< @/../examples/minimal-gamemode/src/index.ts
:::

Выполните `weld build --release`. Описание и загрузчики появятся в `dist/my-mode/gamemodes/my_mode/`. Полный цикл раунда показан в `examples/arena`. Очки хранятся в памяти.

## Методы GM и настройки

`@GameMethod("PlayerLoadout")` заменяет метод GM, `@Hook` добавляет отдельный обработчик. Первым параметром приходит `GameBase<"PlayerLoadout">`; вызовите его с игроком, если нужно поведение базового режима. Внешний хук, вернувший значение, по-прежнему может не допустить вызов GM. Отложенные внешние сервисы в таком бандле запрещены.

`weld-config = "2.1"` подключает строгий серверный `Config.read` для DATA JSON; `weld-i18n = "2.1"` — типизированный словарь и формы множественного числа RU/EN. Подробнее в `docs/gamemode-methods.md`.

## Класс игрока в Sandbox

В общем `src/index.ts` зарегистрируйте класс в обеих средах. В серверном `PlayerSpawn` вызовите `spawnPlayerClass` один раз. Он назначает класс и передаёт игрока и флаг перехода между картами в `base`. Вызов `_base` здесь вернул бы игроку класс `player_sandbox`.

```ts
import { Gamemode, GameMethod, Server, spawnPlayerClass, type GameBase, type Player } from "@weld/core"

player_manager.RegisterClass("player_rp", {
  DisplayName: "Citizen",
  WalkSpeed: 175,
  RunSpeed: 300,
  Loadout() {},
}, "player_sandbox")

@Gamemode({ name: "City" })
export class City {
  @Server() @GameMethod("PlayerSpawn")
  spawn(_base: GameBase<"PlayerSpawn">, player: Player, transition: boolean) {
    spawnPlayerClass(player, "player_rp", transition)
  }
}
```

Пустой `Loadout` отключает стандартную выдачу оружия. Для собственной выдачи используйте серверный `@GameMethod("PlayerLoadout")`. Остальные методы наследуются от `player_sandbox`. В методах класса игрок доступен через `this.Player`. Используйте обычные методы объекта, чтобы Lua передал `self`.
