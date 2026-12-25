# Getting started

This walkthrough creates a TypeScript addon, adds a library dependency, builds
a release addon and installs it into Garry's Mod. The commands assume that
`forge` is on `PATH` (see [README](../README.md#install-from-a-checkout)) and
that you are using a shell that understands the shown quoting; the commands are
also valid in fish. On Windows use PowerShell equivalents for file paths.

## 1. Check the environment

```sh
forge doctor
```

`forge doctor` reports the Node.js version, Git, a Lua 5.1-compatible
interpreter, the SDK packages and, inside a project, the entry file and the
configured addons directory. Each failed check prints a concrete fix and makes
the command exit with status 1.

TypeScript builds always work without Garry's Mod. A Lua interpreter is needed
for `forge test`, standalone Lua checks and benchmarks; `luac5.1` is used
automatically when present to syntax-check generated files.

## 2. Create a project

```sh
forge new my-addon
cd my-addon
```

The default type is `addon`. Other types are `gamemode`, `library` and
`plugin`:

```sh
forge new my-gamemode --type gamemode
forge new shared-utils --type library
forge new economy --type plugin
```

To add Forge to a directory that already contains source, run `forge init`
inside it. `--name` and `--type` override the defaults. Existing `src/index.ts`
is never overwritten.

A newly created project contains:

| File | Meaning |
| --- | --- |
| `Forge.toml` | The single source of truth for package metadata, dependencies, build and deployment |
| `src/index.ts` | Entry module with a typed server hook from the selected template |
| `tsconfig.json` | Generated TypeScript/LSP configuration. Do not edit it; `forge` regenerates it after dependency changes |
| `.zed/settings.json`, `.zed/tasks.json` | Zed language server and task configuration |
| `.gitignore` | Ignores `dist/`, `.forge/` and the generated `tsconfig.json` |
| `dist/` | Build output, created by `forge build` |
| `.forge/` | Cache, deployment records and development metadata |

If you intentionally maintain your own `tsconfig.json`, Forge will preserve it
and stop with an explanatory error instead of overwriting a non-Forge file.
Rename that file or delete the generated one before running a Forge command.

The default entry shows the intended style:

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

The compiler reads the class and method decorators. `@Addon` classes are
registered automatically; `@Server` and `@Client` select code for a realm. The
generated Lua registers the hook with a namespaced ID, owns its lifetime and
cleans it up on shutdown or re-initialisation.

Forge 0.4 types 267 GMod hooks; see [hooks.md](hooks.md) for the full list,
argument signatures and realm restrictions. Hooks whose engine signature returns
multiple values return `multi(...)` from `@forge/core`; `@Hook` and `Hooks.add`
unpack it into separate Lua return values, and returning nothing stays passive.
Raw `hook.Add` is not wrapped for multi-return hooks.

GMod getters are typed as callable accessors, so both styles work:
`player.health`, `player.health()`, `player.Nick` and `player.Nick()` lower to
`player:Health()` / `player:Nick()`. Methods that take arguments or are type
predicates (for example `HasWeapon(id)` and `IsPlayer()`) are still methods and
need parentheses.

## 3. Build

```sh
forge build
forge build --release
```

Development builds keep comments and source maps and write metadata for
mapping generated lines back to TypeScript under `.forge/`. Release builds
strip comments and source maps. TSTL includes only the Lua helpers a bundle
needs; the `[build] optimization` setting controls the helper import style
(see [packages.md](packages.md#manifest)). Both builds are type-checked
strictly and both run the realm analysis.

The result is an ordinary addon directory:

```
dist/my-addon/
  addon.json
  lua/
    autorun/forge_my-addon.lua
    forge_my-addon/client.lua
    forge_my-addon/server.lua
```

The autorun file sends only `client.lua` to clients with `AddCSLuaFile` and
includes `server.lua` on the server. `client.lua` and `server.lua` are two
independent bundles; server implementations are not present in the client
file. A gamemode project builds `gamemodes/<name>/`, while a library has no
loader and is compiled into the projects that import it.

Useful checks:

```sh
forge check                    # type-check, split and validate, no dist
forge build --locked --offline # use the lockfile and local caches only
forge clean                    # remove generated output owned by Forge
```

Never put hand-written files into `dist/`. Forge refuses to replace output it
did not create or that was modified after the build.

## 4. Add a library dependency

Path dependencies are relative to the declaring manifest:

```sh
cd ..
forge new shared-utils --type library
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
forge add ../shared-utils
```

`forge add` discovers the package name, writes a `path` entry, resolves the
whole graph, and updates `Forge.lock` and the generated `tsconfig.json`.
Formatting and comments in `Forge.toml` may be normalised, and resolution
errors restore the previous file.

Now use it normally:

```ts
import { formatMoney } from "shared-utils"
```

Libraries are bundled into the consuming addon; there is no separate
installation step. A Git dependency uses the same workflow:

```sh
forge add ../shared-utils --git ../shared-utils --rev main
forge update
```

A full Git URL is also accepted. Lock files pin exact commit hashes; the
resolver, caches, workspace behaviour and conflict rules are documented in
[packages.md](packages.md).

## 5. Client, server and the network

Put files under `src/client/`, `src/server/` or `src/shared/`, or use the
`.client.ts`, `.server.ts` and `.shared.ts` suffixes. A shared source file can
contain a class with realm-specific methods:

```ts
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
    Draw.text("Hello", 20, 20, Color(255, 255, 255))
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

```ts
import { Network } from "@forge/network"

export const Buy = Network.message("buy", {
  itemId: Network.string(32),
  amount: Network.uint(8),
})

// client
Buy.sendToServer({ itemId: "crowbar", amount: 1 })

// server
Buy.onServer((player, data) => {
  // validate game state; data is typed
})
```

The schema is compiled into field order and bit sizes; JSON and `net.WriteTable`
are not used. Runtime validation, rate limits and limits on bounds are in
[networking.md](networking.md).

## 6. Install into Garry's Mod

Set the addons directory once in `Forge.toml`:

```toml
[dev]
addons-dir = "/path/to/garrysmod/addons"
```

or pass it explicitly, or set `FORGE_ADDONS_DIR`. The explicit flag wins over
the environment variable, which wins over the manifest. Paths may contain
spaces. On steam installs, the usual directory is
`~/.local/share/Steam/steamapps/common/GarrysMod/garrysmod/addons` (Linux) or
`.../GarrysMod/garrysmod/addons` (Windows).

```sh
forge install                             # resolve, build, deploy
forge dev --addons-dir "$HOME/.local/share/Steam/steamapps/common/GarrysMod/garrysmod/addons"
```

`forge build` never deploys. `forge install` and `forge dev` deploy when an
addons path is available; `forge watch` only rebuilds. Forge copies into a
temporary staging directory and swaps atomically, and refuses to overwrite an
addon folder that it did not create or that was edited. A successful `dev`
deployment is preserved if a later build fails.

Start Garry's Mod, enable the addon, and join a map. For a dedicated server
without Node.js, copy the same `dist/my-addon` folder to the server's
`garrysmod/addons`.

### What is and is not automatic

`forge dev` does not implement a Lua hot-reload runtime. It writes new files;
Garry's Mod's [Auto Refresh](https://wiki.facepunch.com/gmod/Auto_Refresh)
decides what a running client can reload. Server files generally require a
map change or restart, and material/model/audio caches are not flushed by
Forge. Do not rely on replacing a running gameplay addon in place. See
[limitations.md](limitations.md).

## 7. Open the project in Zed

```sh
zed .
```

Zed uses vtsls for TypeScript. The generated `tsconfig.json` includes the
entry, the Forge bindings and every reachable path/Git dependency. No manual
path mapping or package installation is required. The `.zed/tasks.json` tasks
run `forge build`, `forge dev`, `forge check` and `forge test` with
`$ZED_WORKTREE_ROOT` as the working directory. Zed's Prettier integration is
the formatter for TypeScript files. VS Code works with the same generated
`tsconfig.json`; no VS Code-specific files are required.

The generated `tsconfig.json` points at the SDK files of the Forge installation
that generated it. If Forge is moved, run `forge install` (or any command that
regenerates the file) to refresh the paths. Projects remain buildable after
moving because the compiler derives SDK paths from its own location.

## 8. Tests

Add Lua 5.1 tests to the project's `tests/` directory. `forge test` builds the
project, syntax-checks every generated Lua file, then runs every `*.lua` file
under `tests/` with `FORGE_OUTPUT` set to the produced addon directory:

```lua
-- tests/probe.lua
local root = assert(os.getenv("FORGE_OUTPUT"))
assert(io.open(root .. "/addon.json"))
assert(io.open(root .. "/lua/forge_my-addon/client.lua"))
```

The repository tests additionally use Node's test runner for compiler,
resolver, runtime and mock-engine integration tests. Run them with `pnpm test`
from the Forge checkout. The mock-engine tests call the generated GLua through
a small emulation of the GMod API; they do not replace an in-game check.

## 9. Assets and gamemodes

Create `assets/` beside `src/` for static game resources:

```
assets/
  materials/my_addon/panel.vmt
  sound/my_addon/click.wav
```

Forge copies regular files under `materials/`, `models/`, `sound/`,
`resource/`, `particles/` and `maps/` to the addon root, keeping their relative
paths. Scripts, executables, links, hidden files and unknown top-level asset
kinds are rejected so that source files cannot leak into an addon.

A gamemode project builds into `gamemodes/<name>/` with a sandbox base, its
`.txt` descriptor, `gamemode/init.lua` and `gamemode/cl_init.lua`. It installs
like a normal addon folder; see [limitations.md](limitations.md) for the
gamemode base and metadata restrictions.

## Troubleshooting

- **`forge: Missing TypeScriptToLua`** — run `pnpm install` in the Forge
  checkout. The released addon has no such dependency.
- **TypeScript errors with file, line and column** — fix the reported source
  location. Errors in generated files are mapped back to the TypeScript module.
- **A realm error** — a runtime import crosses `client`/`server`. Use a
  type-only import for shared contracts or move the code into `shared`.
- **`Refusing to overwrite unmanaged or edited ...`** — move the existing
  addon or `dist` directory aside. Forge will not delete or overwrite user
  files.
- **`forge test` reports a missing interpreter** — install Lua 5.1 or LuaJIT,
  or set `FORGE_LUA` to a compatible executable for the benchmark runner.
- **`forge doctor` is clean but the addon does not work in game** — the
  environment checks cannot test the game. Use the manual checklist in
  [limitations.md](limitations.md) and verify that the addon folder is under
  `garrysmod/addons`.
