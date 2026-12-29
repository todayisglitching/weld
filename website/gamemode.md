# Gamemodes

A gamemode is another output type of the compiler, not a different framework. Start from the sandbox-derived example; select the base intentionally and build your own gameplay rules.

## Create a mode

```sh
weld new my-mode --type gamemode
cd my-mode
```

Add this optional table to `Weld.toml`. Install the base separately. Both loaders inherit the same base. Omitted values default to `sandbox`, the package name and `other`.

```toml
[gamemode]
base = "sandbox"
title = "My Mode"
category = "other"
```

## Spawn a player

Replace `src/index.ts` with the minimal example. The loadout hook grants weapons. The join hook sends a welcome message.

::: details Source: index.ts
<<< @/../examples/minimal-gamemode/src/index.ts
:::

Run `weld build --release`. Look under `dist/my-mode/gamemodes/my_mode/` for the descriptor and loaders. For a full round loop explore `examples/arena`. Its scores live in memory.

## GM methods and operator settings

`@GameMethod("PlayerLoadout")` overrides the GM table; `@Hook` adds a separate listener. The override receives `GameBase<"PlayerLoadout">` as its first argument. Call it explicitly with the player when base behavior is wanted. An external hook returning a value can still preempt the GM method. External deferred services are not allowed in an override bundle.

Optional `weld-config = "2.1"` validates server DATA JSON through `Config.read`; `weld-i18n = "2.1"` provides typed phrase dictionaries and RU/EN plural forms. See the repository `docs/gamemode-methods.md`.

## Player classes in Sandbox

Register the class in both realms in shared `src/index.ts`. Call `spawnPlayerClass` once inside the server's `PlayerSpawn` override. It selects the class and forwards the player and map transition flag to the base gamemode. Calling `_base` here would restore `player_sandbox`.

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

The empty `Loadout` disables the default weapons. Use a server-side `@GameMethod("PlayerLoadout")` to grant your own. Other methods inherit from `player_sandbox`. Use object method syntax to receive Lua's `self` and access the player through `this.Player`.
