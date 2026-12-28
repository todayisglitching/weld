# Weld 2.0 — TypeScript for Garry's Mod

[English guides](website/index.md) · [Руководства на русском](website/ru/index.md)

## Documentation site

From the checkout run `pnpm --dir website install --frozen-lockfile` once.
Use `pnpm docs:dev` for live editing or `pnpm docs:build` followed by
`pnpm docs:preview` for the static site at `http://localhost:4173/weld/`.
Keep the English and Russian page names and example includes paired.
The Documentation workflow builds on pushes and pull requests. Only a
default-branch push or manual run on that branch publishes to GitHub Pages.
The published paths are `/weld/` and `/weld/ru/`.

## Overview

Weld compiles a TypeScript project into an ordinary, self-contained Garry's Mod
addon. Weld is independent of every gamemode, including DarkRP. The base compiler
and CLI require no managed runtime; decorators and libraries are optional.
The server and client receive separate GLua bundles; players and server
owners do not need Node.js, TypeScript, a custom interpreter or any engine
modification. Node.js is only a build-time tool.

The CLI version is 2.0.0. This release focuses on an independent
TypeScript→GLua compiler and Cargo-style CLI: native projects have no
mandatory SDK/runtime, while managed decorators and libraries remain
opt-in. The 1.0 manifest/output and managed ABI 2 compatibility contracts
remain intact for existing projects. See [2.0 release notes](docs/release-notes-2.0.md),
[roadmap](docs/roadmap.md) and [Russian quick start](README.ru.md).


## What is in the box

- `weld` CLI: new project, init, build, release build, check, dev/watch,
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
  tree-shaken sections (an addon that uses no DI or external injection ships a
  smaller bootstrap),
  compile-time generated registration, lifecycle cleanup, commands, timers,
  logger and constructor dependency injection. ABI 2 carries optional-dependency
  metadata and deterministic ordering for optional provider-to-provider
  dependencies; optional cycles fall back to registration sequence. The
  runtime accepts an optional fifth argument so older four-argument bundles
  keep legacy behavior. Required-dependency semantics and diagnostics are
  unchanged. Weld emits only ABI 2; plugins compiled with Weld 0.2
  (ABI 1) must be rebuilt, while 0.3 ABI 2 bundles keep the same ABI.
- 267 typed GMod hooks from the GMod Wiki (2D/3D rendering, player, entity,
  weapon, vehicle, chat, input, networking, gamemode and menu events), with
  per-hook realms, typed arguments/returns, and declaration-merging support for
  custom hooks. All multi-return hooks are modeled. Return
  `multi(...)` from `@weld/core`; `@Hook` and `Hooks.add` unpack the tuple into
  real Lua multiple returns, and returning nothing is passive. Raw native
  `hook.Add` is not wrapped, so use `@Hook` or `Hooks.add` for multi-return
  hooks. See [docs/hooks.md](docs/hooks.md).
- GMod getters work as properties or calls (`player.Nick` and `player.Nick()`
  both lower to `player:Nick()`).
- Non-fatal compiler warnings for uncertain analysis (SDK methods used as
  values, `any`/`unknown` casts erasing SDK metadata, non-literal hook events,
  shared handlers for realm-specific hooks, untyped hook parameters and
  runtime `SERVER`/`CLIENT` branches in shared code), plus
  `weld inspect file:line:column` to print the type checker's view of a source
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
  direction checks and range bounds. Weld specializes generated readers
  and writers for common small schemas while retaining every bound and
  rate-limit check.
- `Signal` uses an in-place fast path outside emits and copy-on-write during
  emits, with the same public semantics.
- A compact immediate-mode Drawing module, a reference-pixel HUD context
  (`Ui`), and a complete Modern HUD example.
- HUD, Derma and 3D2D helpers: `@Font`, `@HudPaint`, `@HideHud`, hoistable
  `rgb`/`rgba`, typed `@Panel` Derma windows with tracked cleanup in
  `@weld/ui`, and class-level `@Surface3D` rendering with culling, billboard
  orientation and balanced 3D2D calls.
- Sixteen buildable examples, five project templates, Zed/VS Code-friendly
  generated settings, tests, benchmarks and documentation.

## Requirements

- Node.js 22.18 or newer (verified with 22.18.0 and 26.13.1)
- pnpm (tested with 12.23.0)
- Git, for Git dependencies
- Lua 5.1 or LuaJIT for tests and benchmarks. `weld check` and release builds require `luac5.1` or `luajit`.
- Garry's Mod for in-game validation

No dependency is needed at runtime inside Garry's Mod.

## Install from a checkout

Run these commands in the Weld source checkout:

```sh
pnpm install
pnpm add -g .
weld --version
```

`pnpm add -g .` installs the local checkout globally and links the `weld`
binary. If the pnpm global bin directory is not on your `PATH`, run
`pnpm setup` once and open a new shell. Without a global install you can run
`node /path/to/weld/bin/weld.mjs <command>` from anywhere.

The package is also publishable/installable from a tarball:

```sh
npm pack            # or pnpm pack; prepack builds the compiled CLI layout
npm install -g weld-gmod-2.0.0.tgz
weld --version
```

On Arch Linux:

```sh
sudo pacman -S --needed nodejs pnpm git lua51 luajit
```

For development inside the checkout, `pnpm examples` rebuilds every example in
release mode, `pnpm test` runs the test suite and `pnpm check` type-checks the
Weld sources.

## First addon

```sh
weld new my-addon --sdk
cd my-addon
weld build --release
```

For a minimal native addon with no SDK dependency, just use `weld new my-addon`
(without `--sdk`). It compiles normal TypeScript and native GLua calls;
no managed lifecycle is added unless the code uses it. Add only the libraries
you need with `weld add weld-network`, `weld add weld-ui`, etc.; newly scaffolded
projects require these dependencies to be declared. Native hooks/timers retain
the engine's lifecycle; use optional managed helpers for automatic teardown.

The generated project contains `Weld.toml`, `src/index.ts`, `tsconfig.json`
and `.zed/settings.json`/`.zed/tasks.json`. The default entry is a typed
server hook:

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
    autorun/weld_my-addon.lua
    weld_my-addon/client.lua
    weld_my-addon/server.lua
```

Copy it to `garrysmod/addons`, or let Weld do that with an explicit path:

```sh
# Arch Linux + Steam; adjust the path if your Steam library is elsewhere.
GARRYSMOD="$HOME/.local/share/Steam/steamapps/common/GarrysMod/garrysmod"
weld dev --addons-dir "$GARRYSMOD/addons"
```

The addons directory may also be set in `Weld.toml` under `[dev]`
(`addons-dir = "..."`) or through `WELD_ADDONS_DIR`. If no path is configured,
the build still works and no files are copied. Deployment refuses to overwrite
an unmanaged or edited addon folder. `weld dev` keeps the last successful
build and deployment when compilation fails and watches source files,
dependencies and assets. It does not implement a full hot reload: see
[docs/limitations.md](docs/limitations.md) for the Auto Refresh caveats.

A gamemode project builds into `gamemodes/<name>/...` instead. A library
project has no addon loader and is bundled into projects that depend on it.

## Editor setup

Open the generated project in Zed (`zed .`). Zed ships TypeScript support via
vtsls; the generated `tsconfig.json` maps `@weld/core`, `@weld/network`,
`@weld/store`, `@weld/drawing` and every direct dependency (including `@weld/ui`), so completion, go-to-definition
and diagnostics work without hand editing. Zed's Prettier integration provides
formatting. The generated `.zed/tasks.json` has Build, Dev, Check and Test
tasks that call `weld` with the worktree root as the working directory. Use
the tasks after `weld` is installed on `PATH` (see above). VS Code uses the same TypeScript project. New workspaces include
`.vscode/tasks.json` with the same four tasks. Existing tasks are preserved.

## Commands

| Command | Purpose |
| --- | --- |
| `weld new <name> [--type addon\|gamemode\|library\|plugin] [--sdk]` | Create a project |
| `weld init [--name <name>] [--type <type>] [--sdk]` | Add Weld to an existing directory |
| `weld add <path\|url> [--git <url>] [--rev <rev>]` | Add a path or Git dependency |
| `weld remove <name>` | Remove a dependency |
| `weld install` | Resolve and lock; build and deploy when an addons path is set |
| `weld update` | Re-resolve moving Git references |
| `weld tree` | Print the resolved dependency graph |
| `weld build [--release]` | Compile the addon |
| `weld check` | Full analysis and emission validation without writing dist |
| `weld dev` / `weld watch` | Watch and rebuild; `dev` also deploys |
| `weld test` | Build, validate Lua syntax and run project tests |
| `weld clean` | Remove generated output owned by Weld |
| `weld doctor` | Check Node, Git, Lua, SDK packages and project files |
| `weld inspect <file>:<line>:<column>` | Ask the TypeScript checker about a source position |
| `weld map-error <file>:<line>[:<column>]` | Map a development Lua stack line back to TypeScript |
| `weld --version`, `weld --help` | Version and usage |

Common flags: `--release`, `--locked`, `--offline`, `--addons-dir <path>`,
`--warnings-as-errors`, `--no-color`. See [docs/cli.md](docs/cli.md) for exact
semantics, exit codes and deployment safety.

## Examples

Every example builds together with `pnpm examples` from the repository root:

| Example | What it demonstrates |
| --- | --- |
| [hello-world](examples/hello-world/src/index.ts) | Addon startup log and a client console command |
| [welcome](examples/welcome/src/index.ts) | Server join hook and a path library import |
| [modern-hud](examples/modern-hud/src/index.ts) | Health, armor, ammo and weapon name using `Ui`, `@Font`, `@HudPaint`, `@HideHud` and hoisted colors |
| [shared-library](examples/shared-library/src/index.ts) | A library used through `path` |
| [economy](examples/economy/src/index.ts) | A plugin service implementing a balance contract |
| [shop](examples/shop/src/index.ts) | Typed network purchase, optional Economy injection, rollback and server validation |
| [minimal-gamemode](examples/minimal-gamemode/src/index.ts) | A sandbox-derived gamemode with a loadout hook |
| [hook-showcase](examples/hook-showcase/src/index.ts) | Typed PlayerSay, EntityTakeDamage, PlayerLoadout and HUDShouldDraw hooks |
| [sent](examples/sent/src/index.ts) | A scripted entity with server `Use`, networked state and a client method |
| [swep](examples/swep/src/index.ts) | A weapon with server `PrimaryAttack`, clip state and fire rate |
| [config](examples/config/src/index.ts) | A replicated ConVar plus JSON config persisted in the data folder |
| [net-v2](examples/net-v2/src/index.ts) | Networking v2: float, bool, Vector, Angle and a bounded array |
| [inventory](website/inventory.md) | `weld_f4` opens jobs and model previews. Earn a salary and spend it in the SQLite shop in `weld_inventory`. |
| [derma-panel](examples/derma-panel/src/index.ts) | Typed `@Panel` Derma window, virtual job list, live/128-row stress scoreboard, tracked cleanup and a `@Surface3D` sign |
| [toolbox](examples/toolbox/src/index.ts) | Multi-file addon with automatic client splitting |
| [arena](examples/arena/src/index.ts) | A dogfooding gamemode: round state, DI, ConVars, commands, networking v2, HUD and a Derma panel |

The Economy/Shop pair is two independently built addons. Install both addon
folders, or install Shop alone to see graceful degradation without Economy.

## Validation status

- Run `pnpm test` to verify the checkout. The suite covers compiler and realm
  analysis, realm markers in emitted GLua, HUD lowering and runtime allocation,
  Derma panel registration and mock-engine cleanup, Surface3D hooks/culling/
  error recovery, Surface3D and Derma mock-Lua execution,
  `weld check` emission/asset validation, package
  resolution with a local Git repository, lockfile/offline behavior, ABI 2
  dependency-ordered plugin startup (including provider-on-provider chains,
  reverse load order, missing/optional/versioned dependencies, duplicate
  providers and pending-startup cancellation), timer/hook ownership and DI
  lifecycle (including inherited constructors), typed hook signatures and
  custom HookMap augmentation, multi-return hook lowering, Lua 5.1/LuaJIT
  execution of the generated examples against a mock GMod API, expanded
  bindings and realm tags, the
  warning diagnostics and `weld inspect`, networking bounds and rate limits,
  networking v2 (float/bool/Vector/Angle/bounded arrays, mock JS and compiled
  Lua 5.1/LuaJIT round trips), everyday API bindings (ConVar/file/util/sound/
  Derma lowering and realm tags, mock Lua execution), CLI templates/init/doctor,
  tsconfig migration and release reproducibility.
- Standalone benchmarks are recorded in [docs/performance.md](docs/performance.md).
  Weld 1.0 tree-shakes unused runtime sections: the benchmark client is
  38,536 bytes, the server 4,624 bytes and the total 43,300 bytes, all below
  the 64 KB client guard.
- The root package installs from a tarball: `prepack` builds a compiled CLI
  under `npm-dist` (needed because Node does not strip TypeScript under
  `node_modules`), `tests/package.test.ts` checks the tarball and compiled CLI,
  and a temporary-prefix install was verified with `weld new` and
  `weld build --release`.
- On 2026-12-27 `pnpm acceptance` passed on an isolated Docker copy of the
  LinuxGSM Garry's Mod server with the current checkout. It exercised the
  ABI 2 chain, DI, commands, hooks, timers, native network writes, engine
  bindings, SENT and SWEP. The four temporary addons were removed and the
  test server restarted without Lua errors. See [networking](docs/networking.md)
  for measured Vector and Angle widths. Bots cannot exercise packet reception
  from a real client.
- The owner joined a real Garry’s Mod session and reported that the client
  worked. The exact build and individual scenarios were not recorded. See
  [limitations](docs/limitations.md) for the manual regression checklist
  and the scope of the separate server runs.

## Documentation

- [Getting started](docs/getting-started.md)
- [Architecture and design decisions](docs/architecture.md)
- [CLI guide](docs/cli.md)
- [Realm rules](docs/realms.md)
- [Packages, workspaces and resolution](docs/packages.md)
- [Dependency injection and plugins](docs/dependency-injection.md)
- [Networking](docs/networking.md)
- [Drawing and HUDs](docs/drawing.md)
- [SQLite storage](docs/storage.md)
- [Native permissions and optional CAMI](website/cami.md)
- [Optional MySQLOO library](website/mysqloo.md)
- [Hooks reference](docs/hooks.md)
- [Performance measurements](docs/performance.md)
- [Limitations](docs/limitations.md)
- [Bindings reference](docs/bindings.md)
- [Security and threat model](docs/security.md)
- [Stability and SemVer policy](docs/stability.md)
- [Migrating to 1.0](docs/migration-1.0.md)
- [1.0 release notes](docs/release-notes-1.0.md)
- [Dogfooding report](docs/dogfooding.md)
- [Roadmap through 2.0](docs/roadmap.md)

## Main limitations at a glance

No public registry, no TSX renderer, no full tree shaking, no hot reload, no
runtime class reflection, and no automatic object replication. HookMap covers
267 hooks, including the multi-return hooks; raw `hook.Add` is not wrapped.
Weld emits plugin ABI 2 only; plugins built with 0.2 (ABI 1) must be
rebuilt. The warnings and `weld inspect` are debugging aids, not a proof of
realm safety. The compiler automatically splits large client bundles by
module. Each Lua file must fit 64,000 bytes, including the runtime and
registration code in the main file. The complete list is in [docs/limitations.md](docs/limitations.md).
