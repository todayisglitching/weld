# Getting started

This walkthrough creates a TypeScript addon, adds a library dependency, builds
a release addon and installs it into Garry's Mod. The commands assume that
`weld` is on `PATH` (see [README](../README.md#install-from-a-checkout)) and
that you are using a shell that understands the shown quoting; the commands are
also valid in fish. On Windows use PowerShell equivalents for file paths.

## 1. Check the environment

```sh
weld doctor
```

`weld doctor` reports the Node.js version, Git, a Lua 5.1-compatible
interpreter, the SDK packages and, inside a project, the entry file and the
configured addons directory. Each failed check prints a concrete fix and makes
the command exit with status 1.

TypeScript builds always work without Garry's Mod. A Lua interpreter is needed
for `weld test`, standalone Lua checks and benchmarks. Install `luac5.1` or
`luajit` for `weld check` and release builds.

## 2. Create a project

```sh
weld new my-addon
cd my-addon
```

The default type is `addon`. Other types are `gamemode`, `library` and
`plugin`:

```sh
weld new my-gamemode --type gamemode
weld new shared-utils --type library
weld new economy --type plugin
```

To add Weld to a directory that already contains source, run `weld init`
inside it. `--name` and `--type` override the defaults. Existing `src/index.ts`
is never overwritten.

A newly created project contains:

| File | Meaning |
| --- | --- |
| `Weld.toml` | The single source of truth for package metadata, dependencies, build and deployment |
| `src/index.ts` | Entry module with ordinary native TypeScript by default; `--sdk` selects a typed server-hook template |
| `tsconfig.json` | Generated TypeScript/LSP configuration. Do not edit it; `weld` regenerates it after dependency changes |
| `.zed/settings.json`, `.zed/tasks.json` | Zed language server and task configuration |
| `.gitignore` | Ignores `dist/`, `.weld/` and the generated `tsconfig.json` |
| `dist/` | Build output, created by `weld build` |
| `.weld/` | Cache, deployment records and development metadata |

If you intentionally maintain your own `tsconfig.json`, Weld will preserve it
and stop with an explanatory error instead of overwriting a non-Weld file.
Rename that file or delete the generated one before running a Weld command.

The default native entry uses the engine API directly:

```ts
print("my-addon ready")
concommand.Add("my-addon", () => print("Hello from my-addon!"))
```

If you prefer managed decorators, run `weld add weld-core` in the same project
(or use `weld new my-addon --sdk` at initial creation). Replace the native entry
with this optional SDK example:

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

The compiler reads the class and method decorators. `@Addon` classes are
registered automatically; `@Server` and `@Client` select code for a realm. The
generated Lua registers the hook with a namespaced ID, owns its lifetime and
cleans it up on shutdown or re-initialisation.

Weld types 267 GMod hooks; see [hooks.md](hooks.md) for the full list,
argument signatures and realm restrictions. Hooks whose engine signature returns
multiple values return `multi(...)` from `@weld/core`; `@Hook` and `Hooks.add`
unpack it into separate Lua return values, and returning nothing stays passive.
Raw `hook.Add` is not wrapped for multi-return hooks.

GMod getters are typed as callable accessors, so both styles work:
`player.health`, `player.health()`, `player.Nick` and `player.Nick()` lower to
`player:Health()` / `player:Nick()`. Methods that take arguments or are type
predicates (for example `HasWeapon(id)` and `IsPlayer()`) are still methods and
need parentheses.

## 3. Build

```sh
weld build
weld build --release
```

Development builds keep comments and source maps and write metadata for
mapping generated lines back to TypeScript under `.weld/`. Release builds
strip comments and source maps by default; use `--keep-maps` to archive maps privately. TSTL includes only the Lua helpers a bundle
needs; the `[build] optimization` setting controls the helper import style
(see [packages.md](packages.md#manifest)). Both builds are type-checked
strictly and both run the realm analysis.

The result is an ordinary addon directory:

```
dist/my-addon/
  addon.json
  lua/
    autorun/weld_my-addon.lua
    weld_my-addon/client.lua
    weld_my-addon/server.lua
```

The autorun file sends `client.lua` and any additional parts such as
`client_2.lua` with `AddCSLuaFile`. It includes `server.lua` on the server. `client.lua` and `server.lua` are two
independent bundles; server implementations are not present in the client
file. A gamemode project builds `gamemodes/<name>/`, while a library has no
loader and is compiled into the projects that import it.

Useful checks:

```sh
weld check                    # type-check, split and validate, no dist
weld build --locked --offline # use the lockfile and local caches only
weld clean                    # remove generated output owned by Weld
```

Development builds keep source maps. If Garry's Mod reports a Lua error such as
`.../weld_my-addon/server.lua:412: attempt to index a nil value`, map that line
back to TypeScript:

```sh
weld map-error lua/weld_my-addon/server.lua:412
```

Runtime/bootstrap lines are reported as runtime code, not user source. Release
builds strip source maps by default; preserve them privately with `--keep-maps` and map a released error using its recorded build ID. To make
compiler warnings fatal, pass `--warnings-as-errors` or set
`[build] warnings-as-errors = true` in `Weld.toml`.

Never put hand-written files into `dist/`. Weld refuses to replace output it
did not create or that was modified after the build.

## 4. Add a library dependency

Path dependencies are relative to the declaring manifest:

```sh
cd ..
weld new shared-utils --type library
```

Replace `shared-utils/src/index.ts` with, for example:

```ts
export function formatMoney(credits: number): string {
  return "$" + Math.floor(credits)
}
```

Then add it to the addon:

```sh
cd my-addon
weld add ../shared-utils
```

`weld add` discovers the package name, writes a `path` entry, resolves the
whole graph, and updates `Weld.lock` and the generated `tsconfig.json`.
Formatting and comments in `Weld.toml` may be normalised, and resolution
errors restore the previous file.

Now use it normally:

```ts
import { formatMoney } from "shared-utils"
```

Libraries are bundled into the consuming addon; there is no separate
installation step. A Git dependency uses the same workflow:

```sh
weld add ../shared-utils --git ../shared-utils --rev main
weld update
```

A full Git URL is also accepted. Lock files pin exact commit hashes; the
resolver, caches, workspace behaviour and conflict rules are documented in
[packages.md](packages.md).

## 5. Client, server and the network

Put files under `src/client/`, `src/server/` or `src/shared/`, or use the
`.client.ts`, `.server.ts` and `.shared.ts` suffixes. A shared source file can
contain a class with realm-specific methods:

<!-- weld-check -->
```ts
import { Addon, Client, Hook, Server, Shared, type Player } from "@weld/core"
import { Draw } from "@weld/drawing"

const white = Color(255, 255, 255)

@Addon({ name: "Example" })
export class Example {
  @Server()
  @Hook("PlayerInitialSpawn")
  onJoin(player: Player) {
    player.chat("Welcome!")
  }

  @Client()
  @Hook("HUDPaint")
  drawHUD() {
    Draw.text("Hello", 20, 20, white)
  }

  @Shared()
  reward(level: number): number {
    return level * 100
  }
}
```

The compiler emits the server method and its registration only in the server
bundle and the client method only in the client bundle. Imports are checked
transitively; a runtime import across realms fails with the source file, line
and column. Type-only imports are allowed. The complete rules, precedence and
unsupported constructs are in [realms.md](realms.md).

Typed messages are declared once in a shared module:

<!-- weld-check -->
```ts
import { Addon, Client, Command, Server } from "@weld/core"
import { Network } from "@weld/network"

export const Buy = Network.message("buy", {
  itemId: Network.string(32),
  amount: Network.uint(8),
})

@Addon({ name: "Shop" })
export class Shop {
  @Client()
  @Command("shop_buy")
  buy() {
    Buy.sendToServer({ itemId: "crowbar", amount: 1 })
  }

  @Server()
  onStart() {
    Buy.onServer((player, data) => {
      if (!player.Alive() || data.itemId !== "crowbar" || data.amount !== 1) return
      player.chat("Request received.")
    })
  }
}
```

The schema is compiled into field order and bit sizes; JSON and `net.WriteTable`
are not used. Runtime validation, rate limits and limits on bounds are in
[networking.md](networking.md).

## 6. Install into Garry's Mod

Set the addons directory once in `Weld.toml`:

```toml
[dev]
addons-dir = "/path/to/garrysmod/addons"
```

or pass it explicitly, or set `WELD_ADDONS_DIR`. The explicit flag wins over
the environment variable, which wins over the manifest. Paths may contain
spaces. On steam installs, the usual directory is
`~/.local/share/Steam/steamapps/common/GarrysMod/garrysmod/addons` (Linux) or
`.../GarrysMod/garrysmod/addons` (Windows).

```sh
weld install                             # resolve, build, deploy
weld dev --addons-dir "$HOME/.local/share/Steam/steamapps/common/GarrysMod/garrysmod/addons"
```

`weld build` never deploys. `weld install` and `weld dev` deploy when an
addons path is available; `weld watch` only rebuilds. Weld copies into a
temporary staging directory and swaps atomically, and refuses to overwrite an
addon folder that it did not create or that was edited. A successful `dev`
deployment is preserved if a later build fails.

Start Garry's Mod, enable the addon, and join a map. For a dedicated server
without Node.js, copy the same `dist/my-addon` folder to the server's
`garrysmod/addons`.

### What is and is not automatic

`weld dev` does not implement a Lua hot-reload runtime. It writes new files;
Garry's Mod's [Auto Refresh](https://wiki.facepunch.com/gmod/Auto_Refresh)
decides what a running client can reload. Server files generally require a
map change or restart, and material/model/audio caches are not flushed by
Weld. Do not rely on replacing a running gameplay addon in place. See
[limitations.md](limitations.md).

## 7. Open the project in Zed

```sh
zed .
```

Zed uses vtsls for TypeScript. The generated `tsconfig.json` includes the
entry, the Weld bindings and every reachable path/Git dependency. No manual
path mapping or package installation is required. The `.zed/tasks.json` tasks
run `weld build`, `weld dev`, `weld check` and `weld test` with
`$ZED_WORKTREE_ROOT` as the working directory. Zed's Prettier integration is
the formatter for TypeScript files. VS Code works with the same generated
`tsconfig.json`; no VS Code-specific files are required.

The generated `tsconfig.json` points at the SDK files of the Weld installation
that generated it. If Weld is moved, run `weld install` (or any command that
regenerates the file) to refresh the paths. Projects remain buildable after
moving because the compiler derives SDK paths from its own location.

## 8. Tests

Add Lua 5.1 tests to the project's `tests/` directory. `weld test` builds the
project, syntax-checks every generated Lua file, then runs every `*.lua` file
under `tests/` with `WELD_OUTPUT` set to the produced addon directory:

```lua
-- tests/probe.lua
local root = assert(os.getenv("WELD_OUTPUT"))
assert(io.open(root .. "/addon.json"))
assert(io.open(root .. "/lua/weld_my-addon/client.lua"))
```

The repository tests additionally use Node's test runner for compiler,
resolver, runtime and mock-engine integration tests. Run them with `pnpm test`
from the Weld checkout. The mock-engine tests call the generated GLua through
a small emulation of the GMod API; they do not replace an in-game check.

## 9. Assets and gamemodes

Create `assets/` beside `src/` for static game resources:

```
assets/
  materials/my_addon/panel.vmt
  sound/my_addon/click.wav
```

Weld copies regular files under `materials/`, `models/`, `sound/`,
`resource/`, `particles/` and `maps/` to the addon root, keeping their relative
paths. Scripts, executables, links, hidden files and unknown top-level asset
kinds are rejected so that source files cannot leak into an addon.

A gamemode project builds into `gamemodes/<name>/` with a sandbox base, its
`.txt` descriptor, `gamemode/init.lua` and `gamemode/cl_init.lua`. It installs
like a normal addon folder; see [limitations.md](limitations.md) for the
gamemode base and metadata restrictions.

## Troubleshooting

- **`weld: Missing TypeScriptToLua`** — run `pnpm install` in the Weld
  checkout. The released addon has no such dependency.
- **TypeScript errors with file, line and column** — fix the reported source
  location. Errors in generated files are mapped back to the TypeScript module.
- **A realm error** — a runtime import crosses `client`/`server`. Use a
  type-only import for shared contracts or move the code into `shared`.
- **`Refusing to overwrite unmanaged or edited ...`** — move the existing
  addon or `dist` directory aside. Weld will not delete or overwrite user
  files.
- **`weld test` reports a missing interpreter** — install Lua 5.1 or LuaJIT,
  or set `WELD_LUA` to a compatible executable for the benchmark runner.
- **`weld doctor` is clean but the addon does not work in game** — the
  environment checks cannot test the game. Use the manual checklist in
  [limitations.md](limitations.md) and verify that the addon folder is under
  `garrysmod/addons`.
