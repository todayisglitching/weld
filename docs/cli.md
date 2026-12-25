# CLI reference

The `forge` binary is [`bin/forge.mjs`](../bin/forge.mjs). It runs on Node.js
22.18+ and resolves commands relative to the current working directory unless
stated otherwise. Unknown commands, unknown flags and unexpected positional
arguments are errors.

```text
forge --version
forge --help
forge <command> [options]
```

Successful output is plain text, optionally coloured. `--no-color` or
`NO_COLOR=1` disables colour; colour is also disabled when stdout is not a
terminal. Errors go to stderr as `forge: <message>` and exit with status 1.
Successful commands exit with status 0. TypeScript diagnostics include the
source path, line and column.

## Global flags

| Flag | Effect |
| --- | --- |
| `--release` | Build the release profile |
| `--locked` | Require the existing `Forge.lock` to match; never change it |
| `--offline` | Resolve from already cached Git objects and snapshots only |
| `--addons-dir <path>` | Override the GMod addons directory for this command |
| `--no-color` | Disable ANSI colour |
| `-h`, `--help` | Print help and exit |
| `-v`, `--version` | Print `0.4.0` and exit |

`--locked` and `--offline` can be combined. `forge add`, `forge remove` and
`forge update` refuse `--locked` because they change the lockfile. Changing the
lock because of an ordinary `forge build` when it is missing or stale is
allowed unless `--locked` is given.

## Project commands

### `forge new <name> [--type addon|gamemode|library|plugin]`

Creates a new directory, validates the project name, writes `Forge.toml`,
`src/index.ts` from the selected template, `.gitignore`, `.zed/settings.json`
and `.zed/tasks.json`, then generates `tsconfig.json`. The default type is
`addon`. The target directory must not already exist.

Names must start with a lowercase ASCII letter and contain 1–63 lowercase
letters, digits, `_` or `-`. Windows device names are rejected. The target
directory must not already exist for `forge new`.

### `forge init [--name <name>] [--type <type>]`

Adds Forge files to the current directory. The name defaults to the directory
basename (spaces become hyphens). Existing `src/index.ts` is not overwritten.
If a `Forge.toml` already exists, the command fails instead of merging.

### `forge build [--release]`

Resolves the graph, type-checks, splits the realms, compiles both bundles,
validates emitted Lua when `luac5.1` is available, and atomically replaces
`dist/<name>` (or the gamemode layout). It never deploys to Garry's Mod. The
output directory is removed and recreated only when Forge owns it; a modified
or unmanaged directory is reported and left untouched. With no changes, it
reports `Cached` and does not rewrite the output.

`--release` strips comments and source maps; TSTL helper inclusion follows
`[build] optimization` in the manifest.
Development builds retain source maps and a `.forge/{client,server}.json`
mapping file. A client bundle larger than 64,000 raw bytes is rejected with a
request to split the addon (the GMod transfer limit is 64 KB compressed; the
raw guard is deliberately conservative).

### `forge check`

Performs the same analysis and emission validation as `build` — TypeScript
checking, realm analysis, DI analysis, TSTL compilation, asset validation (of
the `assets/` directory), the client size guard and Lua syntax validation
where `luac5.1` is available — but writes no addon output. It can populate the
Lua compile cache under `.forge/lua-cache`. It updates the generated
`tsconfig.json` and lockfile when they are stale (unless `--locked`). A
`forge check --locked --offline` is therefore a complete CI gate for an
already-populated dependency cache.

### `forge clean`

Removes the generated addon output and Forge's own Lua cache entries for each
selected project. It does not delete `Forge.toml`, `src/`, `assets/`, the
`tests/` directory, a deployed copy in Garry's Mod, or files it does not own.

## Dependency commands

### `forge add <path|url> [--git <url>] [--rev <rev>] [--name <name>]`

Adds a dependency to the current package. A local path is read to discover the
package name, and a relative path entry is written. A Git URL (or `--git`)
writes a Git entry; without `--name`, an explicit Git URL is checked out once
to discover the package name. `--rev` requires a Git URL or `--git`. The SDK
names `forge-core`, `forge-network`, `forge-drawing` (and their `@forge/...`
aliases) are added as a version requirement. A bare unknown name that is not a
path is reported as an unavailable registry package; Forge does not make up
dependencies. Resolution failures restore the original manifest.

### `forge remove <name>`

Removes a direct dependency, resolves and rewrites the lockfile. It does not
touch that dependency's source.

### `forge update`

Re-resolves Git references that are not fixed full commit IDs, updates cached
snapshots and the lockfile. Path dependencies remain live.

### `forge tree`

Prints the resolved dependency tree for the current package. It does not build.
Cycles are rejected during resolution, so the tree is finite.

### `forge install`

Resolves and locks the graph, regenerates `tsconfig.json`, and for every addon,
plugin or gamemode with an addons directory configured, builds and deploys it.
Libraries are resolved but not deployed. Without an addons directory it only
resolves and reports `Resolved`. This is the command to run after manually
editing `Forge.toml`.

Git resolution, caching, workspace rules and registry errors are described in
[packages.md](packages.md).

## Build, watch and deploy

### `forge dev`

1. Performs the initial resolution, configuration, check/build and, if an
   addons path exists, a deployment.
2. Polls project source files, `Forge.toml`, `Forge.lock`, transitive path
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

### `forge watch`

The same watcher without deployment. Useful for dedicated-server workflows
where another process copies `dist/`.

### Addons directory resolution

The destination is, in order of precedence:

1. `--addons-dir <path>`
2. `FORGE_ADDONS_DIR`
3. `[dev] addons-dir` in the package's `Forge.toml`

The directory must exist, be a real directory and be writable. The local
project name is used as the folder name. Paths may contain spaces. Deployment
is atomic and guarded:

- a destination must have been created by Forge and still match its recorded
  digest, or the operation refuses to replace it;
- a path must not overlap the project or its output;
- symlinks and special files are rejected rather than followed.

`forge build`, `forge check`, `forge watch` and `forge test` never write into
the Garry's Mod directory. `forge install` and `forge dev` do, when configured.

## Testing and diagnostics

### `forge test`

Builds the package, syntax-checks all generated Lua files with Lua 5.1 when
available, then runs every `*.lua` under the package's `tests/` directory with
the project directory as the working directory. Each test receives
`FORGE_OUTPUT=<absolute path to the addon directory>` in its environment. The
interpreter is chosen from `lua5.1`, `luajit` and `lua`; the first one that
reports Lua 5.1 is used. A missing interpreter or a failed test exits with
status 1.

This command runs the user's Lua tests. It does not emulate Garry's Mod by
itself. The Forge repository's own mock-engine suite is a Node test and is run
with `pnpm test`.

### `forge doctor`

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

### `forge inspect <file>:<line>:<column>`

Debug helper that asks the TypeScript type checker about a source position
(1-based line and column). It prints the source line with a caret, the syntax
node, the inferred type, the symbol/alias name, the declaration location and
any JSDoc lowering tags (`@forgeAccessor`, `@forgeGet`, `@forgeCall`,
`@server`, `@client`, `@customName`). Example:

```text
$ forge inspect src/index.ts:13:36
/path/src/index.ts:13:36
    player.chat("Hello, " + player.Nick + "!");
                                   ^
node: Identifier Nick
type: Accessor<string>
symbol: Nick
declaration: /path/packages/core/index.ts:113:3
tags: @forgeAccessor __forge_Nick
```

The position may be in a workspace package file; Forge selects the package
that contains it. `inspect` works even when the project currently has TypeScript
errors, because it is intended for debugging the compiler's view of a piece of
code.

## Warnings

Forge prints non-fatal compiler warnings for places where its static analysis
is intentionally conservative or can lose information. Warnings do not change
the exit code and do not stop emission. They appear in `build`, `check` and
`dev` output as:

```text
warning: /path/src/index.ts(12,18): SDK method IsPlayer is used as a value; call IsPlayer(...) or use a callable accessor property [W-METHOD-VALUE]
```

Warning codes in Forge 0.4:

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

Warnings are a debugging aid, not a replacement for type errors. The compiler
also keeps hard errors for things it can prove are unsafe (for example a
runtime import crossing realms or an indirect access to a lowered alias).

## Exit codes, output and error examples

- `0` — command completed.
- `1` — usage error, resolution/compiler error, failed test, failed doctor
  check, deployment refusal, or another reported failure.

Examples of reported errors:

```text
forge: No /path/Forge.toml. Run forge init to create a project.
forge: src/index.ts(12,5): Forbidden server import of client code; use import type
forge: Refusing to overwrite unmanaged or edited output /path/dist/my-addon
forge: inventory: no Forge registry is available. Provide a path or git dependency.
```

A successful `forge doctor` looks like:

```text
OK  v26.13.1
OK  Git
OK  Lua 5.1 / LuaJIT
OK  typescript (file:///.../typescript/lib/typescript.js)
OK  typescript-to-lua (file:///.../typescript-to-lua/dist/index.js)
OK  smol-toml (file:///.../smol-toml/dist/index.js)
OK  semver (file:///.../semver/index.js)
OK  /path/my-addon/src/index.ts
Local builds only. Set FORGE_ADDONS_DIR or [dev] addons-dir for deployment.
```

## Workspaces

When the current directory contains a workspace root (`[workspace]` in
`Forge.toml`), `build`, `check`, `test`, `clean`, `install` and `dev` operate
on every member in sorted path order, unless an enclosing workspace contains
the current member, in which case only that member is selected. `tree` shows
the selected package's tree. See [packages.md](packages.md) for the manifest
and workspace syntax.
