<p align="center">
  <img src="website/public/weld-icon.png" alt="Weld — a lavender cube joined by a golden weld" width="124" height="124">
</p>

<h1 align="center">Weld</h1>

<p align="center"><strong>TypeScript in. Garry's Mod addons out.</strong></p>
<p align="center">A TypeScript → GLua compiler and Cargo-inspired CLI.<br>Ship ordinary Lua addons. Add libraries only when you need them.</p>

<p align="center"><code>2.0.0</code> · <code>Node.js 22.18+</code> · <code>No required in-game runtime</code></p>
<p align="center"><a href="docs/getting-started.md">Get started</a> · <a href="website/index.md">Documentation</a> · <a href="docs/cli.md">CLI reference</a> · <a href="README.ru.md">Русский</a></p>

## Why Weld?

Write addons and gamemodes in TypeScript with strict typing, native Garry's Mod APIs and a predictable build workflow. Weld compiles them into self-contained GLua folders that the engine already understands. **No Node.js, TypeScript, shared Weld installation or engine changes on the game server or client.**

| | |
| :--- | :--- |
| **Native by default** | Plain TypeScript compiles without a mandatory managed SDK or bootstrap. |
| **Real realm separation** | Server, client and shared sources are analyzed at build time; opposite-realm code stays out of the generated bundle. |
| **Dependencies without ceremony** | Path and Git libraries, workspaces, `Weld.toml`, `Weld.lock` and offline, locked builds. |
| **Tools that fit your editor** | Zed and VS Code tasks, type diagnostics, Lua → TypeScript error mapping, and watch/deploy. |

<a id="install-from-a-checkout"></a>

## Get started

**Build machine:** Node.js 22.18+, pnpm and Git. Install `luac5.1` or `luajit` for release builds and checks. Garry's Mod is only needed to try the output in-game.

From the Weld source checkout:

```sh
pnpm install --frozen-lockfile
pnpm add -g .
weld --version
```

Create and build your first native addon:

```sh
weld new my-addon
cd my-addon
weld build --release
```

The default `src/index.ts` is an ordinary TypeScript file, using familiar GLua APIs:

```ts
print("my-addon ready")
concommand.Add("my-addon", () => print("Hello from my-addon!"))
```

You can split your code into `*.server.ts` and `*.client.ts` files, with shared code available to both. See the [realm rules](docs/realms.md) for cross-realm imports and decorators.

```text
dist/my-addon/
├── addon.json
└── lua/
    ├── autorun/weld_my-addon.lua
    └── weld_my-addon/
        ├── client.lua
        └── server.lua
```

Copy `dist/my-addon` into your game's or server's `garrysmod/addons` folder. Or let Weld watch, rebuild and deploy it using an explicit path:

```sh
weld dev --addons-dir /path/to/garrysmod/addons
```

The same command works with a mounted Docker addons directory. Weld keeps the last successful deployment if compilation fails and does not overwrite unmanaged or edited destinations. Game-side Auto Refresh has its own limits; a successful rebuild is not a guarantee of live client reload.

<details>
<summary>Install from a local npm tarball instead</summary>

From the Weld source checkout, after installing dependencies:

```sh
npm pack
npm install -g weld-gmod-2.0.0.tgz
weld --version
```

This path was tested with an offline installation. It does not imply publication to a public registry.
</details>

## Add only what your addon needs

Weld itself is a compiler and CLI, not an opinionated roleplay framework. The optional SDK is useful when you want managed commands, hooks, lifecycle cleanup, DI, networking or UI. It is not required for native addons.

```sh
weld new managed-addon --sdk
cd managed-addon
weld add weld-network
weld add weld-ui
weld tree
weld build --release
```

For example, the managed template can express a player welcome using a typed server hook:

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

The compiler lowers `player.chat(...)` to `player:ChatPrint(...)` in GLua. Managed registration is generated only when it is needed.

| Optional package | What it provides |
| :--- | :--- |
| `weld-core` | [Typed hooks](docs/hooks.md), decorators, [services and DI](docs/dependency-injection.md), game methods |
| `weld-network` | [Typed networking and RPC](docs/networking.md), validation and rate limits |
| `weld-drawing` · `weld-ui` | [HUDs, drawing and 3D2D](docs/drawing.md), [Derma UI](website/ui.md) |
| `weld-store` | [Server-side SQLite](docs/storage.md) migrations and transactions |
| `weld-config` · `weld-i18n` | Validated operator JSON configuration and typed localization ([config example](examples/config/src/index.ts)) |
| Standalone libraries | [Optional CAMI, MySQLOO and DarkRP integrations](libraries/README.md) |

Bring your own libraries, too: add a local project with `weld add ../my-library`, or resolve a chosen Git revision. Commit `Weld.lock` with your manifests and reuse a populated dependency cache with `weld build --locked --offline`. See the [package guide](website/packages.md).

## The development loop

| Command | What it does |
| :--- | :--- |
| `weld new` / `init` | Scaffold an addon, gamemode, library or plugin |
| `weld build` / `check` | Compile, or validate without writing addon output |
| `weld dev` / `watch` | Rebuild on changes; `dev` can also deploy |
| `weld add` / `remove` / `update` / `tree` | Manage and inspect dependencies |
| `weld test` / `doctor` | Run project tests and check local tooling |
| `weld inspect` / `map-error` | Inspect types and trace generated Lua locations back to TS |

Large client bundles are split by module into files at most 64,000 bytes each. A single oversized module still needs to be split manually. Development builds retain source mappings; `weld build --release --keep-maps` preserves a private release-map archive for `weld map-error --build-id`.

## Explore the examples

| Example | What to look at |
| :--- | :--- |
| [Hello world](examples/hello-world/src/index.ts) | Startup and a console command |
| [Modern HUD](examples/modern-hud/src/index.ts) | Health, armor, ammo and reference-pixel drawing |
| [Derma panel](examples/derma-panel/src/index.ts) | Typed UI, virtual lists and a scoreboard |
| [Network v2](examples/net-v2/src/index.ts) | Typed binary payloads |
| [Minimal gamemode](examples/minimal-gamemode/src/index.ts) | A sandbox-derived gamemode |
| [Shared library](examples/shared-library/src/index.ts) | Reusable TypeScript across packages |

The checkout contains 16 workspace projects. Build them all from the repository root with `pnpm examples`.

## Where 2.0 stands

**Locally verified:** release 2.0.0 uses the independent native-first toolchain. The maintained checkout records 212 passing tests and 16 release projects built with locked/offline dependencies. An earlier 2.0 acceptance run on a clean real GMod client downloaded and executed client bundles up to 5.07 MB, then repeated the test after a map change. That run used one human and zero bots, and exercised native/managed commands, Derma and client/server RPC.

These are build, package and focused engine checks, not a 64/128-player capacity benchmark or a promise of seamless hot reload. Weld does not provide a public package registry, full tree shaking or runtime sandboxing. See the [2.0 release notes](docs/release-notes-2.0.md), [engine acceptance record](tests/acceptance/universal/live-result.md) and [limitations](docs/limitations.md) for the exact scope.

## Documentation

- **Learn:** [Getting started](docs/getting-started.md) · [Realms](docs/realms.md) · [Bindings](docs/bindings.md)
- **Build:** [CLI](docs/cli.md) · [Packages and workspaces](website/packages.md) · [Architecture](docs/architecture.md)
- **Reference:** [Security and trust](docs/security.md) · [Stability](docs/stability.md) · [Roadmap](docs/roadmap.md)
- **Language:** [English guides](website/index.md) · [Руководства на русском](website/ru/index.md)

Develop Weld itself with `pnpm check` and `pnpm test`. Build the paired EN/RU docs using `pnpm --dir website install --frozen-lockfile` and `pnpm docs:build`; use `pnpm docs:dev` for live editing.

## License

Weld's own code and documentation are available under the [MIT License](LICENSE), copyright 2026 `todayisglitching`. Third-party dependencies and vendored code retain their own licenses and notices, including [CAMI](libraries/cami/README.md).

Choose the license for your own addon. If you distribute generated output containing Weld or TypeScriptToLua helper code, retain the applicable copyright and permission notices.

<p align="center"><sub>Weld · A toolchain for Garry's Mod addon developers.</sub></p>
