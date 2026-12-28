# Client and server

**Goal:** keep server-only logic out of client bundles while sharing message types. Start with a [native addon](./start); no managed SDK is needed for file/suffix-based separation.

Weld compiles the project twice. The entry pulls in reachable modules. Choose a directory or file suffix to specify the realm.

| File | Included in | Typical work |
| --- | --- | --- |
| `server/wallet.ts` | Server | Balances, grants, permissions |
| `hud.client.ts` | Client | Fonts and input |
| `shared/protocol.ts` | Both | Messages, types, constants |

## Keep private logic on the server

Unmarked files default to shared. A runtime `if (SERVER)` still ships its body to clients. Use `@Server()` on a method or class, or move code to a server file. A decorator can narrow a shared scope. It cannot turn a client file into a server module.

## Share a contract

`import type` crosses realm boundaries without creating a runtime dependency. For live data, use a [network message](./network). Start with a shared entry, import side-specific entry modules for their registrations, and keep their internal imports on the same side. Weld warns when it drops the opposite side's side-effect import.

## Try a realm split

In the [native starter](./start), create `src/main.server.ts` with `print("server ready")` and `src/main.client.ts` with `print("client ready")`. Replace `src/index.ts` with:

```ts
import "./main.server"
import "./main.client"
```

Run `weld build --release`, then inspect the resulting `server.lua` and `client.lua`. Each marker belongs only to its own realm. These side-effect imports are intentionally split at build time (the opposite-side import warning is expected). Do not use this as a way to hide secrets in source: anything emitted to the client is readable by players.
