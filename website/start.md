# Build your first addon

## Install the compiler

Use Node.js 22.18 or later, Git, pnpm and either `luac5.1` or LuaJIT. Only developers need Node. From the Weld checkout run

```sh
pnpm install --frozen-lockfile
pnpm add -g .
weld doctor
```

If a global install is unavailable, substitute `node /absolute/path/to/weld/bin/weld.mjs` for `weld`. These guides describe Weld 2.0.

## Create and check

In a directory outside the Weld workspace run

```sh
weld new hello-world --sdk
cd hello-world
```

For a native TS→GLua addon without an SDK, use `weld new hello-world`.
The `--sdk` flag selects the decorator template. Add libraries individually
with `weld add weld-<package>`. Weld does not depend on DarkRP.


Replace `src/index.ts` with this client command.

<<< @/../examples/hello-world/src/index.ts

```sh
weld check
weld build --release --analyze
```

`Weld.toml` controls the entry and dependencies. Weld regenerates `tsconfig.json`. Inspect `dist/hello-world/lua/` to see the loader and bundles.

## Run in game

Copy the whole `dist/hello-world` folder into `garrysmod/addons` on a test installation. Start a game and type `weld_hello` in the client console. Look for `Hello from Weld!`. For continuous deployment use [weld dev](./cli) with a separate test directory.
