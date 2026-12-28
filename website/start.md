# Build your first addon

Start with a native addon: ordinary TypeScript compiled to GLua, without an installed SDK or mandatory managed runtime on the server or client.

## 1. Install the compiler {#install-the-compiler}

Use Node.js 22.18 or later, Git, pnpm and either `luac5.1` or LuaJIT. Only developers need Node. From the Weld checkout run:

```sh
pnpm install --frozen-lockfile
pnpm add -g .
weld --version
weld doctor
```

If a global install is unavailable, substitute `node /absolute/path/to/weld/bin/weld.mjs` for `weld`. These guides describe Weld 2.0. Installation is from the local checkout or a local tarball, not a claim of public registry availability.

## 2. Create and check {#create-and-check}

In a directory outside the Weld workspace run:

```sh
weld new hello-world
cd hello-world
weld check
weld build --release --analyze
```

The native template uses ordinary functions:

```ts
print("hello-world ready")
concommand.Add("hello-world", () => print("Hello from hello-world!"))
```

| File | Purpose |
| --- | --- |
| `Weld.toml` | Package name, entry, dependencies and build settings |
| `Weld.lock` | Resolved dependency graph; commit it with the manifest |
| `src/index.ts` | Shared source entry; use realm-specific files when needed |
| `tsconfig.json` | Generated TypeScript setup; Weld refreshes it |
| `.zed/` · `.vscode/` | Build, dev, check and test shortcuts |
| `dist/hello-world/` | The generated addon, ready for the engine |

::: tip Look at the output
`dist/hello-world/lua/` contains the loader and separate client/server Lua. The `--analyze` report shows runtime and registration bytes; plain native projects do not need a managed bootstrap.
:::

## 3. Run in game {#run-in-game}

Copy the whole `dist/hello-world` folder into `garrysmod/addons` on a test installation. Start a game and type `hello-world` in its console. The message should be `Hello from hello-world!`.

```sh
weld dev --addons-dir /path/to/garrysmod/addons
```

Use this with a dedicated test installation or mounted Docker addons folder. It watches source, dependencies and assets, preserving the last good deployment on failures. The engine's Auto Refresh is not a full client hot-reload guarantee. See [CLI and troubleshooting](./cli).

## 4. Opt in to the managed SDK

You can use the decorator template when it is useful. Create a separate project in a different parent directory:

```sh
weld new hello-world --sdk
cd hello-world
```

Replace `src/index.ts` with this client command, from the checked-in hello-world example:

<<< @/../examples/hello-world/src/index.ts

Remove the previously deployed native `hello-world` from the test installation, then build and copy the new `dist/hello-world` as above, then enter `weld_hello` in the client console. Look for `Hello from Weld!`.

For additional packages use `weld add weld-<package>`. [Manage dependencies](./packages) and [separate client/server source](./realms) next.
