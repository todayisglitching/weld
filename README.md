# Forge 0.4.1 — TypeScript for Garry's Mod

Forge compiles a TypeScript project into an ordinary, self-contained Garry's Mod
addon. The server and client receive separate GLua bundles; players and server
owners do not need Node.js, TypeScript, a custom interpreter or any engine
modification. Node.js is only a build-time tool.

This is the Forge 0.4.1 release. It is delivered as a source checkout, not as an
npm release. 0.4.1 adds Git history, the automated engine acceptance stand and
the first completed 0.4 server run; it adds no user-facing language features. The Russian quick start for Arch Linux and Zed is in
[README.ru.md](README.ru.md).

## What is in the box

- `forge` CLI: new project, init, build, release build, check, dev/watch,
  inspect, test, clean, doctor, and Cargo-style path/Git dependencies with
  `add`, `remove`, `update`, `tree`, lockfile, workspace, `--locked` and
  `--offline`.
- TypeScript compiler front end built on TypeScript 5.9.3 and TypeScriptToLua
  (TSTL) 1.34.0. Classes, interfaces, generics, enums, inheritance, abstract
  classes, access modifiers, parameter properties, decorators and strict null
  checks are type-checked by TypeScript and translated by TSTL.
- Realm separation for `client`, `server` and `shared`, both by folders/suffixes
  and by `@Client`, `@Server` and `@Shared` decorators on classes and methods.
  Code assigned to the server realm (files, classes or methods) is physically
  absent from the client file, and client-realm code from the server file;
  shared code is shipped to both and is not split by runtime `if` checks.
- A small Runtime with plugin ABI 2, dependency-ordered multi-pass startup,
  compile-time generated registration, lifecycle cleanup, commands, timers,
  logger and constructor dependency injection. ABI 2 carries optional-dependency
  metadata and deterministic ordering for optional provider-to-provider
  dependencies; optional cycles fall back to registration sequence. The
  runtime accepts an optional fifth argument so older four-argument bundles
  keep legacy behavior. Required-dependency semantics and diagnostics are
  unchanged. Forge 0.4 emits only ABI 2; plugins compiled with Forge 0.2
  (ABI 1) must be rebuilt, while 0.3 ABI 2 bundles keep the same ABI.
- 267 typed GMod hooks from the GMod Wiki (2D/3D rendering, player, entity,
  weapon, vehicle, chat, input, networking, gamemode and menu events), with
  per-hook realms, typed arguments/returns, and declaration-merging support for
  custom hooks. All multi-return hooks are modeled. Return
  `multi(...)` from `@forge/core`; `@Hook` and `Hooks.add` unpack the tuple into
  real Lua multiple returns, and returning nothing is passive. Raw native
  `hook.Add` is not wrapped, so use `@Hook` or `Hooks.add` for multi-return
  hooks. See [docs/hooks.md](docs/hooks.md).
- GMod getters work as properties or calls (`player.Nick` and `player.Nick()`
  both lower to `player:Nick()`).
- Non-fatal compiler warnings for uncertain analysis (SDK methods used as
  values, `any`/`unknown` casts erasing SDK metadata, non-literal hook events,
  shared handlers for realm-specific hooks, untyped hook parameters and
  runtime `SERVER`/`CLIENT` branches in shared code), plus
  `forge inspect file:line:column` to print the type checker's view of a source
  position and the inferred realm.
- An expanded typed Garry's Mod SDK: Player, Entity, Weapon, Vehicle, NPC,
  Panel, Vector, Angle, Color, VMatrix, hook argument objects, hooks, timers,
  console commands, chat, drawing, surface, materials, fonts, input, basic
  networking and gamemode support. See
  [docs/bindings.md](docs/bindings.md). Native aliases are lowered to direct
  calls (`player.health` becomes `player:Health()`); GMod multi-return methods
  such as `GetBonePosition`, `GetDamping`, `ToHSV` and `Panel:GetSize` use
  TSTL multi-return tuple types.
- Binary typed networking over `net` with validation, per-sender rate limits,
  direction checks and range bounds. Forge 0.4 specializes generated readers
  and writers for common small schemas while retaining every bound and
  rate-limit check.
- `Signal` uses an in-place fast path outside emits and copy-on-write during
  emits, with the same public semantics.
- A compact immediate-mode Drawing module and a complete Modern HUD example.
- Thirteen buildable examples, four project templates, Zed/VS Code-friendly
  generated settings, tests, benchmarks and documentation.

## Requirements

- Node.js 22.18 or newer (verified with 22.18.0 and 26.13.1)
- pnpm (tested with 12.23.0)
- Git, for Git dependencies
- Lua 5.1 or LuaJIT for `forge test`, Lua syntax checks and benchmarks
- Garry's Mod for in-game validation

No dependency is needed at runtime inside Garry's Mod.

## Install from a checkout

Run these commands in the Forge source checkout:

```sh
pnpm install
pnpm add -g .
forge --version
```

`pnpm add -g .` installs the local checkout globally and links the `forge`
binary. If the pnpm global bin directory is not on your `PATH`, run
`pnpm setup` once and open a new shell. Without a global install you can run
`node /path/to/forge/bin/forge.mjs <command>` from anywhere. On Arch Linux:

```sh
sudo pacman -S --needed nodejs pnpm git lua51 luajit
```

For development inside the checkout, `pnpm examples` rebuilds every example in
release mode, `pnpm test` runs the test suite and `pnpm check` type-checks the
Forge sources.

## First addon

```sh
forge new my-addon
cd my-addon
forge build --release
```

The generated project contains `Forge.toml`, `src/index.ts`, `tsconfig.json`
and `.zed/settings.json`/`.zed/tasks.json`. The default entry is a typed
server hook:

```ts
import { Addon, Hook, Logger, Server, type Player } from "@forge/core"

@Addon({ name: "my-addon" })
export class Main {
  onStart() { Logger.info("my-addon ready") }

  @Server()
  @Hook("PlayerInitialSpawn")
  welcome(player: Player) {
    player.chat("Welcome from Forge!")
  }
}
```

`player.chat` is not a Lua wrapper: the compiler lowers it to
`player:ChatPrint(...)`. See [docs/drawing.md](docs/drawing.md),
[docs/networking.md](docs/networking.md) and
[docs/dependency-injection.md](docs/dependency-injection.md) for the more
complete APIs.

## Build and deploy

The output is an ordinary addon folder:

```
dist/my-addon/
  addon.json
  lua/
    autorun/forge_my-addon.lua
    forge_my-addon/client.lua
    forge_my-addon/server.lua
```

Copy it to `garrysmod/addons`, or let Forge do that with an explicit path:

```sh
# Arch Linux + Steam; adjust the path if your Steam library is elsewhere.
GARRYSMOD="$HOME/.local/share/Steam/steamapps/common/GarrysMod/garrysmod"
forge dev --addons-dir "$GARRYSMOD/addons"
```

The addons directory may also be set in `Forge.toml` under `[dev]`
(`addons-dir = "..."`) or through `FORGE_ADDONS_DIR`. If no path is configured,
the build still works and no files are copied. Deployment refuses to overwrite
an unmanaged or edited addon folder. `forge dev` keeps the last successful
build and deployment when compilation fails and watches source files,
dependencies and assets. It does not implement a full hot reload: see
[docs/limitations.md](docs/limitations.md) for the Auto Refresh caveats.

A gamemode project builds into `gamemodes/<name>/...` instead. A library
project has no addon loader and is bundled into projects that depend on it.

## Editor setup

Open the generated project in Zed (`zed .`). Zed ships TypeScript support via
vtsls; the generated `tsconfig.json` maps `@forge/core`, `@forge/network`,
`@forge/drawing` and every direct dependency, so completion, go-to-definition
and diagnostics work without hand editing. Zed's Prettier integration provides
formatting. The generated `.zed/tasks.json` has Build, Dev, Check and Test
tasks that call `forge` with the worktree root as the working directory. Use
the tasks after `forge` is installed on `PATH` (see above). Standard VS Code
also works because the generated `tsconfig.json` is an ordinary TypeScript
project.

## Commands

| Command | Purpose |
| --- | --- |
| `forge new <name> [--type addon\|gamemode\|library\|plugin]` | Create a project |
| `forge init [--name <name>] [--type <type>]` | Add Forge to an existing directory |
| `forge add <path\|url> [--git <url>] [--rev <rev>]` | Add a path or Git dependency |
| `forge remove <name>` | Remove a dependency |
| `forge install` | Resolve and lock; build and deploy when an addons path is set |
| `forge update` | Re-resolve moving Git references |
| `forge tree` | Print the resolved dependency graph |
| `forge build [--release]` | Compile the addon |
| `forge check` | Full analysis and emission validation without writing dist |
| `forge dev` / `forge watch` | Watch and rebuild; `dev` also deploys |
| `forge test` | Build, validate Lua syntax and run project tests |
| `forge clean` | Remove generated output owned by Forge |
| `forge doctor` | Check Node, Git, Lua, SDK packages and project files |
| `forge inspect <file>:<line>:<column>` | Ask the TypeScript checker about a source position |
| `forge --version`, `forge --help` | Version and usage |

Common flags: `--release`, `--locked`, `--offline`, `--addons-dir <path>`,
`--no-color`. See [docs/cli.md](docs/cli.md) for exact semantics, exit codes and
deployment safety.

## Examples

Every example builds together with `pnpm examples` from the repository root:

| Example | What it demonstrates |
| --- | --- |
| [hello-world](examples/hello-world/src/index.ts) | Addon startup log and a client console command |
| [welcome](examples/welcome/src/index.ts) | Server join hook and a path library import |
| [modern-hud](examples/modern-hud/src/index.ts) | Health, armor, ammo, weapon name, smoothing, cached fonts and HUD replacement |
| [shared-library](examples/shared-library/src/index.ts) | A library used through `path` |
| [economy](examples/economy/src/index.ts) | A plugin service implementing a balance contract |
| [shop](examples/shop/src/index.ts) | Typed network purchase, optional Economy injection, rollback and server validation |
| [minimal-gamemode](examples/minimal-gamemode/src/index.ts) | A sandbox-derived gamemode with a loadout hook |
| [hook-showcase](examples/hook-showcase/src/index.ts) | Typed PlayerSay, EntityTakeDamage, PlayerLoadout and HUDShouldDraw hooks |
| [sent](examples/sent/src/index.ts) | A scripted entity with server `Use`, networked state and a client method |
| [swep](examples/swep/src/index.ts) | A weapon with server `PrimaryAttack`, clip state and fire rate |
| [config](examples/config/src/index.ts) | A replicated ConVar plus JSON config persisted in the data folder |
| [net-v2](examples/net-v2/src/index.ts) | Networking v2: float, bool, Vector, Angle and a bounded array |
| [derma-panel](examples/derma-panel/src/index.ts) | Typed DFrame/DLabel/DButton and a custom registered panel |

The Economy/Shop pair is two independently built addons. Install both addon
folders, or install Shop alone to see graceful degradation without Economy.

## Validation status

- 106 automated tests pass (`pnpm test`). The suite covers compiler and realm
  analysis, realm markers in emitted GLua,
  `forge check` emission/asset validation, package
  resolution with a local Git repository, lockfile/offline behavior, ABI 2
  dependency-ordered plugin startup (including provider-on-provider chains,
  reverse load order, missing/optional/versioned dependencies, duplicate
  providers and pending-startup cancellation), timer/hook ownership and DI
  lifecycle (including inherited constructors), typed hook signatures and
  custom HookMap augmentation, multi-return hook lowering, Lua 5.1/LuaJIT
  execution of the generated examples against a mock GMod API, expanded
  bindings and realm tags, the
  warning diagnostics and `forge inspect`, networking bounds and rate limits,
  networking v2 (float/bool/Vector/Angle/bounded arrays, mock JS and compiled
  Lua 5.1/LuaJIT round trips), everyday API bindings (ConVar/file/util/sound/
  Derma lowering and realm tags, mock Lua execution), CLI templates/init/doctor,
  tsconfig migration and release reproducibility.
- Standalone benchmarks are recorded in [docs/performance.md](docs/performance.md).
  Forge 0.4 trades some generated Lua size for faster Signal and network paths:
  the benchmark client grew to 33,266 bytes while remaining below the 64 KB
  guard, and the bootstrap grew by 3,440 bytes to 9,598 bytes.
- Server-side live checks passed on a LinuxGSM Docker Compose Garry's Mod
  server (map `gm_construct`, sandbox, port 27015). The Forge 0.4.1 run uses
  the repeatable `pnpm acceptance` stand: it builds a temporary workspace with
  three independently built plugin providers, deploys them under temporary
  `forge-acc-*` names in reverse load order, restarts the server, waits for
  boot and parses the console log. It verified the A→B→C ABI 2 dependency chain
  with provider-on-provider injection, bundled DI plus an optional external
  service, a server `@Command`, a timer, bot-driven `PlayerInitialSpawn`, a
  `PlayerSay` call through the engine dispatcher, a multi-return
  `CheckPassword` hook, and engine network-string registration. No Lua errors
  were logged; the temporary addons were removed and the server restarted
  clean. The owner's `test-addon` and `modern-hud` were backed up under
  `$HOME/Servers/gmod/backup-forge/2026-12-25/`, rebuilt from source with
  Forge 0.4 and redeployed; both load without Lua errors. Bots cannot send
  network payloads, so real client/server traffic remains unverified. Earlier
  0.2/0.3 server checks covered additional accessors, `EntityTakeDamage` and
  reverse-order ABI startup.
- Client-side live behaviour has been validated manually by the project owner
  in Garry's Mod; that manual validation predates 0.4, and no new client live
  checks were run for this release. This checkout has no automated client-side
  engine harness for HUD rendering, AddCSLuaFile delivery, real network traffic
  or Auto Refresh; those remain manual checks. The [limitations](docs/limitations.md)
  file separates these facts and contains the checklist.

## Documentation

- [Getting started](docs/getting-started.md)
- [Architecture and design decisions](docs/architecture.md)
- [CLI guide](docs/cli.md)
- [Realm rules](docs/realms.md)
- [Packages, workspaces and resolution](docs/packages.md)
- [Dependency injection and plugins](docs/dependency-injection.md)
- [Networking](docs/networking.md)
- [Drawing and HUDs](docs/drawing.md)
- [Hooks reference](docs/hooks.md)
- [Performance measurements](docs/performance.md)
- [Limitations](docs/limitations.md)
- [Bindings reference](docs/bindings.md)
- [Roadmap for 0.5–1.0](docs/roadmap.md)

## Main limitations at a glance

No public registry, no TSX renderer, no full tree shaking, no hot reload, no
runtime class reflection, and no automatic object replication. HookMap covers
267 hooks, including the multi-return hooks; raw `hook.Add` is not wrapped.
Forge 0.4 emits plugin ABI 2 only; plugins built with 0.2 (ABI 1) must be
rebuilt. The warnings and `forge inspect` are debugging aids, not a proof of
realm safety. The client bundle has a conservative 64 KB guard, and 0.4's
specialized code grows generated Lua; split a very large client addon when you
hit it. The complete list is in [docs/limitations.md](docs/limitations.md).
