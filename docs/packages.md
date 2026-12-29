# Packages and workspaces

> The [package walkthrough](../website/packages.md) explains when to choose a library or plugin and how to reproduce a locked build. This reference describes the complete manifest and resolver contract.

Weld uses TOML manifests and a JSON lockfile. Install [weld-gmod](https://www.npmjs.com/package/weld-gmod) with
`npm install -g weld-gmod`. Run the following example from the root of the
Weld repository, which contains both sample packages.

```sh
cd examples/welcome
weld tree
weld build --locked --offline
```

A library contributes modules to the consuming addon. It has no installation
step on the server. An external plugin has its own lifecycle, independent
installation and contract. A path or Git dependency makes its exported types
available at compile time. Use a type-only import for the contract and the
[DI API](dependency-injection.md) for the service instance. Install the plugin
separately. See [Shop](../examples/shop) and [Economy](../examples/economy).

## Optional libraries

Optional integrations have their own manifests under [libraries/](../libraries/README.md).
The [MySQLOO example](../libraries/examples/mysql-probe/Weld.toml) imports
`weld-mysqloo` by package name from a server entry point. Its own lockfile
keeps it independent of the default workspace. Operators provide the native
module separately.

## Manifest

```toml
[package]
name = "welcome"
version = "0.1.0"
type = "addon"
description = "Greet players"
entry = "src/index.ts"

[dependencies]
weld-core = "2.1"
shared-library = { path = "../shared-library", version = "^0.1" }

[build]
target = "gmod"
out-dir = "dist"
sdk-dependencies = "explicit"
```

- Names start with a lowercase ASCII letter and contain up to 63 lowercase
  ASCII letters, digits, hyphens and underscores. Windows device names are
  reserved. Versions use three-component SemVer.
- Each package has type `addon`, `library`, `plugin` or `gamemode`. Only
  libraries and plugins can be dependencies. The entry defaults to
  `src/index.ts` and must exist inside the package. Output defaults to
  `dist` within the package. Set `[dev]` and `addons-dir` to opt into deployment
  as explained in the [CLI guide](cli.md).
- New manifests use `sdk-dependencies = "explicit"` in `[build]`. Declare each
  imported SDK directly in the package that uses it. Older manifests without
  this field keep legacy import resolution. A bare addon needs no SDK entry.
  `weld-config` provides server settings and `weld-i18n` provides shared
  localization. Import them as `@weld/config` and `@weld/i18n`.
- SDK dependencies such as `weld-core`, `weld-drawing`, `weld-network`,
  `weld-ui` and `weld-store` resolve to Weld's bundled SDK. Import them through
  `@weld/core`, `@weld/drawing`, `@weld/network`, `@weld/ui` and `@weld/store`.
  The drawing, UI and store modules remain bundled with Weld, not downloaded
  from a registry. Store is server-only and needs `sql.QueryTyped` from GMod
  2025.05.29+; see [storage](storage.md). There is no public registry for addon dependencies.
- From 2.1 onward the bundled SDK uses the CLI package version. New projects
  and `weld add` use the major.minor range. Legacy `0.1` declarations keep their
  0.1.0 lock entries and use the SDK shipped with Weld. To migrate, run
  `weld add weld-core` and repeat for each built-in dependency.
  Plugin ABI compatibility is separate: Weld emits only ABI 2, so
  precompiled 0.2 plugins must be rebuilt to share services with current addons.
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
  resolution. Weld verifies the requested source and revision directly.
  It does not search for alternative Git tags.

### Addon metadata and warning policy

An optional `[addon]` table customizes the generated `addon.json` and supplies
a preview image for manual Workshop upload:

```toml
[addon]
title = "My Addon"
description = "Shown in the addon metadata"
tags = ["gameplay", "fun"]
ignore = ["src/**", "*.psd"]
preview = "preview.png"
```

- `title` and `description` are single-line strings (128 and 2048 characters
  maximum); `tags` is up to 32 unique strings of at most 32 characters; `ignore`
  is up to 256 unique relative paths without `..`.
- `preview` must be an existing regular PNG/JPEG/WebP file inside the package
  and is copied to the addon root under its basename.
- Defaults reproduce the previous `addon.json` shape: title is the package
  name, tags and ignore are empty, and description is omitted.
- Unknown `[addon]` fields, wrong types and escaping preview paths are errors.
  Weld does not upload to the Workshop; that remains a manual Steam/GMod step.

Warnings are advisory by default. To make them fail the build, set:

```toml
[build]
warnings-as-errors = true
```

or pass `--warnings-as-errors` on the command line. The failure happens before
any output is written, so a rejected build cannot replace `dist/`.

## Add, remove and update

From a standalone addon, with a sibling library named `shared-library`:

```sh
weld add ../shared-library
weld tree
weld remove shared-library
```

`add` and `remove` serialize the TOML document again, so formatting and comments
can change. Resolution errors restore the original manifest. For manual edits,
run `weld install` to refresh generated editor files. If deployment is
configured, this command also builds and installs the addon.

To use a local Git repository with a `main` branch, replace the path with
the actual location of the library.

```sh
weld add shared-library --git "../shared-library" --rev main
weld update
weld build --locked --offline
```

An HTTPS dependency has the following form, with an illustrative URL.

```toml
[dependencies.inventory]
git = "https://github.com/example/inventory"
rev = "main"
version = "0.1"
```

Use `HEAD` (default), a branch, a tag or a full 40-character commit SHA.
Use a full SHA to keep `weld update` on one commit. A Git repository needs
a root Weld.toml. File paths and `file://` URLs work in local manifests.
Dependencies declared inside Git checkouts can use HTTPS or paths contained
in the same checkout. Embedded HTTPS credentials, submodules, links and
special files are rejected. The Git snapshot reader limits tree listings to
8 MiB and uncompressed blob batches to 64 MiB. It materializes regular files
from Git objects without running package installers or checkout filters.
Review dependencies before running the resulting addon.

## Resolution and cache

Commit `Weld.lock` with your manifests. It records workspace membership,
dependency edges, selected versions, entry names and exact Git revisions.
Path sources are live. To reproduce them, version their files alongside the
manifest. A lockfile alone cannot reproduce uncommitted local edits.
Weld follows Cargo's [lock-first resolution](https://doc.rust-lang.org/cargo/reference/resolver.html)
and [shared workspace lock](https://doc.rust-lang.org/cargo/reference/workspaces.html)
conventions with explicit sources.

- `weld build` reuses matching Git pins and writes a changed graph atomically.
- `weld update` resolves moving Git references again across the workspace.
- `--locked` fails if the lock is absent or would change. It may still fetch
  a pinned revision missing from the cache.
- `--offline` uses only local Git objects and snapshots. An empty cache fails
  for Git dependencies, including local Git URLs. Populate the cache once with
  `weld install` or `weld build`. Combine both flags for offline CI.
- Git objects and immutable snapshots live in `$WELD_HOME/git` or
  `~/.weld/git`. Each cached checkout is verified against pinned Git blob IDs on reuse; changed,
  missing, linked or unexpected files cause a failure, even in locked/offline builds.
  Treat the build machine and Git object store as trusted local state. If modified,
  move the affected checkout aside and resolve again with the original lock.

## Workspace

Create a root Weld.toml and list existing member directories explicitly.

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
The repository [workspace](../Weld.toml) builds all examples together.

## Gamemode descriptor

For a package of type `gamemode`, the optional table below controls the
menu descriptor and both calls to `DeriveGamemode`. Defaults are `sandbox`,
the package name and `other`. Install the base separately. Its identifier
must use lowercase letters, digits or underscores and differ from the
generated mode directory. Title and category are single-line strings up to
128 characters without double quotes, backslashes or control characters.

```toml
[gamemode]
base = "sandbox"
title = "Weld Roleplay"
category = "Roleplay"
```


### Workshop release checklist

1. Run `weld build --release --keep-maps --locked`; save the printed diagnostic
   build ID and the source revision privately. Only the generated addon folder
   under `dist/` goes into GMad, not the source checkout or `.weld/`.
2. Test the generated folder on a clean compatible GMod client/server first.
   Verify the base gamemode, declared native dependencies, asset licenses and
   [Steam Workshop rules](https://wiki.facepunch.com/gmod/Steam_Workshop_Rules).
   Do not include private configuration, credentials, source maps or unrelated
   content. Review `addon.json` metadata and ignored paths.
3. Run the shipped platform-specific GMad tool with `create -folder <absolute
   addon directory> -out <absolute .gma file>` (see the [official guide](https://wiki.facepunch.com/gmod/Workshop_Addon_Creation)).
   A successful local pack is not a successful upload. If using the Workshop,
   the owner must select the correct target/account, prepare the required icon,
   approve publication and verify the resulting item. Weld does not publish.
4. Install the exact artifact on a staging server, check map boot, client Lua
   delivery and rollback; retain the previous release and diagnostic ID.
