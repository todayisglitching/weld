# Packages and workspaces

Forge 0.4 uses TOML manifests and a JSON lockfile. Start from the Forge checkout
with the CLI installed on `PATH`. The two example packages below already exist.

```sh
cd examples/welcome
forge tree
forge build --locked --offline
```

A library contributes modules to the consuming addon. It has no installation
step on the server. An external plugin has its own lifecycle, independent
installation and contract. A path or Git dependency makes its exported types
available at compile time. Use a type-only import for the contract and the
[DI API](dependency-injection.md) for the service instance. Install the plugin
separately. See [Shop](../examples/shop) and [Economy](../examples/economy).

## Manifest

```toml
[package]
name = "welcome"
version = "0.1.0"
type = "addon"
description = "Greet players"
entry = "src/index.ts"

[dependencies]
forge-core = "0.1"
shared-library = { path = "../shared-library", version = "^0.1" }

[build]
target = "gmod"
out-dir = "dist"
```

- Names start with a lowercase ASCII letter and contain up to 63 lowercase
  ASCII letters, digits, hyphens and underscores. Windows device names are
  reserved. Versions use three-component SemVer.
- Each package has type `addon`, `library`, `plugin` or `gamemode`. Only
  libraries and plugins can be dependencies. The entry defaults to
  `src/index.ts` and must exist inside the package. Output defaults to
  `dist` within the package. Set `[dev]` and `addons-dir` to opt into deployment
  as explained in the [CLI guide](cli.md).
- SDK dependencies such as `forge-core`, `forge-drawing` and `forge-network`
  resolve to Forge's bundled SDK. Import them through `@forge/core`,
  `@forge/drawing` and `@forge/network`. There is no public package registry.
- The Forge product version and the bundled SDK dependency contract are
  independent. Forge 0.4.0 still resolves `forge-core = "0.1"` (satisfied by
  SDK 0.1.0), so manifest entries do not need to change for a 0.4 upgrade.
  Plugin ABI compatibility is separate: Forge 0.4 emits only ABI 2, so
  precompiled 0.2 plugins must be rebuilt to share services with 0.4 addons.
  ABI 2 itself is unchanged; 0.3 bundles remain ABI-compatible and lack the new
  optional-dependency metadata.
- `[build] optimization` accepts `0`, `1` or `2` (default `2`). `0` selects
  TSTL's inline helper import; `1` and `2` use the bundled minimal helper
  import. This currently changes helper inclusion, not program semantics. The
  `--release` flag independently removes comments and source maps.
- A dependency key matches its declared package name. Path dependencies are
  relative to the declaring manifest. Git and path tables both accept an
  optional `version` requirement. A bare numeric version uses Cargo-style
  caret semantics. For example, `0.1.2` accepts releases from `0.1.2` up to
  but excluding `0.2.0`. Use `=0.1.2` for an exact release. Other ranges use
  [node-semver syntax](https://github.com/npm/node-semver#ranges).
- One graph can contain one source and version per name. Diamond dependencies
  reuse one project. Different workspace members may depend on different
  versions. Cycles, incompatible requirements and conflicting sources stop
  resolution. Forge verifies the requested source and revision directly.
  It does not search for alternative Git tags.

## Add, remove and update

From a standalone addon, with a sibling library named `shared-library`:

```sh
forge add ../shared-library
forge tree
forge remove shared-library
```

`add` and `remove` serialize the TOML document again, so formatting and comments
can change. Resolution errors restore the original manifest. For manual edits,
run `forge install` to refresh generated editor files. If deployment is
configured, this command also builds and installs the addon.

To use a local Git repository with a `main` branch, replace the path with
the actual location of the library.

```sh
forge add shared-library --git "../shared-library" --rev main
forge update
forge build --locked --offline
```

An HTTPS dependency has the following form, with an illustrative URL.

```toml
[dependencies.inventory]
git = "https://github.com/example/inventory"
rev = "main"
version = "0.1"
```

Use `HEAD` (default), a branch, a tag or a full 40-character commit SHA.
Use a full SHA to keep `forge update` on one commit. A Git repository needs
a root Forge.toml. File paths and `file://` URLs work in local manifests.
Dependencies declared inside Git checkouts can use HTTPS or paths contained
in the same checkout. Embedded HTTPS credentials, submodules, links and
special files are rejected. The Git snapshot reader limits tree listings to
8 MiB and uncompressed blob batches to 64 MiB. It materializes regular files
from Git objects without running package installers or checkout filters.
Review dependencies before running the resulting addon.

## Resolution and cache

Commit `Forge.lock` with your manifests. It records workspace membership,
dependency edges, selected versions, entry names and exact Git revisions.
Path sources are live. To reproduce them, version their files alongside the
manifest. A lockfile alone cannot reproduce uncommitted local edits.
Forge follows Cargo's [lock-first resolution](https://doc.rust-lang.org/cargo/reference/resolver.html)
and [shared workspace lock](https://doc.rust-lang.org/cargo/reference/workspaces.html)
conventions with explicit sources.

- `forge build` reuses matching Git pins and writes a changed graph atomically.
- `forge update` resolves moving Git references again across the workspace.
- `--locked` fails if the lock is absent or would change. It may still fetch
  a pinned revision missing from the cache.
- `--offline` uses only local Git objects and snapshots. An empty cache fails
  for Git dependencies, including local Git URLs. Populate the cache once with
  `forge install` or `forge build`. Combine both flags for offline CI.
- Git objects and immutable snapshots live in `$FORGE_HOME/git` or
  `~/.forge/git`. Treat the cache as trusted local state. If modified,
  move the affected cache aside and resolve online with the original lock.

## Workspace

Create a root Forge.toml and list existing member directories explicitly.

```toml
[workspace]
members = ["examples/welcome", "examples/shared-library"]
```

A root package is included automatically if present. Members must be distinct
subdirectories with unique names. Globs and implicit package discovery are
unsupported. A root build processes members in sorted path order. Running
from a member resolves the whole workspace lock and selects that member
for compilation. An invalid sibling manifest can therefore prevent resolution.
Each member owns its output directory and generated TypeScript configuration.
The repository [workspace](../Forge.toml) builds all examples together.
