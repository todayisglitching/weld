---
layout: home
hero:
  name: Weld
  text: TypeScript in. Garry's Mod addons out.
  tagline: Compile TypeScript to native GLua with a Cargo-inspired CLI. Build once, ship ordinary addons, add SDK libraries only when you need them.
  image:
    src: /weld-icon.png
    alt: Weld's lavender cube joined by a golden seam
  actions:
    - theme: brand
      text: Build a first addon
      link: /start
    - theme: alt
      text: Learn packages
      link: /packages
    - theme: alt
      text: weld-gmod on npm
      link: https://www.npmjs.com/package/weld-gmod
features:
  - title: Native by default
    details: No mandatory managed SDK or installed Weld runtime in the game. Just Lua and assets.
    link: /start
  - title: Client, server, shared
    details: Physical realm separation at compile time. Keep server rules off the client and share types.
    link: /realms
  - title: Dependencies with a lockfile
    details: Local and Git libraries, workspaces, Weld.toml and locked/offline builds.
    link: /packages
  - title: Optional SDK
    details: Choose hooks, DI, networking, data or UI individually. None is required by native addons.
    link: /services
  - title: Everyday commands
    details: Scaffold, type-check, build, watch, deploy and map a Lua error to TypeScript.
    link: /cli
  - title: Real examples
    details: Explore a HUD, a virtualized list or a complete data flow. Follow the actual TypeScript source.
    link: /ui
---

## Your first build

```sh
weld new hello-world
cd hello-world
weld build --release
```

::: tip Core idea
No TypeScript or Node.js on the game server or client. Weld is a build tool, not a gamemode. [Install the compiler](./start) before running these commands.
:::

## Choose your next step

| I want to… | Start here |
| --- | --- |
| Use normal GLua functions in TypeScript | [First addon](./start) |
| Share one library across projects | [Packages](./packages) |
| Register hooks and shared services | [Hooks](./hooks) · [Services](./services) |
| Keep gameplay authority on the server | [Realms](./realms) · [Networking](./network) |
| Build a visual interface | [HUD and Derma](./ui) |
| Persist state | [SQLite storage](./storage) |

## Optional managed example

Create a project with `weld new hello-world --sdk`, then replace `src/index.ts` with the actual example below. Build it, install it, and run `weld_hello` in the client console.

<<< @/../examples/hello-world/src/index.ts
