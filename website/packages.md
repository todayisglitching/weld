# Packages and dependencies

Weld dependencies behave like Cargo-style source packages: the compiler resolves source and bundles the needed code. Addon dependencies use paths or Git. The compiler itself is available [on npm](https://www.npmjs.com/package/weld-gmod). A game server does not install npm packages.

Starting with Weld 2.1, the bundled SDK version matches the CLI. Both `weld new --sdk` and `weld add` write ranges such as `weld-core = "2.1"`. Legacy `0.1` requirements remain compatible with existing lockfiles. To migrate, run `weld add weld-core` in your project and repeat for each built-in dependency. The version under `[package]` belongs to your project.

## What are you building?

| Package type | Result |
| --- | --- |
| `addon` | An ordinary `garrysmod/addons` folder; default type, SDK optional |
| `gamemode` | A gamemode descriptor and loaders |
| `library` | Reusable TypeScript bundled into its consumer, no separate game installation |
| `plugin` | An independently installed addon exposing shared services through the optional ABI |

## Reuse a local library

Create two projects side by side, outside the Weld checkout:

```sh
weld new shared-utils --type library
weld new my-addon
```

In `shared-utils/src/index.ts`:

```ts
export function greeting(): string {
  return "Hello from a library!"
}
```

From `my-addon` add the local package:

```sh
cd my-addon
weld add ../shared-utils
```

In `my-addon/src/index.ts`:

```ts
import { greeting } from "shared-utils"
print(greeting())
```

```sh
weld tree
weld build --release --locked --offline
```

Install the generated addon on a test game and look for `Hello from a library!` in the console. The manifest now has a path dependency; the exported function is bundled directly into the addon. Compare this with the actual `shared-library` package in the sample workspace:

<<< @/../examples/shared-library/src/index.ts

And its consumer:

<<< @/../examples/welcome/src/index.ts

::: tip Source versus shared runtime
A library is compiled into each consuming addon. A [plugin](./services) is independently installed and can share one service in a Lua realm. Pick a plugin only when you need that shared lifetime.
:::

## Add an optional SDK package

Use `weld add` from the consuming project. The installed compiler supplies the bundled SDK, but newly scaffolded manifests require each dependency to be declared.

```sh
weld add weld-network
weld add weld-ui
weld tree
```

Import them as `@weld/network` and `@weld/ui`. Other built-in libraries include `weld-core`, `weld-drawing`, `weld-store`, `weld-config` and `weld-i18n`. Integrations such as CAMI, MySQLOO and DarkRP are separate source libraries, not required by the compiler.

## Pin a Git dependency

For an existing Git repository that contains a root `Weld.toml`, use the actual package name and URL or local Git path:

```sh
weld add shared-library --git ../shared-library --rev main
weld tree
```

`Weld.lock` pins the resolved commit. Re-resolve moving references using `weld update`; choose a full SHA rather than a branch when you want updates to stay on one revision. Review dependency source before running its output.

## Keep builds reproducible

```sh
weld build --locked --offline --release
```

`--locked` refuses to change or create the lockfile. `--offline` uses already cached Git data, so a first uncached Git dependency needs an online resolution. Cached Git files are checked against the pinned objects; if a checkout was changed, the build fails rather than silently accepting it. A path dependency is live source: commit it or track its exact version separately. The lockfile cannot reconstruct uncommitted path files.

## Group projects into a workspace

At the common root, list project directories explicitly in `Weld.toml`:

```toml
[workspace]
members = ["shared-utils", "my-addon"]
```

Run `weld build --release` at that root to build the workspace. Its packages share one lockfile. Each distinct project still has its own manifest. A Git dependency requires a root `Weld.toml`, and Weld rejects conflicting sources and incompatible versions instead of guessing.

Next: [CLI & troubleshooting](./cli) · [Realms](./realms) · [Services](./services).
