# CLI reference

> New to Weld? Follow the [quick start](../website/start.md) and [troubleshooting guide](../website/cli.md). Use this page when you need exact flags, behavior or failure semantics.

Install [weld-gmod](https://www.npmjs.com/package/weld-gmod) with `npm install -g weld-gmod`. It runs on Node.js
22.18+ and resolves commands relative to the current working directory unless
stated otherwise. Unknown commands, unknown flags and unexpected positional
arguments are errors.

```text
weld --version
weld --help
weld <command> [options]
```

Successful output is plain text, optionally coloured. `--no-color` or
`NO_COLOR=1` disables colour; colour is also disabled when stdout is not a
terminal. Errors go to stderr as `weld: <message>` and exit with status 1.
Successful commands exit with status 0. TypeScript diagnostics include the
source path, line and column.

## Flags

| Flag | Effect |
| --- | --- |
| `--sdk` | Select the managed addon template with `new` or `init` |
| `--release` | Build the release profile |
| `--keep-maps` | Archive maps privately with `weld build --release` |
| `--build-id <hex>` | Select archived maps for `map-error` or generated Lua positions in `inspect` |
| `--analyze` | Print per-realm file totals, runtime and registration bytes and module sizes on builds and checks |
| `--locked` | Require the existing `Weld.lock` to match; never change it |
| `--offline` | Resolve from already cached Git objects and snapshots only |
| `--addons-dir <path>` | Override the GMod addons directory for this command |
| `--warnings-as-errors` | Fail the build on compiler analysis warnings |
| `--no-color` | Disable ANSI colour |
| `-h`, `--help` | Print help and exit |
| `-v`, `--version` | Print the product version (2.0.0) and exit |

`--locked` and `--offline` can be combined. `weld add`, `weld remove` and
`weld update` refuse `--locked` because they change the lockfile. Changing the
lock because of an ordinary `weld build` when it is missing or stale is
allowed unless `--locked` is given.

## Project commands

### `weld new <name> [--type addon|gamemode|library|plugin] [--sdk]`

Creates a new directory, validates the project name, writes `Weld.toml`,
`src/index.ts` from the selected template, `.gitignore`, `.zed/settings.json`
`.zed/tasks.json` and `.vscode/tasks.json`, then generates `tsconfig.json`. The default type is
`addon`. The target directory must not already exist.

Names must start with a lowercase ASCII letter and contain 1–63 lowercase
letters, digits, `_` or `-`. Windows device names are rejected. The target
directory must not already exist for `weld new`.

A new addon is a native TypeScript project with no SDK dependency by default.
Use `--sdk` for the managed decorator template. Library templates also need
no SDK; gamemode/plugin templates opt into core. New manifests use
`[build] sdk-dependencies = "explicit"`: dependencies must be declared
with `weld add weld-<package>` before importing them. Existing manifests
without this field retain legacy import compatibility.

### `weld init [--name <name>] [--type <type>] [--sdk]`

Adds Weld files to the current directory. The name defaults to the directory
basename (spaces become hyphens). Existing `src/index.ts` is not overwritten.
If a `Weld.toml` already exists, the command fails instead of merging.

### `weld build [--release]`

Resolves the graph, type-checks, splits the realms, compiles both bundles,
checks generated Lua with `luac5.1 -p` or `luajit -bl`, and atomically replaces
`dist/<name>` (or the gamemode layout). It never deploys to Garry's Mod. The
output directory is removed and recreated only when Weld owns it; a modified
or unmanaged directory is reported and left untouched. With no changes, it
reports `Cached` and does not rewrite the output.

`--release` strips comments and source maps; TSTL helper inclusion follows
`[build] optimization` in the manifest.
Development builds retain source maps and a `.weld/{client,server}.json`
mapping file. If neither Lua verifier runs, a development build emits
`W-LUA-VERIFY`. Release builds and `weld check` require a working verifier.

Above 64,000 raw bytes, Weld automatically moves whole modules into
`client_2.lua`, `client_3.lua` and further files. Large generated registrations
are written as `client_reg_N.lua` / `server_reg_N.lua`; the loader calls them
in order with private per-launch state (ABI 2 unchanged). The loader sends and includes
these parts. Split a source module manually if it exceeds the per-file limit.
The runtime, registration code and loader must still fit in `client.lua`.
A native project which does not use any managed cleanup or generated
registration omits the entire managed bootstrap. Raw native callbacks are not
owned by Weld; restart when migrating a live managed addon to raw code.

### `weld check`

Performs the same analysis and emission validation as `build` — TypeScript
checking, realm analysis, DI analysis, TSTL compilation, asset validation (of
the `assets/` directory), the per-file size guard and mandatory Lua syntax
validation — but writes no addon output. It can populate the
Lua compile cache under `.weld/lua-cache`. It updates the generated
`tsconfig.json` and lockfile when they are stale (unless `--locked`). A
`weld check --locked --offline` is therefore a complete CI gate for an
already-populated dependency cache.

### `weld clean`

Removes the generated addon output and Weld's own Lua cache entries for each
selected project. It does not delete `Weld.toml`, `src/`, `assets/`, the
`tests/` directory, a deployed copy in Garry's Mod, or files it does not own.

## Dependency commands

### `weld add <path|url|name> [--git <url>] [--rev <rev>] [--name <name>]`

Adds a dependency to the current package. A local path is read to discover the
package name, and a relative path entry is written. A Git URL (or `--git`)
writes a Git entry; without `--name`, an explicit Git URL is checked out once
to discover the package name. `--rev` requires a Git URL or `--git`. The SDK
names `weld-core`, `weld-network`, `weld-drawing`, `weld-ui`, `weld-config`,
`weld-i18n` and `weld-store` (and their `@weld/...`
aliases) are added as a version requirement. A bare unknown name that is not a
path is reported as an unavailable registry package; Weld does not make up
dependencies. Resolution failures restore the original manifest.

### `weld remove <name>`

Removes a direct dependency, resolves and rewrites the lockfile. It does not
touch that dependency's source.

### `weld update`

Re-resolves Git references that are not fixed full commit IDs, updates cached
snapshots and the lockfile. Path dependencies remain live.

### `weld tree`

Prints the resolved dependency tree for the current package. It does not build.
Cycles are rejected during resolution, so the tree is finite.

### `weld install`

Resolves and locks the graph, regenerates `tsconfig.json`, and for every addon,
plugin or gamemode with an addons directory configured, builds and deploys it.
Libraries are resolved but not deployed. Without an addons directory it only
resolves and reports `Resolved`. This is the command to run after manually
editing `Weld.toml`.

Git resolution, caching, workspace rules and registry errors are described in
[packages.md](packages.md).

## Build, watch and deploy

### `weld dev`

1. Performs the initial resolution, configuration, check/build and, if an
   addons path exists, a deployment.
2. Polls project source files, `Weld.toml`, `Weld.lock`, transitive path
   dependencies, the SDK packages and static assets every 400 ms.
3. Rebuilds when a file changes. Unchanged realm caches are reused.
4. Deploys a successful build to Garry's Mod if an addons path is configured.
5. Reports compiler errors and keeps the last successful build and deployment
   untouched.

Polling is intentional: it handles new files and editor rename-on-save on all
supported platforms without a platform-specific watcher dependency. A failed
build is retried automatically while the files keep changing; a repeated
identical failure is reported once. A missing dependency directory is retried
after a short delay.

### `weld watch`

The same watcher without deployment. Useful for dedicated-server workflows
where another process copies `dist/`.

### Addons directory resolution

The destination is, in order of precedence:

1. `--addons-dir <path>`
2. `WELD_ADDONS_DIR`
3. `[dev] addons-dir` in the package's `Weld.toml`

The directory must exist, be a real directory and be writable. The local
project name is used as the folder name. Paths may contain spaces. Deployment
is atomic and guarded:

- a destination must have been created by Weld and still match its recorded
  digest, or the operation refuses to replace it;
- a path must not overlap the project or its output;
- symlinks and special files are rejected rather than followed.

`weld build`, `weld check`, `weld watch` and `weld test` never write into
the Garry's Mod directory. `weld install` and `weld dev` do, when configured.

## Testing and diagnostics

### `weld test`

Builds the package, syntax-checks all generated Lua files with Lua 5.1 when
available, then runs every `*.lua` under the package's `tests/` directory with
the project directory as the working directory. Each test receives
`WELD_OUTPUT=<absolute path to the addon directory>` in its environment. The
interpreter is chosen from `lua5.1`, `luajit` and `lua`; the first one that
reports Lua 5.1 is used. A missing interpreter or a failed test exits with
status 1.

This command runs the user's Lua tests. It does not emulate Garry's Mod by
itself. The Weld repository's own mock-engine suite is a Node test and is run
with `pnpm test`.

### `weld doctor`

Checks:

- Node.js 22.18+;
- Git;
- a Lua 5.1 or LuaJIT interpreter;
- installed `typescript`, `typescript-to-lua`, `smol-toml` and `semver` packages;
- inside a project, each selected entry file;
- an addons directory when one resolves.

Every failure prints a concrete fix. Missing project files and an unavailable
addons directory make it exit with status 1. No addons directory is reported as
a normal "local builds only" situation, not a failure. It does not require a
Garry's Mod installation to check a build.

### `weld inspect <file>:<line>:<column>`

Debug helper that asks the TypeScript type checker about a source position
(1-based line and column). It prints the source line with a caret, the syntax
node, the inferred type, the symbol/alias name, the declaration location and
any JSDoc lowering tags (`@weldAccessor`, `@weldGet`, `@weldCall`,
`@server`, `@client`, `@customName`). Example:

```text
$ weld inspect src/index.ts:13:36
/path/src/index.ts:13:36
    player.chat("Hello, " + player.Nick + "!");
                                   ^
node: Identifier Nick
type: Accessor<string>
symbol: Nick
declaration: /path/packages/core/index.ts:113:3
tags: @weldAccessor __weld_Nick
```

The position may be in a workspace package file; Weld selects the package
that contains it. `inspect` works even when the project currently has TypeScript
errors, because it is intended for debugging the compiler's view of a piece of
code.

`inspect` also accepts a position in a **development** generated bundle:
`client.lua`, a split `client_N.lua` or `server.lua` (the column is optional,
as with `map-error`). It maps the position through the same split-aware
development metadata, then inspects the mapped TypeScript source. The
`generated:` and `mapped:` lines are printed before the normal inspection:

```text
$ weld inspect dist/my_addon/lua/weld_my_addon/client_2.lua:42:1
generated: dist/my_addon/lua/weld_my_addon/client_2.lua:42:1
mapped: /path/src/client/data2.ts:8:34
/path/src/client/data2.ts:8:34
...
type: string
```

Runtime/bootstrap or generated-wrapper lines are reported as not TypeScript.
For a release built with `--keep-maps`, pass `--build-id <hex>` and use the matching source revision.

### `weld map-error <file>:<line>[:<column>] [--build-id <hex>]`

Maps a line in a realm bundle or split client module (or a Lua stack
frame that points at one) back to the TypeScript file, line and column that
produced it. It uses the source map and `.weld/{client,server}.json` metadata
from a development build by default. Select a private release archive with
`--build-id`. Lines inside the embedded runtime or the generated registration wrapper
are reported as runtime/bootstrap code rather than as TypeScript.

```text
$ weld map-error lua/weld_my_addon/server.lua:412
server: /home/me/my-addon/src/index.ts:13:7
  generated: lua/weld_my_addon/server.lua:412
```

The realm comes from the file name (`client.lua`, `client_N.lua` or `server.lua`). When the
path contains `weld_<package>/`, that package is selected; otherwise the
command must run inside a single-package project. Release builds omit distributed maps. Without a matching archive,
reproduce the failure in a development build.

## Warnings

Weld prints non-fatal compiler warnings for places where its static analysis
is intentionally conservative or can lose information. By default warnings do
not change the exit code and do not stop emission; `--warnings-as-errors` or
`[build] warnings-as-errors = true` makes analysis warnings fail the build before output is
written. They appear in `build`, `check` and `dev` output as:

```text
warning: /path/src/index.ts(12,18): SDK method IsPlayer is used as a value; call IsPlayer(...) or use a callable accessor property [W-METHOD-VALUE]
```

### Warning codes

- `W-METHOD-VALUE` — an SDK/GMod method is read without a call. For example
  `player.IsPlayer` is a function value; the fixed-form accessor properties
  such as `player.Nick` do not trigger this. Add `()` or use an accessor.
- `W-ANY-CAST` — an explicit `as any`/`as unknown` cast on a value carrying
  SDK realm or lowering metadata. The compiler cannot trace realm guarantees or
  alias rewrites through such a cast.
- `W-HOOK-DYNAMIC` — a hook event name is not a literal string, so its
  `@client`/`@server` tag cannot be checked.
- `W-HOOK-SHARED` — a realm-specific hook is registered from shared code or a
  shared method; it will be emitted in both realm bundles. Mark the handler
  `@Client()`/`@Server()` if that is not intended.
- `W-HOOK-PARAM` — a `@Hook` handler parameter has type `any`/`unknown`; the
  handler's declared argument types do not tell the compiler what the engine
  passes. Use the `HookMap` signature.
- `W-REALM-GUARD` — an `if (SERVER)` / `if (CLIENT)` guard in shared code does
  not remove the guarded code from the other realm bundle. Use `@Server()`/
  `@Client()` methods or realm files when physical separation matters.
- `W-DI-REALM` — a required dependency is unavailable in this realm, so the class is skipped.
- `W-SIDE-EFFECT-DROPPED` — the other realm owns a side-effect import.
- `W-FONT-COUNT` — the addon declares more than 24 distinct font specifications.
- `W-UI-ALLOC` — a per-frame method may allocate a table, closure or color.
- `W-PANEL-UNTRACKED` — a root `vgui.Create` panel needs manual cleanup.
- `W-LUA-VERIFY` — neither verifier ran during a development build. This warning
  comes after analysis and is outside the `--warnings-as-errors` check.

Warnings are a debugging aid, not a replacement for type errors. The compiler
also keeps hard errors for things it can prove are unsafe (for example a
runtime import crossing realms or an indirect access to a lowered alias).

## Exit codes, output and error examples

- `0` — command completed.
- `1` — usage error, resolution/compiler error, failed test, failed doctor
  check, deployment refusal, or another reported failure.

Examples of reported errors:

```text
weld: No /path/Weld.toml. Run weld init to create a project.
weld: src/index.ts(12,5): Forbidden server import of client code; use import type
weld: Refusing to overwrite unmanaged or edited output /path/dist/my-addon
weld: inventory: no Weld registry is available. Provide a path or git dependency.
```

A successful `weld doctor` looks like:

```text
OK  v26.13.1
OK  Git
OK  Lua 5.1 / LuaJIT
OK  typescript (file:///.../typescript/lib/typescript.js)
OK  typescript-to-lua (file:///.../typescript-to-lua/dist/index.js)
OK  smol-toml (file:///.../smol-toml/dist/index.js)
OK  semver (file:///.../semver/index.js)
OK  /path/my-addon/src/index.ts
Local builds only. Set WELD_ADDONS_DIR or [dev] addons-dir for deployment.
```

## Workspaces

When the current directory contains a workspace root (`[workspace]` in
`Weld.toml`), `build`, `check`, `test`, `clean`, `install` and `dev` operate
on every member in sorted path order, unless an enclosing workspace contains
the current member, in which case only that member is selected. `tree` shows
the selected package's tree. See [packages.md](packages.md) for the manifest
and workspace syntax.

## Bundle analysis

Run `weld build --release --analyze` or `weld check --release --analyze`.
Each realm total counts emitted bundle files including split parts. Loaders,
assets and metadata are excluded. The runtime prefix and registration suffix
include their wrappers. Module sizes are measured before splitting. The
module table, TSTL loader and split wrappers account for the difference
between those numbers and the emitted total. Analysis works on cached builds.


### Private release diagnostics

```sh
weld build --release --keep-maps
# Record the 64-character build ID printed by this command alongside the deployed version.
weld map-error lua/weld_my_addon/client_2.lua:42 --build-id <id>
```

The optional map archive is `.weld/release-maps/<id>/`, never part of `dist`.
The ID hashes the artifact and map metadata, so two source revisions emitting
identical Lua can have different IDs. Maps describe the exact release bytes;
`weld clean` leaves archives intact while clearing ordinary transpile cache and
output. Keep the corresponding source revision: `inspect --build-id` maps to
the original source position but TypeScript inspection reads the current files.
